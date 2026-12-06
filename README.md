# virtual-office (`the office`)

> A real-time 2D top-down virtual office flat where distributed teams claim designated PC workstations, walk around shared floorplans, send desk alerts & 1-on-1 chats, start WebRTC voice/video calls, and join an automatic walk-in meeting room.

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-teal.svg)](https://www.apache.org/licenses/LICENSE-2.0)
[![Node.js >= 18](https://img.shields.io/badge/Node.js-%3E%3D18.0.0-339933.svg)](https://nodejs.org/)
[![npm package](https://img.shields.io/badge/npm-virtual--office-CB3837.svg)](https://www.npmjs.com/package/virtual-office)

---

## Table of Contents

- [Quick Start](#quick-start)
- [Floor Maps](#floor-maps)
- [Features](#features)
- [How to Use the Office](#how-to-use-the-office)
- [Workforce Presets](#workforce-presets)
- [CLI Reference](#cli-reference)
- [Programmatic API](#programmatic-api)
- [Local Development](#local-development)
- [Environment Variables](#environment-variables)
- [Architecture & Tech Stack](#architecture--tech-stack)

---

## Quick Start

Run instantly anywhere with `npx` (no cloning or build step required):

```bash
npx virtual-office
```

Then open **`http://localhost:3000`** in your browser — or pass `--open` to launch your default browser automatically:

```bash
npx virtual-office --open
```

### Global Installation

```bash
npm install -g virtual-office
virtual-office --port 4000 --open
```

### Install Inside a Node.js Project

```bash
npm install virtual-office
```

---

## Floor Maps

Choose a floor map when creating a room or switch layouts live from the **Workforce** tab without losing your team's seats or desk designations.

| Architectural Studio Flat (`studio-flat`) | Pixel Office HQ (`game-hq`) | Central Boardroom Loft (`executive-loft`) |
| :---: | :---: | :---: |
| ![Architectural Studio Flat](docs/screenshots/studio-flat.svg) | ![Pixel Office HQ](docs/screenshots/pixel-hq.svg) | ![Central Boardroom Loft](docs/screenshots/boardroom-loft.svg) |
| Sunlit oak open studio with 8+2 PC workstations, kitchenette & espresso nook, lounge corner, quiet alcove, and an upper-right glass Meeting Room. | 2D Pixel RPG-style office surrounded by green lawn & trees, boardwalk entrance, sprint-board meeting nook, burgundy executive wing, cubicle pods, checkered break room, and glowing server racks. | Symmetric twin-wing architectural loft anchored by a central glass conference hub, west/east team wings, and a south espresso bar & lounge. |

> **Tip:** Want to add live browser screenshots of your team in action? Drop PNG captures into `docs/screenshots/` and link them right here.

---

## Features

### 1. Real-Time Multi-User Rooms
- Create or join any room by room code (defaults to `main-flat`).
- Share a direct invite URL (`?room=<room-id>`) with one click using **Copy Invite Link** in the top bar.
- Live presence, avatar movement, desk claims, and status badges (`Available`, `In Call`, `In Meeting`) broadcast in real time over WebSockets (`/ws/office`).

### 2. Interactive 2D Navigation & Collision-Aware Movement
- **Keyboard Movement**: Move smoothly around the office using `W A S D` or the **Arrow Keys**.
- **Click-to-Walk**: Click anywhere on the floorplan to walk there automatically — avatars route around desks, interior walls, and automatically path through the meeting room doorway when entering or leaving.
- **Hover Zones**: Hover over areas like the Kitchenette, Lounge Corner, Server Room, or Meeting Room to inspect room zones.

### 3. Designated PC Workstations & Expandable Desks
- Each floor map provides **8 active PC workstations** plus **2 expandable desks** (up to 10 total).
- Claim an open workstation, leave your desk, or rename any desk's role/designation inline.
- Expand capacity anytime from the sidebar with **+ Add Desk**.

### 4. Click-a-PC Connection Alerts & 1-on-1 Direct Chat
- Click any occupied teammate's PC on the floorplan (or select them in the **Directory** tab) to:
  - **Ping** them with an on-screen notification and optional custom note.
  - Send a **Chat Invite** and open a real-time **1-on-1 Direct Chat** drawer with unread message counters.
  - Send a **Meeting Invite** with a one-click **Join in Meeting Room** action.

### 5. WebRTC Voice, Video & Screen Sharing
- Start **1-on-1 WebRTC voice or video calls** directly from a teammate's PC or directory card.
- Built-in call controls: **Microphone mute/unmute**, **Camera on/off**, **Screen sharing**, and live **Web Audio speaking-level indicators**.
- Graceful audio/video fallback if camera or microphone permissions are unavailable.

### 6. Automatic Walk-In Meeting Room
- Walk into the **Meeting Room** zone (or click **Walk to Meeting Room** in the sidebar) to automatically join a shared multi-party WebRTC video/audio session with everyone else inside the room.
- Walk back out through the doorway (or click **Leave Meeting Room**) to exit the call automatically.

---

## How to Use the Office

1. **Create or Join a Room**:
   - Enter your display name, pick an avatar color, choose a **Room Code** (e.g. `design-sprint`), select a **Workforce Preset**, and pick one of the 3 **Floor Maps**.
   - Click **Enter the Office**.
2. **Claim or Customize Your Workstation**:
   - You are automatically seated at an open desk (or click any open PC desk on the map or in the **Floorplan** sidebar tab to claim it).
   - Switch to the **Workforce** tab to rename roles, add extra desks, apply a preset, or switch floor maps live.
3. **Collaborate with Teammates**:
   - Share your room using **Copy Invite Link** in the top-right header.
   - Click a teammate's desk to **Ping**, **Chat**, or start a **Voice / Video Call**.
   - Walk into the **Meeting Room** whenever you want an instant group huddle.

---

## Workforce Presets

Quickly populate all 10 desk designations with domain-tailored team roles (or customize any desk individually):

| Preset | Example Roles |
| :--- | :--- |
| **Tech & Product** | Product Lead, Frontend Engineer, Backend Engineer, UX Designer, QA Specialist, Data Analyst, Operations Manager, Client Success, DevOps Engineer, Growth Lead |
| **Architecture & Design** | Principal Architect, Interior Designer, Structural Engineer, CAD Drafter, Project Manager, Lighting Specialist, Sustainability Lead, Client Coordinator, Model Maker, Site Supervisor |
| **Healthcare & Care Team** | Medical Director, Nurse Practitioner, Care Coordinator, Clinical Pharmacist, Patient Intake, Health Informatics, Billing Specialist, Telehealth Lead, Lab Liaison, Compliance Officer |
| **Creative & Sales** | Creative Director, Account Executive, Brand Strategist, Copywriter, Art Director, Media Buyer, Social Lead, Client Partner, Video Producer, Finance Controller |
| **Legal & Advisory** | Managing Partner, Senior Counsel, Corporate Associate, Lead Paralegal, Compliance Advisor, Contract Specialist, Research Analyst, Client Intake, Tax Consultant, Operations Director |

---

## CLI Reference

```text
Usage:
  virtual-office [options]

Options:
  -p, --port <number>   Port to listen on (default: PORT env or 3000)
  -H, --host <address>  Host address to bind (default: HOST env or 0.0.0.0)
  -e, --env <path>      Path to a .env file (default: ./.env if present)
  -o, --open            Open the Virtual Office in your default browser
  -v, --version         Print version
  -h, --help            Show this help message
```

Examples:

```bash
# Start on port 8080 and open in browser
npx virtual-office --port 8080 --open

# Load environment variables from a custom file
virtual-office --env ./config/.env.production
```

---

## Programmatic API

Embed the Virtual Office server directly inside your own Node.js application (ESM, CommonJS, and TypeScript supported):

### ESM

```js
import { startServer } from 'virtual-office';

const office = await startServer({
  port: 4000,
  host: '0.0.0.0',
});

console.log(`Virtual Office live at ${office.url}`);

// Gracefully shut down when done:
await office.close();
```

### CommonJS

```js
const { startServer } = require('virtual-office');

startServer({ port: 4000 }).then((office) => {
  console.log(`Virtual Office live at ${office.url}`);
});
```

### Options (`StartServerOptions`)

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `port` | `number` | `process.env.PORT \|\| 3000` | HTTP & WebSocket port (`0` selects an ephemeral port) |
| `host` | `string` | `process.env.HOST \|\| '0.0.0.0'` | Network interface to bind |
| `envFile` | `string \| false` | `./.env` | Path to `.env` file to load, or `false` to skip |
| `dev` | `boolean` | `false` (in built package) | Enable Vite dev middleware instead of serving prebuilt `dist/` |
| `quiet` | `boolean` | `false` | Suppress the startup URL log line |

---

## Local Development

Clone the repository and run the full Vite + Express + WebSocket stack locally:

```bash
git clone https://github.com/williamgladston/the-office.git
cd the-office

# 1. Create local environment file from template
cp .env.example .env

# 2. Install dependencies
npm install

# 3. Start development server with Vite HMR
npm run dev
```

Open **`http://localhost:3000`** in your browser.

### Available npm Scripts

| Script | Description |
| :--- | :--- |
| `npm run dev` | Runs `server.ts` via `tsx` with live Vite HMR middleware |
| `npm run lint` | Runs TypeScript type-checking (`tsc --noEmit`) |
| `npm run build` | Builds frontend (`vite build`), server (`dist/server.cjs`), and ESM wrapper (`dist/index.mjs`) |
| `npm start` | Runs the compiled production server (`node dist/server.cjs`) |

---

## Environment Variables

If a `.env` file exists in your current working directory, `virtual-office` loads it automatically (without overriding variables already set in your shell).

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `PORT` | No | `3000` | Server port for HTTP and WebSockets |
| `HOST` | No | `0.0.0.0` | Bind host address |
| `GEMINI_API_KEY` | No | — | Optional Gemini API key for `/api/generate-*` and `/api/chat-*` proxy routes. The virtual office rooms, chat, and WebRTC calls work without it. |

---

## Architecture & Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons, HTML5 2D Canvas (`FloorplanCanvas`)
- **Real-Time Sync & Media**: Native WebRTC (`RTCPeerConnection` + Web Audio API speaking detection) signaled over WebSockets (`ws` at `/ws/office`)
- **Backend & Bundling**: Express 4, Node.js HTTP server, Vite 6, `esbuild`

---

## License

Licensed under the [Apache-2.0 License](https://www.apache.org/licenses/LICENSE-2.0).
