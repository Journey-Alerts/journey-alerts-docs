// Creates .env from .env.example, if there is not one yet, and says what to do next.
//
//   npm run setup        (or: node setup.mjs)

import { copyFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const env = path.join(here, ".env");

if (Number(process.versions.node.split(".")[0]) < 22) {
  console.error(`The ticket desk needs Node.js 22 or later. This is ${process.versions.node}.`);
  process.exit(1);
}

if (existsSync(env)) {
  console.log(".env is already there. It has not been changed.");
} else {
  copyFileSync(path.join(here, ".env.example"), env);
  console.log("Created .env.");
}
console.log(`
Next:
  1. Open ${env}
     and set API_KEY to your Journey Alerts API key. Set REGION if it is not gb.
  2. Start the desk:   npm start
  3. Open the address it prints.
`);
