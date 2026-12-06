/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import express from "express";
import http from "http";
import crypto from "crypto";
import path from "path";
import fs from "fs";
import { fileURLToPath, pathToFileURL } from "url";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI } from "@google/genai";
import type {
  ClientMessage,
  DeskState,
  FloorMapId,
  OfficeUser,
  RoomSnapshot,
  ServerMessage,
} from "./shared/officeTypes";
import {
  AVATAR_COLORS,
  DEFAULT_FLOOR_MAP_ID,
  WORKFORCE_PRESETS,
  clampWalkablePosition,
  createInitialDesks,
  getFloorMap,
  getSpawnPosition,
  isInsideMeetingRoom,
  isValidFloorMapId,
  remapDesksToFloorMap,
} from "./shared/floorplan";

class BoundedMap<K, V> extends Map<K, V> {
  maxEntries: number;
  constructor(maxEntries: number) {
    super();
    this.maxEntries = maxEntries;
  }
  set(key: K, value: V): this {
    if (this.has(key)) {
      this.delete(key);
    } else if (this.size >= this.maxEntries) {
      const oldest = this.keys().next().value;
      if (oldest !== undefined) this.delete(oldest);
    }
    return super.set(key, value);
  }
}


function stripHttpOptions(val: any): any {
  if (!val || typeof val !== "object") return val;
  if (Array.isArray(val)) return val.map(stripHttpOptions);
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(val)) {
    if (
      k === "httpOptions" ||
      k === "http_options" ||
      k === "__proto__" ||
      k === "constructor" ||
      k === "prototype" ||
      k === "cachedContent" ||
      k === "cached_content" ||
      k === "fileSearch" ||
      k === "file_search" ||
      k === "corpora" ||
      k === "semanticRetriever" ||
      k === "semantic_retriever"
    ) continue;
    if ((k === "fileData" || k === "file_data") && v && typeof v === "object") {
      const rawU = (v as any).fileUri ?? (v as any).file_uri;
      const u = typeof rawU === "string" ? rawU.trim() : "";
      if (!/^https:\/\/(?:www\.|m\.)?(?:youtube\.com|youtu\.be)\//i.test(u)) continue;
    }
    out[k] = stripHttpOptions(v);
  }
  return out;
}


const MODEL_UPGRADES: Record<string, string> = {
  "gemini-2.5-flash": "gemini-3.5-flash-lite",
  "gemini-2.5-pro": "gemini-3.8-flash",
  "gemini-3-pro-preview": "gemini-3.1-pro-preview",
  "gemini-2.0-flash": "gemini-3-flash-preview",
  "gemini-2.0-flash-exp": "gemini-3-flash-preview",
};

const ALLOWED_MODEL_RE = /^(?!.*\.\.)(?:models\/)?(?:gemini-|imagen-|veo-|lyria-|learnlm-|text-embedding-|gemini-embedding-)[a-zA-Z0-9._-]+$/;

function resolveModel(model?: string): string {
  const candidate = !model ? "gemini-3-flash-preview" : MODEL_UPGRADES[model] || model;
  if (!ALLOWED_MODEL_RE.test(candidate)) {
    throw new Error(`Disallowed model: ${candidate}`);
  }
  return candidate;
}

function serializeGenerateContentResponse(r: any) {
  return {
    candidates: r?.candidates,
    promptFeedback: r?.promptFeedback,
    usageMetadata: r?.usageMetadata,
    modelVersion: r?.modelVersion,
    responseId: r?.responseId,
    text: r?.text,
    functionCalls: r?.functionCalls,
    data: r?.data,
    executableCode: r?.executableCode,
    codeExecutionResult: r?.codeExecutionResult,
  };
}

const chats = new BoundedMap<string, any>(200);
const videoOps = new BoundedMap<string, { op: any; ownerKey: string }>(100);

function getClientKey(req: any): string {
  const raw = req?.headers?.["x-client-id"];
  if (typeof raw === "string" && /^[a-zA-Z0-9_-]{8,128}$/.test(raw.trim())) {
    return `cid:${raw.trim()}`;
  }
  const xffParts = String(req?.headers?.["x-forwarded-for"] || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const xff = xffParts.length >= 2 ? xffParts[xffParts.length - 2] : (xffParts[0] || "");
  return `ip:${xff || req?.ip || req?.socket?.remoteAddress || "unknown"}`;
}

export interface StartServerOptions {
  port?: number;
  host?: string;
  dev?: boolean;
  envFile?: string | false;
  quiet?: boolean;
}

export interface StartServerResult {
  app: express.Express;
  httpServer: http.Server;
  wss: WebSocketServer;
  port: number;
  host: string;
  url: string;
  close: () => Promise<void>;
}

function resolvePackagePaths() {
  const currentDir =
    typeof __dirname !== "undefined"
      ? __dirname
      : path.dirname(fileURLToPath(import.meta.url));
  const isBuiltBundle = path.basename(currentDir) === "dist";
  const packageRoot = isBuiltBundle ? path.resolve(currentDir, "..") : currentDir;
  const distPath = isBuiltBundle ? currentDir : path.join(packageRoot, "dist");
  return { isBuiltBundle, packageRoot, distPath };
}

function loadEnvFile(envPath: string) {
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    if (!key || process.env[key] !== undefined) continue;
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    process.env[key] = val;
  }
}

export async function startServer(
  options: StartServerOptions = {}
): Promise<StartServerResult> {
  if (options.envFile !== false) {
    const targetEnv = options.envFile || path.join(process.cwd(), ".env");
    loadEnvFile(targetEnv);
  }

  const { isBuiltBundle, packageRoot, distPath } = resolvePackagePaths();
  const app = express();
  app.set("trust proxy", 2);
  const PORT = options.port ?? (Number(process.env.PORT) || 3000);
  const HOST = options.host ?? process.env.HOST ?? "0.0.0.0";

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.use((req, _res, next) => {
    if (req.body && typeof req.body === "object") {
      req.body = stripHttpOptions(req.body);
    }
    next();
  });

  for (const dir of ["examples", "assets", "public"]) {
    const pkgDirPath = path.join(packageRoot, dir);
    if (fs.existsSync(pkgDirPath)) {
      app.use(`/${dir}`, express.static(pkgDirPath));
    }
    const cwdDirPath = path.join(process.cwd(), dir);
    if (cwdDirPath !== pkgDirPath && fs.existsSync(cwdDirPath)) {
      app.use(`/${dir}`, express.static(cwdDirPath));
    }
  }

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/api/generate-content", async (req, res): Promise<any> => {
    try {
      const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error: "API key is not configured. Please add your GEMINI_API_KEY in Settings > Secrets.",
        });
      }
      const ai = new GoogleGenAI({ apiKey });
      const params = { ...req.body, model: resolveModel(req.body?.model) };
      const response = await ai.models.generateContent(params);
      return res.json(serializeGenerateContentResponse(response));
    } catch (error: any) {
      console.error("[Backend] /api/generate-content error:", error);
      return res.status(500).json({ error: error.message || "Failed to generate content." });
    }
  });

  app.post("/api/generate-content-stream", async (req, res): Promise<any> => {
    try {
      const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error: "API key is not configured. Please add your GEMINI_API_KEY in Settings > Secrets.",
        });
      }
      const ai = new GoogleGenAI({ apiKey });
      const params = { ...req.body, model: resolveModel(req.body?.model) };
      const stream = await ai.models.generateContentStream(params);
      res.setHeader("Content-Type", "application/x-ndjson");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      for await (const chunk of stream) {
        res.write(JSON.stringify(serializeGenerateContentResponse(chunk)) + "\n");
      }
      res.end();
    } catch (error: any) {
      console.error("[Backend] /api/generate-content-stream error:", error);
      if (!res.headersSent) {
        return res.status(500).json({ error: error.message || "Failed to stream content." });
      }
      res.end();
    }
  });

  app.post("/api/chat-message", async (req, res): Promise<any> => {
    try {
      const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error: "API key is not configured. Please add your GEMINI_API_KEY in Settings > Secrets.",
        });
      }
      const { sessionId, model, config, history, message, msgConfig } = req.body || {};
      const ai = new GoogleGenAI({ apiKey });
      const chatKey = sessionId ? `${getClientKey(req)}:${String(sessionId).slice(0, 128)}` : "";
      let chat = chatKey ? chats.get(chatKey) : undefined;
      if (!chat) {
        chat = ai.chats.create({
          model: resolveModel(model),
          config,
          history,
        });
        if (chatKey) chats.set(chatKey, chat);
      }
      const response = await chat.sendMessage({ message, config: msgConfig });
      return res.json(serializeGenerateContentResponse(response));
    } catch (error: any) {
      console.error("[Backend] /api/chat-message error:", error);
      return res.status(500).json({ error: error.message || "Failed to send chat message." });
    }
  });

  app.post("/api/chat-stream", async (req, res): Promise<any> => {
    try {
      const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error: "API key is not configured. Please add your GEMINI_API_KEY in Settings > Secrets.",
        });
      }
      const { sessionId, model, config, history, message, msgConfig } = req.body || {};
      const ai = new GoogleGenAI({ apiKey });
      const chatKey = sessionId ? `${getClientKey(req)}:${String(sessionId).slice(0, 128)}` : "";
      let chat = chatKey ? chats.get(chatKey) : undefined;
      if (!chat) {
        chat = ai.chats.create({
          model: resolveModel(model),
          config,
          history,
        });
        if (chatKey) chats.set(chatKey, chat);
      }
      const stream = await chat.sendMessageStream({ message, config: msgConfig });
      res.setHeader("Content-Type", "application/x-ndjson");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      for await (const chunk of stream) {
        res.write(JSON.stringify(serializeGenerateContentResponse(chunk)) + "\n");
      }
      res.end();
    } catch (error: any) {
      console.error("[Backend] /api/chat-stream error:", error);
      if (!res.headersSent) {
        return res.status(500).json({ error: error.message || "Failed to stream chat message." });
      }
      res.end();
    }
  });

  app.post("/api/generate-images", async (req, res): Promise<any> => {
    try {
      const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error: "API key is not configured. Please add your GEMINI_API_KEY in Settings > Secrets.",
        });
      }
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateImages({ ...req.body, model: resolveModel(req.body?.model || "imagen-3.0-generate-002") });
      return res.json(response);
    } catch (error: any) {
      console.error("[Backend] /api/generate-images error:", error);
      return res.status(500).json({ error: error.message || "Failed to generate images." });
    }
  });

  app.post("/api/generate-videos", async (req, res): Promise<any> => {
    try {
      const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error: "API key is not configured. Please add your GEMINI_API_KEY in Settings > Secrets.",
        });
      }
      const ai = new GoogleGenAI({ apiKey });
      const body = { ...req.body };
      delete body.video;
      if (body.video && typeof body.video === 'object') { const c = { ...body.video }; delete c.uri; delete c.videoUri; body.video = Object.keys(c).length ? c : undefined; }
      delete body.source;
      body.model = resolveModel(body.model || "veo-3.1-fast-generate-preview");
      const op = await ai.models.generateVideos(body);
      if (op.name) {
        videoOps.set(op.name, { op, ownerKey: getClientKey(req) });
      }
      return res.json({
        name: op.name,
        done: op.done,
        metadata: op.metadata,
        error: op.error,
        response: op.response,
      });
    } catch (error: any) {
      console.error("[Backend] /api/generate-videos error:", error);
      return res.status(500).json({ error: error.message || "Failed to start video generation." });
    }
  });

  app.post("/api/videos-operation", async (req, res): Promise<any> => {
    try {
      const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error: "API key is not configured. Please add your GEMINI_API_KEY in Settings > Secrets.",
        });
      }
      const ai = new GoogleGenAI({ apiKey });
      const opName = req.body?.operation?.name;
      const storedOp = opName ? videoOps.get(opName) : undefined;
      if (!storedOp) {
        return res.status(404).json({ error: "Video operation not found on server." });
      }
      const op = await ai.operations.getVideosOperation({ operation: storedOp.op });
      if (op.name) {
        videoOps.set(op.name, { op, ownerKey: getClientKey(req) });
      }
      const responseCopy = op.response ? JSON.parse(JSON.stringify(op.response)) : undefined;
      if (op.done && responseCopy?.generatedVideos) {
        for (const gv of responseCopy.generatedVideos) {
          if (gv.video?.uri) {
            gv.video.uri = `/api/video-download?uri=${encodeURIComponent(gv.video.uri)}`;
          }
        }
      }
      return res.json({
        name: op.name,
        done: op.done,
        metadata: op.metadata,
        error: op.error,
        response: responseCopy,
      });
    } catch (error: any) {
      console.error("[Backend] /api/videos-operation error:", error);
      return res.status(500).json({ error: error.message || "Failed to poll video operation." });
    }
  });

  app.get("/api/video-download", (_req, res) => {
    res.status(404).json({ error: "Video download is not enabled for this applet." });
  });

  const useViteDev =
    options.dev !== undefined
      ? options.dev
      : !isBuiltBundle && process.env.NODE_ENV !== "production";

  if (useViteDev) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      ["/server.cjs", "/server.cjs.map", "/index.mjs"],
      (_req: any, res: any) => res.status(404).end()
    );
    app.use(express.static(distPath));
    app.use((_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const httpServer = http.createServer(app);

  // --- Authoritative Virtual Office Real-Time Hub ---
  interface OfficeRoom {
    roomId: string;
    floorMapId: FloorMapId;
    workforcePreset: string;
    desks: DeskState[];
    users: Map<string, OfficeUser>;
    sockets: Map<string, WebSocket>;
    activeCalls: Map<string, { peerId: string; callId: string }>;
  }

  const rooms = new Map<string, OfficeRoom>();

  function getOrCreateRoom(rawRoomId: string, requestedMapId?: FloorMapId): OfficeRoom {
    const cleanId =
      typeof rawRoomId === "string" && /^[a-zA-Z0-9_-]{1,40}$/.test(rawRoomId.trim())
        ? rawRoomId.trim()
        : "main-flat";
    const safeMapId: FloorMapId = isValidFloorMapId(requestedMapId)
      ? requestedMapId
      : DEFAULT_FLOOR_MAP_ID;
    let room = rooms.get(cleanId);
    if (!room) {
      room = {
        roomId: cleanId,
        floorMapId: safeMapId,
        workforcePreset: "tech-product",
        desks: createInitialDesks("tech-product", safeMapId),
        users: new Map(),
        sockets: new Map(),
        activeCalls: new Map(),
      };
      rooms.set(cleanId, room);
    } else if (room.users.size === 0 && requestedMapId && isValidFloorMapId(requestedMapId) && room.floorMapId !== requestedMapId) {
      // If an empty default room is entered with a newly chosen floor map, apply it cleanly
      room.floorMapId = requestedMapId;
      room.desks = remapDesksToFloorMap(room.desks, requestedMapId);
    }
    return room;
  }

  function sendToSocket(ws: WebSocket | undefined, msg: ServerMessage) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  function broadcastRoom(room: OfficeRoom, msg: ServerMessage, excludeUserId?: string) {
    const payload = JSON.stringify(msg);
    for (const [uid, sock] of room.sockets.entries()) {
      if (uid === excludeUserId) continue;
      if (sock.readyState === WebSocket.OPEN) {
        sock.send(payload);
      }
    }
  }

  function buildSnapshot(room: OfficeRoom): RoomSnapshot {
    return {
      roomId: room.roomId,
      floorMapId: room.floorMapId,
      workforcePreset: room.workforcePreset,
      desks: room.desks,
      users: Array.from(room.users.values()),
    };
  }

  function computeUserStatus(room: OfficeRoom, user: OfficeUser): OfficeUser["status"] {
    if (user.inMeetingRoom) return "in-meeting";
    if (room.activeCalls.has(user.id)) return "in-call";
    return "available";
  }

  const wss = new WebSocketServer({ server: httpServer, path: "/ws/office" });

  wss.on("connection", (ws: WebSocket) => {
    let currentRoom: OfficeRoom | null = null;
    let userId: string | null = null;

    ws.on("message", (raw) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      if (!msg || typeof msg !== "object" || typeof msg.type !== "string") return;

      if (msg.type === "user:join") {
        // Leave previous room if re-joining on same socket
        if (currentRoom && userId) {
          handleDisconnect(currentRoom, userId);
        }

        const requestedMap = isValidFloorMapId(msg.floorMapId) ? msg.floorMapId : undefined;
        const room = getOrCreateRoom(msg.roomId, requestedMap);
        const newId = crypto.randomUUID().slice(0, 12);
        const safeName =
          typeof msg.name === "string" && msg.name.trim().length > 0
            ? msg.name.trim().slice(0, 28)
            : `Teammate ${room.users.size + 1}`;
        const safeColor =
          typeof msg.avatarColor === "string" && /^#[0-9a-fA-F]{6}$/.test(msg.avatarColor)
            ? msg.avatarColor
            : AVATAR_COLORS[room.users.size % AVATAR_COLORS.length];

        let spawn = getSpawnPosition(room.users.size, room.floorMapId);
        let claimedDesk: DeskState | undefined;

        if (msg.preferredDeskId) {
          const requested = room.desks.find(
            (d) => d.id === msg.preferredDeskId && d.active && !d.occupantId
          );
          if (requested) {
            claimedDesk = requested;
          }
        }
        // If no preferred desk specified, auto-seat at first open desk if available
        if (!claimedDesk && msg.preferredDeskId !== null) {
          claimedDesk = room.desks.find((d) => d.active && !d.occupantId);
        }

        if (claimedDesk) {
          claimedDesk.occupantId = newId;
          spawn = { x: claimedDesk.seatX, y: claimedDesk.seatY };
        }

        const user: OfficeUser = {
          id: newId,
          name: safeName,
          avatarColor: safeColor,
          x: spawn.x,
          y: spawn.y,
          facing: claimedDesk ? claimedDesk.facing : "up",
          deskId: claimedDesk ? claimedDesk.id : null,
          inMeetingRoom: isInsideMeetingRoom(spawn.x, spawn.y, room.floorMapId),
          status: "available",
          mediaState: { audio: true, video: true, screenSharing: false },
        };

        room.users.set(newId, user);
        room.sockets.set(newId, ws);
        currentRoom = room;
        userId = newId;

        sendToSocket(ws, {
          type: "room:init",
          selfId: newId,
          snapshot: buildSnapshot(room),
        });

        broadcastRoom(room, { type: "user:joined", user }, newId);
        if (claimedDesk) {
          broadcastRoom(room, { type: "desk:updated", desk: claimedDesk }, newId);
        }
        return;
      }

      if (!currentRoom || !userId) return;
      const room = currentRoom;
      const user = room.users.get(userId);
      if (!user) return;

      switch (msg.type) {
        case "user:move": {
          if (typeof msg.x !== "number" || typeof msg.y !== "number") return;
          const clamped = clampWalkablePosition(user.x, user.y, msg.x, msg.y, room.floorMapId);
          user.x = Math.round(clamped.x);
          user.y = Math.round(clamped.y);
          if (
            msg.facing === "up" ||
            msg.facing === "down" ||
            msg.facing === "left" ||
            msg.facing === "right"
          ) {
            user.facing = msg.facing;
          }

          // Release desk if user walked away from their seat
          if (user.deskId) {
            const desk = room.desks.find((d) => d.id === user.deskId);
            if (desk) {
              const dist = Math.hypot(user.x - desk.seatX, user.y - desk.seatY);
              if (dist > 44) {
                desk.occupantId = null;
                user.deskId = null;
                broadcastRoom(room, { type: "desk:updated", desk });
              }
            }
          }

          const nowInMeeting = isInsideMeetingRoom(user.x, user.y, room.floorMapId);
          user.inMeetingRoom = nowInMeeting;
          user.status = computeUserStatus(room, user);

          broadcastRoom(room, {
            type: "user:moved",
            userId: user.id,
            x: user.x,
            y: user.y,
            facing: user.facing,
            deskId: user.deskId,
            inMeetingRoom: user.inMeetingRoom,
            status: user.status,
          });
          break;
        }

        case "desk:claim": {
          const targetDesk = room.desks.find((d) => d.id === msg.deskId && d.active);
          if (!targetDesk) return;
          if (targetDesk.occupantId && targetDesk.occupantId !== user.id) {
            sendToSocket(ws, {
              type: "error",
              message: `${targetDesk.designation} is currently occupied.`,
            });
            return;
          }

          // Vacate prior desk if any
          if (user.deskId && user.deskId !== targetDesk.id) {
            const prevDesk = room.desks.find((d) => d.id === user.deskId);
            if (prevDesk && prevDesk.occupantId === user.id) {
              prevDesk.occupantId = null;
              broadcastRoom(room, { type: "desk:updated", desk: prevDesk });
            }
          }

          targetDesk.occupantId = user.id;
          user.deskId = targetDesk.id;
          user.x = targetDesk.seatX;
          user.y = targetDesk.seatY;
          user.facing = targetDesk.facing;
          user.inMeetingRoom = false;
          user.status = computeUserStatus(room, user);

          broadcastRoom(room, { type: "desk:updated", desk: targetDesk });
          broadcastRoom(room, {
            type: "user:moved",
            userId: user.id,
            x: user.x,
            y: user.y,
            facing: user.facing,
            deskId: user.deskId,
            inMeetingRoom: user.inMeetingRoom,
            status: user.status,
          });
          break;
        }

        case "desk:leave": {
          if (!user.deskId) return;
          const prevDesk = room.desks.find((d) => d.id === user.deskId);
          if (prevDesk && prevDesk.occupantId === user.id) {
            prevDesk.occupantId = null;
            broadcastRoom(room, { type: "desk:updated", desk: prevDesk });
          }
          user.deskId = null;
          broadcastRoom(room, { type: "user:updated", user });
          break;
        }

        case "desk:update-designation": {
          const desk = room.desks.find((d) => d.id === msg.deskId);
          const cleanLabel =
            typeof msg.designation === "string" ? msg.designation.trim().slice(0, 36) : "";
          if (!desk || !cleanLabel) return;
          desk.designation = cleanLabel;
          room.workforcePreset = "custom";
          broadcastRoom(room, { type: "desk:updated", desk });
          break;
        }

        case "desk:add": {
          const inactive = room.desks.find((d) => !d.active);
          if (!inactive) {
            sendToSocket(ws, {
              type: "error",
              message: "All 10 studio workstation slots are already active.",
            });
            return;
          }
          const cleanLabel =
            typeof msg.designation === "string" && msg.designation.trim().length > 0
              ? msg.designation.trim().slice(0, 36)
              : inactive.designation;
          inactive.active = true;
          inactive.designation = cleanLabel;
          broadcastRoom(room, {
            type: "room:desks-synced",
            workforcePreset: room.workforcePreset,
            desks: room.desks,
          });
          break;
        }

        case "desk:apply-preset": {
          const preset = WORKFORCE_PRESETS.find((p) => p.id === msg.presetId);
          if (!preset) return;
          room.workforcePreset = preset.id;
          room.desks.forEach((desk, index) => {
            desk.designation = preset.designations[index] ?? desk.designation;
          });
          broadcastRoom(room, {
            type: "room:desks-synced",
            workforcePreset: room.workforcePreset,
            desks: room.desks,
          });
          break;
        }

        case "room:change-floor-map": {
          if (!isValidFloorMapId(msg.floorMapId)) return;
          if (room.floorMapId === msg.floorMapId) return;

          room.floorMapId = msg.floorMapId;
          room.desks = remapDesksToFloorMap(room.desks, msg.floorMapId);

          const nextMap = getFloorMap(msg.floorMapId);
          let meetingIdx = 0;
          let walkIdx = 0;

          for (const u of room.users.values()) {
            if (u.deskId) {
              const mappedDesk = room.desks.find((d) => d.id === u.deskId);
              if (mappedDesk) {
                u.x = mappedDesk.seatX;
                u.y = mappedDesk.seatY;
                u.facing = mappedDesk.facing;
                u.inMeetingRoom = false;
                u.status = computeUserStatus(room, u);
                continue;
              }
            }
            if (u.inMeetingRoom) {
              const seat = nextMap.meetingRoomSeats[meetingIdx % nextMap.meetingRoomSeats.length];
              meetingIdx += 1;
              u.x = seat.x;
              u.y = seat.y;
              u.inMeetingRoom = true;
              u.status = computeUserStatus(room, u);
            } else {
              const pos = getSpawnPosition(walkIdx, msg.floorMapId);
              walkIdx += 1;
              u.x = pos.x;
              u.y = pos.y;
              u.inMeetingRoom = isInsideMeetingRoom(u.x, u.y, msg.floorMapId);
              u.status = computeUserStatus(room, u);
            }
          }

          broadcastRoom(room, {
            type: "room:map-changed",
            floorMapId: room.floorMapId,
            desks: room.desks,
            users: Array.from(room.users.values()),
          });
          break;
        }

        case "user:media-state": {
          if (!msg.mediaState || typeof msg.mediaState !== "object") return;
          user.mediaState = {
            audio: Boolean(msg.mediaState.audio),
            video: Boolean(msg.mediaState.video),
            screenSharing: Boolean(msg.mediaState.screenSharing),
          };
          broadcastRoom(room, { type: "user:updated", user });
          break;
        }

        case "call:invite": {
          const targetUser = room.users.get(msg.toUserId);
          const targetSocket = room.sockets.get(msg.toUserId);
          if (!targetUser || !targetSocket) {
            sendToSocket(ws, {
              type: "call:declined",
              callId: msg.callId,
              fromUserId: msg.toUserId,
              reason: "Teammate is no longer connected.",
            });
            return;
          }
          if (room.activeCalls.has(msg.toUserId)) {
            sendToSocket(ws, {
              type: "call:declined",
              callId: msg.callId,
              fromUserId: msg.toUserId,
              reason: `${targetUser.name} is currently on another call.`,
            });
            return;
          }
          const callerDesk = room.desks.find((d) => d.id === user.deskId);
          sendToSocket(targetSocket, {
            type: "call:incoming",
            callId: msg.callId,
            fromUserId: user.id,
            fromName: user.name,
            fromDesignation: callerDesk?.designation ?? "Studio Floor",
            callType: msg.callType === "voice" ? "voice" : "video",
          });
          break;
        }

        case "call:accept": {
          const callerSocket = room.sockets.get(msg.toUserId);
          const callerUser = room.users.get(msg.toUserId);
          if (!callerSocket || !callerUser) return;
          room.activeCalls.set(user.id, { peerId: callerUser.id, callId: msg.callId });
          room.activeCalls.set(callerUser.id, { peerId: user.id, callId: msg.callId });
          user.status = computeUserStatus(room, user);
          callerUser.status = computeUserStatus(room, callerUser);

          sendToSocket(callerSocket, {
            type: "call:accepted",
            callId: msg.callId,
            fromUserId: user.id,
            callType: msg.callType === "voice" ? "voice" : "video",
          });
          broadcastRoom(room, { type: "user:updated", user });
          broadcastRoom(room, { type: "user:updated", user: callerUser });
          break;
        }

        case "call:decline": {
          const callerSocket = room.sockets.get(msg.toUserId);
          sendToSocket(callerSocket, {
            type: "call:declined",
            callId: msg.callId,
            fromUserId: user.id,
            reason: msg.reason || `${user.name} declined the call.`,
          });
          break;
        }

        case "call:end": {
          const peerSocket = room.sockets.get(msg.toUserId);
          const peerUser = room.users.get(msg.toUserId);
          room.activeCalls.delete(user.id);
          if (peerUser) {
            const peerCall = room.activeCalls.get(peerUser.id);
            if (peerCall && peerCall.peerId === user.id) {
              room.activeCalls.delete(peerUser.id);
            }
            peerUser.status = computeUserStatus(room, peerUser);
            broadcastRoom(room, { type: "user:updated", user: peerUser });
          }
          user.status = computeUserStatus(room, user);
          broadcastRoom(room, { type: "user:updated", user });

          sendToSocket(peerSocket, {
            type: "call:ended",
            callId: msg.callId,
            fromUserId: user.id,
          });
          break;
        }

        case "rtc:offer": {
          const targetSocket = room.sockets.get(msg.toUserId);
          sendToSocket(targetSocket, {
            type: "rtc:offer",
            fromUserId: user.id,
            context: msg.context,
            callId: msg.callId,
            callType: msg.callType,
            sdp: msg.sdp,
          });
          break;
        }

        case "rtc:answer": {
          const targetSocket = room.sockets.get(msg.toUserId);
          sendToSocket(targetSocket, {
            type: "rtc:answer",
            fromUserId: user.id,
            context: msg.context,
            callId: msg.callId,
            sdp: msg.sdp,
          });
          break;
        }

        case "rtc:ice-candidate": {
          const targetSocket = room.sockets.get(msg.toUserId);
          sendToSocket(targetSocket, {
            type: "rtc:ice-candidate",
            fromUserId: user.id,
            context: msg.context,
            callId: msg.callId,
            candidate: msg.candidate,
          });
          break;
        }

        case "alert:send": {
          const targetUser = room.users.get(msg.toUserId);
          const targetSocket = room.sockets.get(msg.toUserId);
          if (!targetUser || !targetSocket) {
            sendToSocket(ws, {
              type: "error",
              message: "That teammate is no longer connected.",
            });
            return;
          }
          const senderDesk = room.desks.find((d) => d.id === user.deskId);
          const kind =
            msg.kind === "chat" || msg.kind === "meeting" ? msg.kind : "ping";
          const safeNote =
            typeof msg.note === "string" ? msg.note.trim().slice(0, 140) : undefined;
          sendToSocket(targetSocket, {
            type: "alert:received",
            alert: {
              alertId: `alert-${crypto.randomUUID().slice(0, 8)}`,
              fromUserId: user.id,
              fromName: user.name,
              fromDesignation: senderDesk?.designation ?? "Studio Floor",
              fromColor: user.avatarColor,
              targetDeskId: msg.targetDeskId ?? targetUser.deskId ?? null,
              kind,
              note: safeNote || undefined,
              createdAt: Date.now(),
            },
          });
          break;
        }

        case "alert:respond": {
          const targetSocket = room.sockets.get(msg.toUserId);
          if (!targetSocket) return;
          sendToSocket(targetSocket, {
            type: "alert:response",
            fromUserId: user.id,
            fromName: user.name,
            alertId: msg.alertId,
            kind: msg.kind,
            action: msg.action === "accepted" ? "accepted" : "declined",
          });
          break;
        }

        case "chat:send": {
          const targetSocket = room.sockets.get(msg.toUserId);
          const targetUser = room.users.get(msg.toUserId);
          const cleanText =
            typeof msg.text === "string" ? msg.text.trim().slice(0, 500) : "";
          if (!cleanText || !targetUser || !targetSocket) return;

          const chatMsg = {
            id: `msg-${crypto.randomUUID().slice(0, 10)}`,
            fromUserId: user.id,
            fromName: user.name,
            toUserId: targetUser.id,
            text: cleanText,
            timestamp: Date.now(),
          };
          sendToSocket(ws, { type: "chat:message", message: chatMsg });
          sendToSocket(targetSocket, { type: "chat:message", message: chatMsg });
          break;
        }
      }
    });

    function handleDisconnect(room: OfficeRoom, uid: string) {
      const leavingUser = room.users.get(uid);
      room.users.delete(uid);
      room.sockets.delete(uid);

      // Free occupied desk
      if (leavingUser?.deskId) {
        const desk = room.desks.find((d) => d.id === leavingUser.deskId);
        if (desk && desk.occupantId === uid) {
          desk.occupantId = null;
          broadcastRoom(room, { type: "desk:updated", desk });
        }
      }

      // End any active direct call cleanly
      const activeCall = room.activeCalls.get(uid);
      if (activeCall) {
        room.activeCalls.delete(uid);
        const peerSocket = room.sockets.get(activeCall.peerId);
        const peerUser = room.users.get(activeCall.peerId);
        if (peerUser) {
          room.activeCalls.delete(peerUser.id);
          peerUser.status = computeUserStatus(room, peerUser);
          broadcastRoom(room, { type: "user:updated", user: peerUser });
        }
        sendToSocket(peerSocket, {
          type: "call:ended",
          callId: activeCall.callId,
          fromUserId: uid,
        });
      }

      broadcastRoom(room, { type: "user:left", userId: uid });

      // Garbage-collect empty non-default rooms
      if (room.users.size === 0 && room.roomId !== "main-flat") {
        rooms.delete(room.roomId);
      }
    }

    ws.on("close", () => {
      if (currentRoom && userId) {
        handleDisconnect(currentRoom, userId);
      }
    });
  });

  return await new Promise<StartServerResult>((resolve, reject) => {
    httpServer.once("error", reject);
    httpServer.listen(PORT, HOST, () => {
      httpServer.removeListener("error", reject);
      const addr = httpServer.address();
      const boundPort = typeof addr === "object" && addr ? addr.port : PORT;
      const displayHost = HOST === "0.0.0.0" || HOST === "::" ? "localhost" : HOST;
      const url = `http://${displayHost}:${boundPort}`;
      if (!options.quiet) {
        console.log(`[Backend] Server running on ${url}`);
      }
      resolve({
        app,
        httpServer,
        wss,
        port: boundPort,
        host: HOST,
        url,
        close: () =>
          new Promise<void>((resClose, rejClose) => {
            for (const client of wss.clients) {
              client.terminate();
            }
            wss.close(() => {
              httpServer.close((err) => {
                if (err) rejClose(err);
                else resClose();
              });
            });
          }),
      });
    });
  });
}

const isMainModule =
  typeof require !== "undefined" && typeof module !== "undefined"
    ? require.main === module
    : Boolean(process.argv[1]) &&
      import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href;

if (isMainModule) {
  startServer().catch((err) => {
    console.error("[Backend] Failed to start server:", err);
    process.exit(1);
  });
}
