import { randomBytes } from "node:crypto"
import { spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const cwd = fileURLToPath(new URL(".", import.meta.url))
const args = process.argv.slice(2)
const site = args[0] === "--site"
if (site) {
  for (const artifact of ["tmp/idea-preview/fider", "ssr.js", "dist/assets.json"]) {
    if (!existsSync(join(cwd, "../..", artifact))) throw new Error("Missing " + artifact + ". See docs/idea-hub-site.md")
  }
}
const ledger = args[0] === "--ledger" || site
if (args.length > 1 || (args.length === 1 && !ledger && args[0] !== "--workflow")) {
  throw new Error("Usage: node scripts/idea-webhooks/run.mjs [--workflow | --ledger | --site]")
}
const secret = () => randomBytes(32).toString("hex")
const name = "idea-hook-lab-" + secret().slice(0, 10)
const dir = mkdtempSync(join(tmpdir(), name + "-"))
const envFile = join(dir, ".env")
const variables = ["LAB_DB_PASSWORD", "LAB_JWT_SECRET", "LAB_WEBHOOK_TOKEN"]
if (ledger) variables.push("POINTS_DB_PASSWORD", "POINTS_REVIEW_TOKEN", "POINTS_VIEW_TOKEN")
const env = { ...process.env }
for (const k of variables) delete env[k]
const credentials = Object.fromEntries(variables.map((name) => [name, secret()]))
if (ledger) {
  delete env.POINTS_WEBHOOK_TOKEN
  credentials.POINTS_WEBHOOK_TOKEN = credentials.LAB_WEBHOOK_TOKEN
}
const values = Object.entries(credentials).map(([name, value]) => name + "=" + value)
writeFileSync(envFile, values.join("\n") + "\n", { mode: 0o600 })

function compose(...args) {
  const files = ledger ? ["-f", "compose.yaml", "-f", "ledger.yaml"] : ["-f", "compose.yaml"]
  if (site) files.push("-f", "site.yaml")
  const result = spawnSync("docker", ["compose", "--env-file", envFile, "-p", name, ...files, ...args], {
    cwd, env, stdio: "inherit", timeout: 180000,
  })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error("Compose " + args[0] + " failed")
}

console.error("Isolated lab:", name)
try {
  compose("up", "-d", "--wait", "--wait-timeout", "90")
  if (ledger) compose("exec", "-T", "ledger", "node", "--test", "test/database.test.ts")
  compose("exec", "-T", "probe", "node", "/lab/probe.mjs", ...args)
} finally {
  try {
    compose("down", "--volumes", "--timeout", "3")
  } finally {
    unlinkSync(envFile)
    rmdirSync(dir)
  }
}
