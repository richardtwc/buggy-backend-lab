# Buggy CRUD API — @richardtwc

An Express + Node.js CRUD backend seeded from the public GitHub profile of
[@richardtwc](https://github.com/richardtwc). It manages the profile's repositories
(`repos`) and exposes a small profile endpoint.

The project intentionally contains bugs for debugging practice. It installs and
starts cleanly, and most requests appear to work — but several behaviours do not
match the contract below. Finding and fixing them is the exercise.

## Requirements

- Node.js 18+
- npm

## Quick start

```bash
npm install
npm run seed     # fetch fresh profile + repo data from GitHub (also resets the DB)
npm run dev      # nodemon, http://localhost:3000
# or
npm start
```

If `npm run seed` cannot reach GitHub, the checked-in `data/seed.json` is used to
create `data/db.json` on first boot.

## Data

| File             | Purpose                                                            |
| ---------------- | ------------------------------------------------------------------ |
| `data/seed.json` | Snapshot of the GitHub profile and repositories (committed)        |
| `data/db.json`   | Working copy modified by the API (created on boot, git-ignored)    |

Set `DATA_DIR` to use a different data directory. The test suite uses this to run
against a temporary copy of the seed data.

Useful scripts:

- `npm run seed` — refresh `data/seed.json` from the GitHub API and reset `data/db.json`
- `npm run reset` — reset `data/db.json` from the existing seed snapshot
- `npm test` — run the API test suite

## Tests

```bash
npm test
```

The suite uses Node's built-in test runner. It starts the app on an ephemeral port
and uses a temporary `DATA_DIR`, so your working `data/db.json` is never modified.
CI runs the same suite on every push and pull request.

## API

Base URL: `http://localhost:3000`

| Method   | Path               | Description                                  |
| -------- | ------------------ | -------------------------------------------- |
| `GET`    | `/health`          | Liveness probe                               |
| `GET`    | `/api/profile`     | GitHub profile                               |
| `GET`    | `/api/profile/repos` | Profile plus its repositories              |
| `GET`    | `/api/repos`       | List repositories (filter, sort, paginate)   |
| `GET`    | `/api/repos/:id`   | Get one repository                           |
| `GET`    | `/api/repos/stats` | Repository counts by language                |
| `POST`   | `/api/repos`       | Create a repository                          |
| `PUT`    | `/api/repos/:id`   | Replace/update a repository                  |
| `DELETE` | `/api/repos/:id`   | Delete a repository                          |

### List query parameters

| Parameter  | Expected behaviour                                            |
| ---------- | ------------------------------------------------------------- |
| `page`     | 1-based page number (default `1`)                             |
| `limit`    | Page size (default `10`, minimum `1`, maximum `100`)          |
| `language` | Case-insensitive language filter                              |
| `q`        | Case-insensitive search over `name` **and** `description`     |
| `fork`     | `true` / `false` filter                                       |
| `sort`     | `stars` returns highest `stargazers_count` first              |

### Expected contract

- `GET /api/repos` returns
  `{ data, page, limit, total, totalPages, hasNextPage, hasPreviousPage }`; page 1
  returns the first item. A page past the end returns empty `data` with metadata
  describing the requested page.
- `GET /api/repos/stats` returns `{ total, forks, byLanguage }`.
- `POST /api/repos` requires a non-empty, trimmed `name`; returns `201` with the
  created repo and a `Location` header. IDs are unique.
- `PUT /api/repos/:id` returns `404` for an unknown ID, cannot change `id`, and
  returns the updated repo.
- `DELETE /api/repos/:id` returns `404` for an unknown ID and `204` on success.
- Malformed JSON returns `400`, not `500`, and error responses do not expose stack traces.

Deviations from this contract are the planted bugs.

## Examples

```bash
# List the first page
curl "http://localhost:3000/api/repos?page=1&limit=10"

# Filter and search
curl "http://localhost:3000/api/repos?language=typescript&q=workflow"

# Get one repo
curl "http://localhost:3000/api/repos/1"

# Stats
curl "http://localhost:3000/api/repos/stats"

# Create
curl -X POST "http://localhost:3000/api/repos" \
  -H "Content-Type: application/json" \
  -d '{"name":"my-new-repo","description":"Created from the API","language":"JavaScript"}'

# Update
curl -X PUT "http://localhost:3000/api/repos/2" \
  -H "Content-Type: application/json" \
  -d '{"name":"renamed-repo","description":"Updated","language":"JavaScript"}'

# Delete
curl -i -X DELETE "http://localhost:3000/api/repos/3"
```

`requests.http` contains the same calls in REST Client format.

## Project layout

```
.
├── data/seed.json          # GitHub snapshot (committed)
├── scripts/seed.js         # refresh snapshot, reset DB
├── scripts/reset.js        # reset DB from snapshot
└── src
    ├── app.js              # Express app, middleware, error handling
    ├── server.js           # HTTP listener
    ├── store.js            # JSON-file persistence
    └── routes
        ├── profile.js
        └── repos.js
```
# buggy-backend-lab
