import express from "express";
import { getDb } from "../store.js";

const router = express.Router();

// GET /api/profile
router.get("/", (req, res) => {
  const { profile } = getDb();
  res.json(profile);
});

// GET /api/profile/repos
router.get("/repos", (req, res) => {
  const { repos, profile } = getDb();

  res.json({
    owner: profile.login,
    count: repos.length,
    repos,
  });
});

export default router;
