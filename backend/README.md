# Project Lithium Backend

A small Node.js API foundation for the Project Lithium project.

## Important

This is **not** a Fortnite 11.50 backend, matchmaker, or game server. It provides basic service-status and temporary session endpoints only. A compatible, independently hosted game-server stack and client integration are separate requirements.

## Requirements

- Node.js 20 or newer
- npm

## Run locally

```bash
npm install
npm start
```

The service listens on port 3000 by default. Set the `PORT` environment variable to change it.

## Routes

- `GET /` — service information
- `GET /api/status` — health and session count
- `POST /api/sessions` — create a temporary session; JSON body: `{"playerName":"Example"}`
- `GET /api/sessions` — list temporary sessions
- `DELETE /api/sessions/:id` — delete a session

## Configuration

- `PORT` — listening port (default: 3000)
- `ALLOWED_ORIGIN` — comma-separated browser origins allowed by CORS. Leave unset to disable cross-origin browser requests.

Sessions are stored in memory and disappear when the process restarts. Add persistent storage, authentication, request limits, and deployment monitoring before exposing a production service publicly.
