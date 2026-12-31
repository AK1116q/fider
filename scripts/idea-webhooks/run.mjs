import { randomBytes } from "node:crypto"
import { spawnSync } from "node:child_process"
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const cwd = fileURLToPath(new URL(".", import.meta.url))
const args = process.argv.slice(2)
if (args.length > 1 || (args.length === 1 && args[0] !== "--workflow")) {
  throw new Error("Usage: node scripts/idea-webhooks/run.mjs [--workflow]")
}
const secret = () => randomBytes(32).toString("hex")
const name = "idea-hook-lab-" + secret().slice(0, 10)
const dir = mkdtempSync(join(tmpdir(), name + "-"))
const envFile = join(dir, ".env")
const variables = ["LAB_DB_PASSWORD", "LAB_JWT_SECRET", "LAB_WEBHOOK_TOKEN"]
const env = { ...process.env }
for (const k of variables) delete env[k]
writeFileSync(envFile, variables.map((v) => v + "=" + secret()).join("\n") + "\n", { mode: 0o600 })

function compose(...args) {
  const result = spawnSync("docker", ["compose", "--env-file", envFile, "-p", name, "-f", "compose.yaml", ...args], {
    cwd, env, stdio: "inherit", timeout: 180000,
  })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error("Compose " + args[0] + " failed")
}

console.error("Isolated lab:", name)
try {
  compose("up", "-d", "--wait", "--wait-timeout", "90")
  compose("exec", "-T", "probe", "node", "/lab/probe.mjs", ...args)
} finally {
  try {
    compose("down", "--volumes", "--timeout", "3")
  } finally {
    unlinkSync(envFile)
    rmdirSync(dir)
  }
}
