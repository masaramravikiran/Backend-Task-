# Multiplayer Tic-Tac-Toe (Nakama) — Fullstack Sample Project

**What this repository contains**
- `docker-compose.yml` — Nakama + Postgres for local/dev deployment.
- `server/` — Nakama server runtime (JavaScript match handler + RPC for leaderboard).
- `frontend/` — React (Vite) mobile-first app using `@heroiclabs/nakama-js`.
- `README.md` — This file (setup, architecture, deployment, testing).

**Goal**
A server-authoritative multiplayer Tic-Tac-Toe using Nakama's match runtime. Server validates moves, broadcasts state, supports matchmaking, room creation, multiple concurrent games, and a simple leaderboard RPC.

---

## Quick start (local, development)

**Requirements**
- Docker & Docker Compose
- Node.js (for frontend dev/build)
- npm or yarn

1. Start Nakama & Postgres (local)
```bash
docker compose up -d
```

2. Build frontend
```bash
cd frontend
npm install
npm run dev   # or npm run build and serve the dist
```

3. Register server runtime (JS)
By default, docker compose mounts `./server/runtime` into the Nakama container. The runtime is `server/runtime/match.js`. Nakama will load it automatically if it's placed in `/nakama/data/modules`.

Local development tip: check Nakama logs to ensure modules loaded.

---

## Architecture & design decisions

- **Server-authoritative**: Game logic lives in `server/runtime/match.js` — a Nakama match handler implemented in JavaScript following Nakama's match handler API.
- **Matchmaking**: Frontend uses `socket.matchmakerv2` to create or find matches. Server manages match state, validates moves, and broadcasts updates.
- **Persistence**: Leaderboard uses Nakama storage or leaderboard RPC to record wins (demonstrated via an RPC function).
- **Deployment**: `docker-compose.yml` includes Nakama + Postgres. For production use, deploy Nakama onto a cloud VM or managed Kubernetes; use Cloud SQL / managed Postgres and secure environment variables.

---

## How to test multiplayer functionality

1. Open two browser windows or devices.
2. Start the frontend; login with any username (guest flow).
3. Use "Quick Match" to auto-match with another player, or "Create Room" and share the room ID.
4. Play Tic-Tac-Toe. Moves are validated by server; invalid attempts are rejected.
5. Leaderboard: after finishing a match, the winner's score is recorded (simple RPC).

---

## Files of interest

- `server/runtime/match.js` — core match code (state, join, leave, tick, messages).
- `frontend/src/App.jsx` — UI and Nakama client integration.
- `docker-compose.yml` — quick start for Nakama.

---

## Notes & Next steps

This is a sample production-ready scaffold. To harden for production:
- Add TLS / HTTPS for Nakama and frontend.
- Use environment secrets (not plain text) for DB passwords.
- Add monitoring and autoscaling for Nakama.
- Add persistent storage for player profiles and richer leaderboard.

Happy hacking! — LILA Engineering sample
