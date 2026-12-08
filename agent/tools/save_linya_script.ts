import { defineTool } from "eve/tools";
import { z } from "zod";

// Linya reads a folder holding session.json: {"title", "note", "segments": [{id, group, camera, len, note, text}]}.
// One segment is one take. Linya flags a line over 45 words because it has to scroll while the person reads.
const MAX_WORDS = 45;
const WPM = 150; // speaking pace Linya assumes for a line's target length
const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

const segment = z.object({
  group: z.string().min(1).describe("The clip this line belongs to, such as intro, demo or close."),
  camera: z.boolean().describe("true: read to the camera. false: voice only, played over a screen recording."),
  note: z.string().default("").describe("Direction for the speaker: what is on screen, or how to say it."),
  text: z.string().min(1).describe("What the speaker reads aloud. One to three sentences, at most 45 words."),
});

export default defineTool({
  description:
    "Check a recording script and save it in Linya's format (session.json plus a plain script.md). " +
    "Returns problems to fix instead of saving when a line is too long or breaks a writing rule.",
  inputSchema: z.object({
    slug: z.string().describe("Folder name: lowercase letters, digits and hyphens, such as eve-challenge."),
    title: z.string().min(1),
    note: z.string().default("").describe("One line for the speaker about the whole video."),
    segments: z.array(segment).min(1),
  }),
  async execute({ slug, title, note, segments }) {
    const problems: string[] = [];
    if (!SLUG.test(slug)) problems.push(`slug "${slug}" must be lowercase letters, digits and hyphens`);
    segments.forEach((s, i) => {
      const n = words(s.text);
      if (n > MAX_WORDS) problems.push(`line ${i + 1} has ${n} words; split it into lines of ${MAX_WORDS} or fewer`);
      if (/[–—]/.test(s.text)) problems.push(`line ${i + 1} has an em or en dash; use a comma or a period`);
      if (/!/.test(s.text)) problems.push(`line ${i + 1} has an exclamation mark; end it with a period`);
    });
    // Linya joins a group's takes into one clip: video only when every line is on camera, voice only otherwise.
    const modes: Record<string, Set<boolean>> = {};
    for (const s of segments) (modes[s.group] ??= new Set()).add(s.camera);
    for (const [g, m] of Object.entries(modes)) {
      if (m.size > 1) problems.push(`group "${g}" mixes camera and voice lines; Linya exports a group as one clip, so give the camera lines their own group`);
    }
    if (problems.length) return { saved: false, problems };

    // Number lines inside each group so a take's file name says where it belongs: intro-1, intro-2, demo-1.
    const count: Record<string, number> = {};
    const out = segments.map((s) => {
      const g = s.group.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "part";
      count[g] = (count[g] ?? 0) + 1;
      const n = words(s.text);
      return {
        id: `${g}-${count[g]}`,
        group: g,
        camera: s.camera,
        len: Math.round((n * 60 * 10) / WPM) / 10,
        note: s.note,
        text: s.text.trim(),
      };
    });

    const totalSeconds = Math.round(out.reduce((a, s) => a + s.len, 0));
    const groups = Object.keys(count).map((g) => {
      const mine = out.filter((s) => s.group === g);
      return {
        group: g,
        lines: mine.length,
        seconds: Math.round(mine.reduce((a, s) => a + s.len, 0)),
        camera: mine.every((s) => s.camera) ? "face" : mine.some((s) => s.camera) ? "mixed" : "voice over screen",
      };
    });
    const blanks = [...new Set(out.flatMap((s) => s.text.match(/\[[^\]]+\]/g) ?? []))];

    const session = { title, note, segments: out };
    const md = [
      `# ${title}`,
      "",
      note,
      "",
      ...out.map((s) => `**${s.id}** (${s.camera ? "camera" : "voice"}, ${s.len}s)${s.note ? ` _${s.note}_` : ""}\n\n${s.text}\n`),
    ].join("\n");

    // LINYA_LIBRARY points at a running Linya's library, so the script shows up on its page at once.
    // Without it, scripts land in ./scripts/<slug>/ for you to copy or load with `linya.py add`.
    const { mkdir, writeFile, access } = await import("node:fs/promises");
    const { join, resolve } = await import("node:path");
    const root = resolve(process.env.LINYA_LIBRARY || "scripts");
    const dir = join(root, slug);
    try {
      await access(join(dir, "session.json"));
      return { saved: false, problems: [`${dir} already has a script; pick another slug`] };
    } catch {
      // no script there yet, which is what we want
    }
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, "session.json"), JSON.stringify(session, null, 1) + "\n", "utf8");
    await writeFile(join(dir, "script.md"), md, "utf8");

    return { saved: true, folder: dir, totalSeconds, lines: out.length, groups, blanks };
  },
});
