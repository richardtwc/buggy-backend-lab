import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const GITHUB_USER = "richardtwc";
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = path.join(rootDir, "data");
const seedFile = path.join(dataDir, "seed.json");
const dbFile = path.join(dataDir, "db.json");

async function getJson(url) {
  const response = await fetch(url, {
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "richardtwc-buggy-crud",
    },
  });

  if (!response.ok) {
    throw new Error(`GitHub request failed: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

async function main() {
  console.log(`Fetching GitHub data for @${GITHUB_USER}...`);

  const [profile, repoList] = await Promise.all([
    getJson(`https://api.github.com/users/${GITHUB_USER}`),
    getJson(`https://api.github.com/users/${GITHUB_USER}/repos?per_page=100&sort=updated`),
  ]);

  const repos = repoList
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((repo, index) => ({
      id: index + 1,
      name: repo.name,
      full_name: repo.full_name,
      description: repo.description,
      language: repo.language,
      stargazers_count: repo.stargazers_count,
      html_url: repo.html_url,
      fork: repo.fork,
      owner: repo.owner.login,
      created_at: repo.created_at,
      updated_at: repo.updated_at,
    }));

  const seed = {
    meta: {
      source: `https://github.com/${GITHUB_USER}`,
      fetched_at: new Date().toISOString(),
    },
    profile: {
      login: profile.login,
      id: profile.id,
      name: profile.name,
      avatar_url: profile.avatar_url,
      html_url: profile.html_url,
      bio: profile.bio,
      company: profile.company,
      blog: profile.blog,
      location: profile.location,
      public_repos: profile.public_repos,
      followers: profile.followers,
      following: profile.following,
      created_at: profile.created_at,
      updated_at: profile.updated_at,
    },
    repos,
  };

  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(seedFile, JSON.stringify(seed, null, 2));
  fs.copyFileSync(seedFile, dbFile);

  console.log(`Wrote ${repos.length} repositories to ${path.relative(process.cwd(), seedFile)}`);
  console.log(`Reset working database at ${path.relative(process.cwd(), dbFile)}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
