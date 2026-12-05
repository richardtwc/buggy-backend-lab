import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(rootDir, "data");
const seedFile = path.join(dataDir, "seed.json");
const dbFile = path.join(dataDir, "db.json");

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function ensureDatabase() {
  fs.mkdirSync(dataDir, { recursive: true });

  if (!fs.existsSync(seedFile)) {
    throw new Error(
      `Missing seed data at ${seedFile}. Run "npm run seed" to fetch it from GitHub.`
    );
  }

  if (!fs.existsSync(dbFile)) {
    fs.copyFileSync(seedFile, dbFile);
  }
}

ensureDatabase();

const db = readJson(dbFile);

export function getDb() {
  return db;
}

export function saveDb() {
  fs.writeFileSync(dbFile, JSON.stringify(db, null, 2));
}
