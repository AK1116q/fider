import { randomUUID } from "node:crypto"
import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import { resolve } from "node:path"

const [env, pair] = process.argv.slice(2)
if (!env || !/^pair-\d{8}T\d{6}Z-[\w-]{6}$/.test(pair ?? "")) {
  throw new Error("Usage: node scripts/idea-local/drill.mjs <path-to-.env> <pair-directory-name>")
}
const project = "idea-restore-" + randomUUID().slice(0, 10)
const compose = (...args) => {
  const command = ["compose", "--env-file", resolve(env), "-p", project, "-f", fileURLToPath(new URL("drill.yaml", import.meta.url))]
  const result = spawnSync("docker", [...command, ...args], { stdio: "inherit", timeout: 180000 })
  if (result.error || result.status !== 0) throw new Error(`Restore drill failed at ${args[0]}`)
}
const restore = () => compose("run", "--rm", "--no-deps", "backup", "restore-empty", pair)
try {
  compose("up", "-d", "--wait", "db", "pointsdb")
  restore()
  // Only print aggregate counts, never account information or secret webhook headers.
  compose("exec", "-T", "db", "psql", "-X", "-v", "ON_ERROR_STOP=1", "-U", "lab", "-d", "lab", "-c",
    "select (select count(*) from users) as members, (select count(*) from posts) as posts, (select count(*) from comments) as comments, (select count(*) from blobs) as blobs, (select count(*) from webhooks) as hooks")
  compose("exec", "-T", "pointsdb", "psql", "-X", "-v", "ON_ERROR_STOP=1", "-U", "points", "-d", "idea_points", "-c",
    "select count(*) as entries, coalesce(sum(points),0) as total from hub.point_events where board='lab:1'")
  console.log("PASS restored both archives in an isolated project")
} finally {
  compose("down", "--timeout", "4")
}
