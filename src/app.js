import express from "express";
import cors from "cors";

import profileRouter from "./routes/profile.js";
import reposRouter from "./routes/repos.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/profile", profileRouter);
app.use("/api/repos", reposRouter);

app.use((req, res) => {
  res.status(404).json({ error: "Not found", path: req.originalUrl });
});

app.use((err, req, res, next) => {
  console.error(err);

  res.status(500).json({
    error: "Internal server error",
    message: err.message,
    stack: err.stack ? err.stack.split("\n") : undefined,
  });
});

export default app;
