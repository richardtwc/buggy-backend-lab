import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = path.join(rootDir, "data");
const seedFile = path.join(dataDir, "seed.json");
const dbFile = path.join(dataDir, "db.json");

if (!fs.existsSync(seedFile)) {
  console.error('Missing data/seed.json. Run "npm run seed" first.');
  process.exit(1);
}

fs.mkdirSync(dataDir, { recursive: true });
fs.copyFileSync(seedFile, dbFile);

console.log("Working database reset from data/seed.json");
