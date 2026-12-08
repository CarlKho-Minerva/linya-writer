#!/usr/bin/env node
// Ask a running Linya Writer for a script from the terminal.
//   npm run write -- "https://eve.dev/challenge" "anything the page does not say, such as what your project is"
// Start the agent first with `npm run dev` (or point EVE_URL at a deployment).
import { Client } from "eve/client";

const [link, ...rest] = process.argv.slice(2);
if (!link) {
  console.error('usage: npm run write -- "<link or brief>" ["more context"]');
  process.exit(2);
}
const message = [`Write a Linya script for this: ${link}`, rest.join(" ")].filter(Boolean).join("\n\n");
const client = new Client({ baseUrl: process.env.EVE_URL || "http://127.0.0.1:2000" });
const { delivery } = await client.sessions.create({ message });
const result = await delivery.result();
if (result.status === "failed") {
  console.error(`failed: ${result.error?.code} ${result.error?.message}`);
  process.exit(1);
}
console.log(result.reply);
if (result.status === "awaiting-input") console.log("\n(The writer is waiting on an answer; reply in `npm run dev`.)");
