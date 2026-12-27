# Project Lithium Backend

Node.js API and generic matchmaking foundation for Project Lithium.

## Important compatibility note

This repository is **not** a complete Fortnite 11.50 backend, matchmaker, or game server. The queue and server-registration routes are generic coordination APIs. They do not implement Fortnite's client protocol, player authentication, game replication, or launch a Fortnite dedicated server. A compatible, legally operated game-server stack and client integration must be added and tested separately before players can join actual matches.

## Requirements

- Node.js 20 or newer
- npm

## Run locally

From this folder:

```bash
npm install
npm start
```

The service listens on port 3000 by default. Set `PORT` to change it.

## Deploy on Render

A deployment blueprint is included at the repository root in `render.yaml`.

1. Sign in to Render and choose **New → Blueprint**.
2. Connect the `devdev375/project-lithium` GitHub repository.
3. Review the `project-lithium-backend` web service and deploy it.
4. Render generates `MATCHMAKER_ADMIN_TOKEN` as a private environment secret. Keep it private; never paste it into the launcher, a website, Discord, or GitHub.
5. After deployment, open the service's `/api/health` URL. A healthy service returns JSON with `"ok": true`.

The blueprint uses Render's free web-service plan as a starter. Free services may sleep when idle, so this is not suitable for reliable live matchmaking. The current backend also stores sessions, queues, and registered servers in memory; restarting or redeploying clears them. Do not announce public matches based on this starter service.

## API routes

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/` | Service information |
| GET | `/api/health` | Health check |
| GET | `/api/status` | Service and in-memory counts |
| POST | `/api/sessions` | Create a temporary session |
| GET | `/api/sessions` | List sessions (admin token required) |
| DELETE | `/api/sessions/:id` | Delete a session by its unguessable ID |
| POST | `/api/matchmaking/queue` | Join a generic queue |
| GET | `/api/matchmaking/queue/:ticketId` | Check queue ticket |
| DELETE | `/api/matchmaking/queue/:ticketId` | Leave queue |
| POST | `/api/matchmaker/servers` | Register/update a game server (admin token required) |
| GET | `/api/matchmaker/servers` | List game servers (admin token required) |
| POST | `/api/matchmaker/assign` | Assign a queued ticket (admin token required) |

Example queue request:

```json
{
  "playerName": "ExamplePlayer",
  "playlist": "solo",
  "region": "auto"
}
```

## Environment variables

- `PORT` — listening port (default: 3000)
- `ALLOWED_ORIGIN` — comma-separated browser origins allowed by CORS. If unset, cross-origin browser access is disabled.
- `MATCHMAKER_ADMIN_TOKEN` — long random secret required for server registration, server listing, queue assignment, and session listing. Configure it in the hosting provider's secret/environment settings. Never commit it or put it in launcher code.

## Limitations before public production

- Data is in memory and is lost on restart; multiple instances will not share queue state.
- The simple in-process rate limiter is a starter safeguard, not a distributed abuse-prevention system.
- Add persistent storage (for example PostgreSQL/Redis), proper player authentication, server heartbeats and stale-server cleanup, monitoring, backups, and stronger operational controls before public launch.
- Keep the admin token private. Do not expose admin routes to browsers or distribute the token to players.
