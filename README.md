# Linya Writer

An [eve](https://eve.dev) agent that turns a link into a script you can record line by line.

I record a lot of demo and application videos, and the slow part was never the recording. It was the script. So
you hand Linya Writer a link (a challenge page, a job post, an application question, a launch) plus anything the
page doesn't say, and it reads the page, works out what the video has to show and how long it may run, and writes
a script in short lines you can read in one breath.

It writes for [Linya](#the-linya-format), my read-aloud recorder: one line sits under the camera, you read it,
Space saves the take, R redoes it, and the newest take of each line wins. Linya is the reason the lines have to be
short. A line over 45 words scrolls while you read it, and you lose your place.

The demo video for this entry was drafted by Linya Writer from [eve.dev/challenge](https://eve.dev/challenge).
`examples/eve-challenge/agent-draft.md` is exactly what the agent wrote, and `session.json` beside it is the version
I read after a light edit.

## What the agent is

It's two files and two tools, on purpose.

- `agent/instructions.md` says how a recordable script reads: one breath a line, open on the problem as you live
  it, face lines and screen lines in separate clips, and never an invented fact about the speaker. A fact the agent
  wasn't given becomes a `[BRACKET]` the speaker fills aloud.
- `agent/tools/web_fetch.ts` is eve's built-in fetch, the only way the agent reads the outside world.
- `agent/tools/save_linya_script.ts` checks the script and saves it. It refuses a line over 45 words, an em or en
  dash, an exclamation mark, a group that mixes camera and voice lines, and a slug that already has a script, and
  it sends each problem back to the model to fix. That loop is the part that makes the output recordable.
- `agent/agent.ts` turns off eve's default shell and file tools. The agent can read a page and write one script
  folder, nothing else.

## Run it

Node 26 or newer.

```bash
npm install
cp .env.example .env.local   # pick a model; Gemini's free tier works
npm run dev            # eve's terminal chat; paste a link
```

Or from another terminal, while `npm exec -- eve dev --no-ui` is running:

```bash
npm run write -- "https://eve.dev/challenge" "My project is X. Keep it under 75 seconds."
```

Scripts land in `scripts/<slug>/` as `session.json` (for Linya) and `script.md` (to read through). Set
`LINYA_LIBRARY` to a Linya library folder and the script appears on Linya's page without a restart.

`npm test` runs the save tool's checks. `npm run deploy` deploys to Vercel through eve, where the model goes
through the AI Gateway.

## The Linya format

Any teleprompter can read it. A script is a folder with `session.json`:

```json
{
  "title": "eve Builder Challenge: Linya Writer demo",
  "note": "One line about the whole video.",
  "segments": [
    { "id": "intro-1", "group": "intro", "camera": true, "len": 8.8, "note": "On camera.", "text": "..." },
    { "id": "demo-1", "group": "demo", "camera": false, "len": 8.4, "note": "Screen: the terminal.", "text": "..." }
  ]
}
```

One segment is one take. `group` is the clip a take joins when you export. `camera: false` means voice only, read
over a screen recording, and `note` says what has to be on screen. `len` is the target in seconds at 150 words a
minute.

Built for the [eve Builder Challenge](https://eve.dev/challenge).
