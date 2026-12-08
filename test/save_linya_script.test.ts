// node --test test/  (Node 24+ runs TypeScript directly)
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import tool from "../agent/tools/save_linya_script.ts";

const run = (input: any) => (tool as any).execute(input, {});
const line = (text: string, group = "intro", camera = true) => ({ group, camera, note: "", text });

test("saves a script Linya can read, with ids and lengths", async () => {
  process.env.LINYA_LIBRARY = await mkdtemp(join(tmpdir(), "linya-"));
  const r = await run({ slug: "demo", title: "Demo", note: "", segments: [line("Hello there."), line("Second line here.", "Demo Part", false)] });
  assert.equal(r.saved, true);
  const s = JSON.parse(await readFile(join(r.folder, "session.json"), "utf8"));
  assert.deepEqual(s.segments.map((x: any) => x.id), ["intro-1", "demo-part-1"]);
  assert.equal(s.segments[0].len, 0.8);
  assert.equal(r.totalSeconds, 2);
});

test("refuses a line over 45 words", async () => {
  const r = await run({ slug: "long", title: "T", note: "", segments: [line(Array(46).fill("word").join(" "))] });
  assert.equal(r.saved, false);
  assert.match(r.problems[0], /46 words/);
});

test("refuses dashes, exclamation marks and a bad slug", async () => {
  const r = await run({ slug: "Bad Slug", title: "T", note: "", segments: [line("Wait — what!")] });
  assert.equal(r.saved, false);
  assert.equal(r.problems.length, 3);
});

test("refuses a group that mixes camera and voice lines", async () => {
  const r = await run({ slug: "mixed", title: "T", note: "", segments: [line("On camera."), line("Voice only.", "intro", false)] });
  assert.equal(r.saved, false);
  assert.match(r.problems[0], /mixes camera and voice/);
});

test("never overwrites a script that is already there", async () => {
  process.env.LINYA_LIBRARY = await mkdtemp(join(tmpdir(), "linya-"));
  assert.equal((await run({ slug: "once", title: "T", note: "", segments: [line("One.")] })).saved, true);
  const r = await run({ slug: "once", title: "T", note: "", segments: [line("Two.")] });
  assert.equal(r.saved, false);
  assert.match(r.problems[0], /already has a script/);
});
