import express from "express";
import { getDb, saveDb } from "../store.js";

const router = express.Router();

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

// GET /api/repos
router.get("/", (req, res) => {
  const { repos } = getDb();
  let results = [...repos];

  if (req.query.language) {
    const language = req.query.language.toLowerCase();
    results = results.filter((repo) => repo.language?.toLowerCase() === language);
  }

  if (req.query.q) {
    const query = req.query.q.toLowerCase();

    results = results.filter(
      (repo) =>
        repo.name.toLowerCase().includes(query) ||
        (repo.description ?? "").toLowerCase().includes(query)
    );
  }

  if (req.query.fork) {
    results = results.filter((repo) => String(repo.fork) === req.query.fork);
  }

  if (req.query.sort === "stars") {
    results.sort((a, b) => b.stargazers_count - a.stargazers_count);
  }

  const requestedPage = Number(req.query.page);
  const requestedLimit = Number(req.query.limit);
  const page = Number.isFinite(requestedPage)
    ? Math.max(1, Math.trunc(requestedPage))
    : 1;
  const limit = Number.isFinite(requestedLimit)
    ? Math.min(MAX_LIMIT, Math.max(1, Math.trunc(requestedLimit)))
    : DEFAULT_LIMIT;
  const offset = (page - 1) * limit;
  const paged = results.slice(offset, offset + limit);
  const total = results.length;
  const totalPages = Math.ceil(total / limit);

  res.json({
    data: paged,
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  });
});

// GET /api/repos/stats
router.get("/stats", (req, res) => {
  const { repos } = getDb();

  const byLanguage = repos.reduce((acc, repo) => {
    const key = repo.language || "Unknown";
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  res.json({
    total: repos.length,
    forks: repos.filter((repo) => repo.fork).length,
    byLanguage,
  });
});

// GET /api/repos/:id
router.get("/:id", (req, res) => {
  const { repos } = getDb();
  const repo = repos.find((item) => item.id === Number(req.params.id));

  if (!repo) {
    return res.status(404).json({ error: "Repository not found" });
  }

  res.json(repo);
});

// POST /api/repos
router.post("/", (req, res) => {
  const { repos, profile } = getDb();
  const body = req.body ?? {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const errors = [];

  if (!name) {
    errors.push("name is required");
  }

  if (name.length > 100) {
    errors.push("name must be 100 characters or fewer");
  }

  if (errors.length > 0) {
    return res.status(400).json({ errors });
  }

  const id = repos.reduce((maxId, repo) => Math.max(maxId, repo.id), 0) + 1;

  const repo = {
    id,
    name,
    full_name: `${profile.login}/${name}`,
    description: body.description ?? "",
    language: body.language ?? null,
    stargazers_count: body.stargazers_count ?? 0,
    html_url: body.html_url ?? `https://github.com/${profile.login}/${name}`,
    fork: Boolean(body.fork),
    owner: profile.login,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  repos.push(repo);
  saveDb();

  res.status(201).location(`/api/repos/${repo.id}`).json(repo);
});

// PUT /api/repos/:id
router.put("/:id", (req, res) => {
  const { repos } = getDb();
  const index = repos.findIndex((item) => item.id === Number(req.params.id));

  if (index === -1) {
    return res.status(404).json({ error: "Repository not found" });
  }

  const repo = repos[index];
  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";

  if (!name) {
    return res.status(400).json({ errors: ["name is required"] });
  }

  Object.assign(repo, req.body, {
    id: repo.id,
    name,
    updated_at: new Date().toISOString(),
  });

  saveDb();

  res.json(repo);
});

// DELETE /api/repos/:id
router.delete("/:id", (req, res) => {
  const { repos } = getDb();
  const index = repos.findIndex((item) => item.id === Number(req.params.id));

  if (index === -1) {
    return res.status(404).json({ error: "Repository not found" });
  }

  repos.splice(index, 1);
  saveDb();

  res.status(204).end();
});

export default router;
