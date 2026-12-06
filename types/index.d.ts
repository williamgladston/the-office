import type express from "express";
import type http from "http";
import type { WebSocketServer } from "ws";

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

export function startServer(
  options?: StartServerOptions
): Promise<StartServerResult>;
