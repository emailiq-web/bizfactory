const { spawn } = require("child_process");
const path = require("path");

const tsx = path.join(__dirname, "node_modules", ".bin", "tsx.cmd");
const child = spawn("cmd.exe", ["/c", tsx, "src/index.ts"], {
  cwd: __dirname,
  stdio: "inherit",
});

process.on("SIGINT", () => { child.kill(); process.exit(); });
process.on("SIGTERM", () => { child.kill(); process.exit(); });
process.on("exit", () => child.kill());
child.on("exit", (code) => process.exit(code));
