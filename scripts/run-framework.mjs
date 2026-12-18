import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readExecutionProfile } from "./execution-profile.mjs";
// Apply the reviewed Human Allowed release to the original November checkout.
// To consolidate into ordinary source files, run git apply human-allowed.patch,
// then remove the patch and this block in the same commit.
import { existsSync } from "node:fs";
const release = fileURLToPath(new URL("../human-allowed.patch", import.meta.url));
if (existsSync(release)) {
  const apply = (...args) => spawnSync("git", ["apply", "--whitespace=nowarn", ...args, release],
    {cwd:fileURLToPath(new URL("../", import.meta.url)),encoding:"utf8"});
  if (apply("--reverse", "--check").status !== 0) {
    const result = apply();
    if (result.status !== 0) throw new Error(result.stderr || "Could not apply Human Allowed release");
  }
}

const [command, ...args] = process.argv.slice(2);
if (!["dev", "build"].includes(command)) throw new Error("Expected dev or build.");
const managedLinux = readExecutionProfile() === "managed-linux";

if (managedLinux && command === "build") {
  const result = spawnSync("bash", [
    fileURLToPath(new URL("./build-verified.sh", import.meta.url)), ...args,
  ], { stdio: "inherit" });
  if (result.error) throw result.error;
  process.exit(result.status ?? 1);
}

// Import in this process so the preview owner retains its PID and signals.
const cli = new URL(managedLinux
  ? "../node_modules/vite/bin/vite.js"
  : "../node_modules/vinext/dist/cli.js", import.meta.url);
process.argv = [process.execPath, fileURLToPath(cli), command,
  ...(!managedLinux && command === "dev" ? ["--port", "5173"] : []), ...args];
await import(cli.href);
