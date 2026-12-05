import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "buggy-crud-test-"));

fs.copyFileSync(
  path.join(rootDir, "data", "seed.json"),
  path.join(dataDir, "seed.json")
);

// The store reads DATA_DIR when it is first imported, so set it before importing the app.
process.env.DATA_DIR = dataDir;

const { default: app } = await import("../src/app.js");

let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }

  fs.rmSync(dataDir, { recursive: true, force: true });
});

async function request(pathname = "", options = {}) {
  const response = await fetch(`${baseUrl}${pathname}`, options);
  const text = await response.text();

  return {
    status: response.status,
    headers: response.headers,
    text,
    body: text ? JSON.parse(text) : null,
  };
}

function json(method, payload) {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  };
}

async function deleteRepo(id) {
  return request(`/api/repos/${id}`, { method: "DELETE" });
}

describe("repository CRUD API", () => {
  it("reports health", async () => {
    const result = await request("/health");

    assert.equal(result.status, 200);
    assert.equal(result.body.status, "ok");
  });

  it("returns the GitHub profile", async () => {
    const profile = await request("/api/profile");
    const repos = await request("/api/profile/repos");

    assert.equal(profile.status, 200);
    assert.equal(profile.body.login, "richardtwc");
    assert.equal(repos.status, 200);
    assert.equal(repos.body.count, 4);
  });

  it("lists the seeded repositories with 1-based pagination", async () => {
    const all = await request("/api/repos");
    assert.equal(all.status, 200);
    assert.equal(all.body.page, 1);
    assert.equal(all.body.total, 4);
    assert.equal(all.body.data.length, 4);
    assert.equal(all.body.totalPages, 1);
    assert.equal(all.body.hasNextPage, false);
    assert.equal(all.body.hasPreviousPage, false);

    const first = await request("/api/repos?page=1&limit=2");
    assert.deepEqual(first.body.data.map((repo) => repo.id), [1, 2]);
    assert.equal(first.body.totalPages, 2);
    assert.equal(first.body.hasNextPage, true);
    assert.equal(first.body.hasPreviousPage, false);

    const second = await request("/api/repos?page=2&limit=2");
    assert.deepEqual(second.body.data.map((repo) => repo.id), [3, 4]);
    assert.equal(second.body.totalPages, 2);
    assert.equal(second.body.hasNextPage, false);
    assert.equal(second.body.hasPreviousPage, true);

    const clamped = await request("/api/repos?page=0&limit=2");
    assert.equal(clamped.body.page, 1);
    assert.deepEqual(clamped.body.data.map((repo) => repo.id), [1, 2]);
  });

  it("bounds the page size and reports metadata past the last page", async () => {
    const capped = await request("/api/repos?limit=1000");
    assert.equal(capped.body.limit, 100);
    assert.equal(capped.body.totalPages, 1);

    const floored = await request("/api/repos?limit=0");
    assert.equal(floored.body.limit, 1);
    assert.equal(floored.body.data.length, 1);
    assert.equal(floored.body.totalPages, 4);

    const beyond = await request("/api/repos?page=99&limit=2");
    assert.equal(beyond.body.page, 99);
    assert.equal(beyond.body.data.length, 0);
    assert.equal(beyond.body.totalPages, 2);
    assert.equal(beyond.body.hasNextPage, false);
    assert.equal(beyond.body.hasPreviousPage, true);
  });

  it("filters languages case-insensitively", async () => {
    for (const language of ["typescript", "TYPESCRIPT", "TypeScript"]) {
      const result = await request(`/api/repos?language=${language}`);

      assert.equal(result.body.total, 1);
      assert.equal(result.body.data[0].name, "pr-workflow-lab");
    }
  });

  it("searches names and descriptions case-insensitively", async () => {
    const byName = await request("/api/repos?q=WORKFLOW");
    assert.equal(byName.body.total, 1);
    assert.equal(byName.body.data[0].name, "pr-workflow-lab");

    const byDescription = await request("/api/repos?q=TASKFLOW");
    assert.equal(byDescription.body.total, 1);
    assert.equal(byDescription.body.data[0].name, "pr-workflow-lab");
  });

  it("returns repository statistics", async () => {
    const result = await request("/api/repos/stats");

    assert.equal(result.status, 200);
    assert.equal(result.body.total, 4);
    assert.equal(result.body.forks, 0);
    assert.deepEqual(result.body.byLanguage, {
      Unknown: 2,
      TypeScript: 1,
      Python: 1,
    });
  });

  it("sorts repositories by stars descending", async () => {
    const created = [];

    try {
      for (const [name, stars] of [
        ["ten-stars", 10],
        ["five-stars", 5],
        ["one-star", 1],
      ]) {
        const result = await request(
          "/api/repos",
          json("POST", { name, stargazers_count: stars })
        );

        assert.equal(result.status, 201);
        created.push(result.body.id);
      }

      const result = await request("/api/repos?sort=stars");
      const stars = result.body.data.map((repo) => repo.stargazers_count);

      assert.deepEqual(stars.slice(0, 3), [10, 5, 1]);
      assert.ok(
        stars.every((value, index) => index === 0 || stars[index - 1] >= value)
      );
    } finally {
      for (const id of created) {
        await deleteRepo(id);
      }
    }
  });

  it("validates repository creation payloads", async () => {
    for (const payload of [
      {},
      { name: "   " },
      { name: 123 },
      { name: "x".repeat(101) },
    ]) {
      const result = await request("/api/repos", json("POST", payload));

      assert.equal(result.status, 400);
      assert.ok(Array.isArray(result.body.errors));
    }
  });

  it("creates, updates, and deletes a repository", async () => {
    const created = await request(
      "/api/repos",
      json("POST", { name: "  api-test-repo  ", description: "created" })
    );

    assert.equal(created.status, 201);
    assert.equal(created.body.name, "api-test-repo");
    assert.equal(created.headers.get("location"), `/api/repos/${created.body.id}`);

    const updated = await request(
      `/api/repos/${created.body.id}`,
      json("PUT", { name: "  updated-repo  ", id: 999, description: "updated" })
    );

    assert.equal(updated.status, 200);
    assert.equal(updated.body.id, created.body.id);
    assert.equal(updated.body.name, "updated-repo");

    const fetched = await request(`/api/repos/${created.body.id}`);
    assert.equal(fetched.body.description, "updated");

    const deleted = await deleteRepo(created.body.id);
    assert.equal(deleted.status, 204);
    assert.equal(deleted.text, "");

    const missing = await request(`/api/repos/${created.body.id}`);
    assert.equal(missing.status, 404);
  });

  it("keeps ids unique after deletions", async () => {
    const first = await request("/api/repos", json("POST", { name: "unique-a" }));
    const second = await request("/api/repos", json("POST", { name: "unique-b" }));

    await deleteRepo(first.body.id);

    const third = await request("/api/repos", json("POST", { name: "unique-c" }));

    assert.notEqual(third.body.id, second.body.id);
    assert.ok(third.body.id > second.body.id);

    await deleteRepo(second.body.id);
    await deleteRepo(third.body.id);
  });

  it("returns 404 for missing updates and deletes", async () => {
    const update = await request(
      "/api/repos/9999",
      json("PUT", { name: "missing" })
    );
    const remove = await deleteRepo(9999);
    const list = await request("/api/repos");

    assert.equal(update.status, 404);
    assert.equal(remove.status, 404);
    assert.equal(list.body.total, 4);
  });

  it("returns 400 for malformed JSON without leaking internals", async () => {
    const originalError = console.error;
    console.error = () => {};

    try {
      const result = await request("/api/repos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: '{"name":',
      });

      assert.equal(result.status, 400);
      assert.deepEqual(result.body, { error: "Invalid JSON" });
      assert.ok(!/stack|SyntaxError|position/i.test(result.text));
    } finally {
      console.error = originalError;
    }
  });

  it("updates the first repository (id 1) without changing its id", async () => {
    const result = await request(
      "/api/repos/1",
      json("PUT", { name: "  first-repo  ", id: 999 })
    );

    assert.equal(result.status, 200);
    assert.equal(result.body.id, 1);
    assert.equal(result.body.name, "first-repo");
  });
});
