const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const crypto = require("node:crypto");

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({
  origin: process.env.ALLOWED_ORIGIN
    ? process.env.ALLOWED_ORIGIN.split(",").map((value) => value.trim())
    : false
}));
app.use(express.json({ limit: "16kb" }));

// Temporary in-memory session storage.
// Sessions are cleared when the process restarts. Add a database before
// using this service for a persistent public deployment.
const sessions = new Map();

app.get("/", (_req, res) => {
  res.json({
    name: "Project Lithium Backend",
    version: "1.0.0",
    status: "online",
    note: "Backend foundation only; not a Fortnite game server."
  });
});

app.get("/api/status", (_req, res) => {
  res.json({
    online: true,
    service: "Project Lithium",
    targetBuild: "11.50",
    activeSessions: sessions.size,
    uptimeSeconds: Math.floor(process.uptime())
  });
});

app.post("/api/sessions", (req, res) => {
  const playerName = req.body?.playerName;

  if (typeof playerName !== "string" ||
      playerName.trim().length < 1 ||
      playerName.trim().length > 32) {
    return res.status(400).json({
      error: "playerName must be a string between 1 and 32 characters."
    });
  }

  const session = {
    id: crypto.randomUUID(),
    playerName: playerName.trim(),
    createdAt: new Date().toISOString()
  };

  sessions.set(session.id, session);

  return res.status(201).json({
    success: true,
    session
  });
});

app.get("/api/sessions", (_req, res) => {
  res.json({
    sessions: Array.from(sessions.values())
  });
});

app.delete("/api/sessions/:id", (req, res) => {
  const deleted = sessions.delete(req.params.id);

  if (!deleted) {
    return res.status(404).json({ error: "Session not found." });
  }

  return res.json({ success: true });
});

app.use((req, res) => {
  res.status(404).json({ error: "Endpoint not found." });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Project Lithium backend listening on port ${PORT}`);
});
