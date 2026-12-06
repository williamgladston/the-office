#!/usr/bin/env node
"use strict";

const path = require("path");
const { spawn } = require("child_process");
const pkg = require("../package.json");
const { startServer } = require("../dist/server.cjs");

function printHelp() {
  console.log(`
${pkg.name} v${pkg.version}
${pkg.description}

Usage:
  virtual-office [options]

Options:
  -p, --port <number>   Port to listen on (default: PORT env or 3000)
  -H, --host <address>  Host address to bind (default: HOST env or 0.0.0.0)
  -e, --env <path>      Path to a .env file (default: ./.env if present)
  -o, --open            Open the Virtual Office in your default browser
  -v, --version         Print version
  -h, --help            Show this help message
`);
}

function openBrowser(url) {
  const platform = process.platform;
  let cmd;
  let args;
  if (platform === "darwin") {
    cmd = "open";
    args = [url];
  } else if (platform === "win32") {
    cmd = "cmd";
    args = ["/c", "start", "", url];
  } else {
    cmd = "xdg-open";
    args = [url];
  }
  try {
    const child = spawn(cmd, args, { stdio: "ignore", detached: true });
    child.unref();
  } catch {
    // Ignore browser launch errors in headless environments
  }
}

function parseArgs(argv) {
  const opts = { open: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      printHelp();
      process.exit(0);
    }
    if (arg === "-v" || arg === "--version") {
      console.log(pkg.version);
      process.exit(0);
    }
    if (arg === "-o" || arg === "--open") {
      opts.open = true;
      continue;
    }
    if (arg === "-p" || arg === "--port") {
      const next = argv[++i];
      const parsed = Number(next);
      if (!next || !Number.isInteger(parsed) || parsed < 0 || parsed > 65535) {
        console.error(`Invalid port: ${next || "(missing)"}`);
        process.exit(1);
      }
      opts.port = parsed;
      continue;
    }
    if (arg.startsWith("--port=")) {
      const val = arg.slice("--port=".length);
      const parsed = Number(val);
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 65535) {
        console.error(`Invalid port: ${val}`);
        process.exit(1);
      }
      opts.port = parsed;
      continue;
    }
    if (arg === "-H" || arg === "--host") {
      const next = argv[++i];
      if (!next) {
        console.error("Missing value for --host");
        process.exit(1);
      }
      opts.host = next;
      continue;
    }
    if (arg.startsWith("--host=")) {
      opts.host = arg.slice("--host=".length);
      continue;
    }
    if (arg === "-e" || arg === "--env") {
      const next = argv[++i];
      if (!next) {
        console.error("Missing value for --env");
        process.exit(1);
      }
      opts.envFile = path.resolve(process.cwd(), next);
      continue;
    }
    if (arg.startsWith("--env=")) {
      opts.envFile = path.resolve(process.cwd(), arg.slice("--env=".length));
      continue;
    }
    console.error(`Unknown option: ${arg}`);
    printHelp();
    process.exit(1);
  }
  return opts;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const server = await startServer({
    port: args.port,
    host: args.host,
    envFile: args.envFile,
  });

  if (args.open) {
    openBrowser(server.url);
  }

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    await server.close().catch(() => {});
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("[virtual-office] Failed to start:", err);
  process.exit(1);
});
