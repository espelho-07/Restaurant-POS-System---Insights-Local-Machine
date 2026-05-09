import { spawn } from "node:child_process";

const openUrl = process.env.APP_URL || "http://127.0.0.1:7070";

const server = spawn("node", ["local-server/server.mjs"], {
  stdio: "inherit",
  shell: true,
});

setTimeout(() => {
  spawn("cmd", ["/c", "start", "", openUrl], {
    detached: true,
    stdio: "ignore",
  }).unref();
}, 2000);

server.on("exit", (code) => {
  process.exit(code ?? 0);
});
