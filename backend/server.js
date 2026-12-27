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

// This starter uses memory only. Use Redis/PostgreSQL for multi-instance or
// persistent production hosting; restarting this process clears all records.
const sessions = new Map();
const queue = new Map();
const gameServers = new Map();
const requestCounts = new Map();

function rateLimit({ windowMs = 60_000, max = 60 } = {}) {
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || req.socket.remoteAddress || "unknown";
    let record = requestCounts.get(key);

    if (!record || now - record.startedAt >= windowMs) {
      record = { startedAt: now, count: 0 };
    }

    record.count += 1;
    requestCounts.set(key, record);

    if (record.count > max) {
      return res.status(429).json({ error: "Too many requests. Try again shortly." });
    }

    return next();
  };
}

function requireAdmin(req, res, next) {
  const expected = process.env.MATCHMAKER_ADMIN_TOKEN;
  if (!expected) {
    return res.status(503).json({
      error: "Matchmaker administration is not configured on this host."
    });
  }

  const supplied = req.get("authorization") || "";
  const expectedHeader = `Bearer ${expected}`;

  const a = Buffer.from(supplied);
  const b = Buffer.from(expectedHeader);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: "Unauthorized." });
  }

  return next();
}

app.use("/api", rateLimit());

app.get("/", (_req, res) => {
  res.json({
    name: "Project Lithium Backend",
    version: "1.1.0",
    status: "online",
    note: "API and matchmaking foundation; not a Fortnite game server."
  });
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "project-lithium-backend" });
});

app.get("/api/status", (_req, res) => {
  res.json({
    online: true,
    service: "Project Lithium",
    targetBuild: "11.50",
    activeSessions: sessions.size,
    queuedPlayers: queue.size,
    registeredGameServers: gameServers.size,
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
  return res.status(201).json({ success: true, session });
});

// Session listing is restricted to the server administrator.
app.get("/api/sessions", requireAdmin, (_req, res) => {
  res.json({ sessions: Array.from(sessions.values()) });
});

app.delete("/api/sessions/:id", (req, res) => {
  const deleted = sessions.delete(req.params.id);
  if (!deleted) return res.status(404).json({ error: "Session not found." });
  return res.json({ success: true });
});

// Generic queue API. It does not speak Fortnite's proprietary matchmaking
// protocol and cannot make an unmodified Fortnite client connect.
app.post("/api/matchmaking/queue", (req, res) => {
  const { playerName, playlist = "solo", region = "auto" } = req.body || {};

  if (typeof playerName !== "string" ||
      playerName.trim().length < 1 ||
      playerName.trim().length > 32) {
    return res.status(400).json({ error: "A valid playerName is required." });
  }
  if (typeof playlist !== "string" || !/^[a-z0-9_-]{1,32}$/i.test(playlist)) {
    return res.status(400).json({ error: "Invalid playlist." });
  }
  if (typeof region !== "string" || !/^[a-z0-9_-]{1,24}$/i.test(region)) {
    return res.status(400).json({ error: "Invalid region." });
  }

  const ticket = {
    id: crypto.randomUUID(),
    playerName: playerName.trim(),
    playlist,
    region,
    status: "queued",
    match: null,
    createdAt: new Date().toISOString()
  };
  queue.set(ticket.id, ticket);
  return res.status(202).json({ success: true, ticket });
});

app.get("/api/matchmaking/queue/:ticketId", (req, res) => {
  const ticket = queue.get(req.params.ticketId);
  if (!ticket) return res.status(404).json({ error: "Queue ticket not found." });

  const { id, playerName, playlist, region, status, match, createdAt } = ticket;
  return res.json({ ticket: { id, playerName, playlist, region, status, match, createdAt } });
});

app.delete("/api/matchmaking/queue/:ticketId", (req, res) => {
  const deleted = queue.delete(req.params.ticketId);
  if (!deleted) return res.status(404).json({ error: "Queue ticket not found." });
  return res.json({ success: true });
});

// Game servers register and heartbeat using a secret stored only on the host.
// Never put MATCHMAKER_ADMIN_TOKEN in launcher/browser code or GitHub source.
app.post("/api/matchmaker/servers", requireAdmin, (req, res) => {
  const { serverId, region, playlist, address, port, capacity } = req.body || {};

  if (typeof serverId !== "string" || !/^[a-z0-9_-]{3,48}$/i.test(serverId) ||
      typeof region !== "string" || !/^[a-z0-9_-]{1,24}$/i.test(region) ||
      typeof playlist !== "string" || !/^[a-z0-9_-]{1,32}$/i.test(playlist) ||
      typeof address !== "string" || address.length > 255 ||
      !Number.isInteger(port) || port < 1 || port > 65535 ||
      !Number.isInteger(capacity) || capacity < 1 || capacity > 200) {
    return res.status(400).json({ error: "Invalid game server registration." });
  }

  const current = gameServers.get(serverId);
  const server = {
    serverId, region, playlist, address, port, capacity,
    players: current?.players || 0,
    healthy: true,
    lastHeartbeat: new Date().toISOString()
  };
  gameServers.set(serverId, server);
  return res.status(200).json({ success: true, serverId });
});

app.get("/api/matchmaker/servers", requireAdmin, (_req, res) => {
  res.json({ servers: Array.from(gameServers.values()) });
});

// Admin-triggered assignment is a coordination placeholder. It returns the
// registered endpoint; it does not launch or validate a game process.
app.post("/api/matchmaker/assign", requireAdmin, (req, res) => {
  const { ticketId } = req.body || {};
  const ticket = queue.get(ticketId);
  if (!ticket) return res.status(404).json({ error: "Queue ticket not found." });

  const server = Array.from(gameServers.values()).find((candidate) =>
    candidate.healthy &&
    candidate.players < candidate.capacity &&
    (candidate.region === ticket.region || ticket.region === "auto") &&
    candidate.playlist === ticket.playlist
  );

  if (!server) {
    return res.status(409).json({ error: "No compatible registered server has capacity." });
  }

  server.players += 1;
  ticket.status = "assigned";
  ticket.match = {
    serverId: server.serverId,
    address: server.address,
    port: server.port
  };

  return res.json({ success: true, ticketId, match: ticket.match });
});

app.use((req, res) => {
  res.status(404).json({ error: "Endpoint not found." });
});

if (require.main === module) {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Project Lithium backend listening on port ${PORT}`);
  });
}

module.exports = app;
