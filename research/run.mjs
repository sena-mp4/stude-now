import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const rawArgs = process.argv.slice(2);

function resolvePythonRunner() {
  const explicit = process.env.SCRAPLING_PYTHON?.trim();
  if (explicit && fs.existsSync(explicit)) {
    return { cmd: explicit, prefixArgs: [] };
  }

  const uvToolCandidates =
    process.platform === "win32"
      ? [path.join(process.env.APPDATA || "", "uv", "tools", "scrapling", "Scripts", "python.exe")]
      : [path.join(os.homedir(), ".local", "share", "uv", "tools", "scrapling", "bin", "python")];

  for (const candidate of uvToolCandidates) {
    if (candidate && fs.existsSync(candidate)) {
      return { cmd: candidate, prefixArgs: [] };
    }
  }

  return { cmd: "uv", prefixArgs: ["run", "--project", "research", "python"] };
}

const runner = resolvePythonRunner();
const isTest = rawArgs.length === 1 && rawArgs[0] === "--test";
const scriptArgs = isTest
  ? ["-m", "unittest", "discover", "-s", "research", "-p", "test_*.py", "-v"]
  : [path.join("research", "run_research.py"), ...rawArgs];

const result = spawnSync(runner.cmd, [...runner.prefixArgs, ...scriptArgs], {
  cwd: repoRoot,
  stdio: "inherit",
  env: { ...process.env, PYTHONUTF8: "1" },
});

if (result.error) {
  console.error(`[research/run.mjs] Failed to launch ${runner.cmd}: ${result.error.message}`);
  process.exit(1);
}

process.exit(result.status ?? 1);
