import { appendFileSync, readFileSync, writeFileSync } from "node:fs"
import { randomBytes } from "node:crypto"

const env = new URL(".env", import.meta.url)
if (process.argv[2] === "--add-view") {
  const contents = readFileSync(env, "utf8")
  if (!/^\s*POINTS_VIEW_TOKEN\s*=/m.test(contents)) {
    appendFileSync(env, "\nPOINTS_VIEW_TOKEN=" + randomBytes(32).toString("hex") + "\n")
    console.log("Added a read-only viewer credential. Other settings are unchanged.")
  }
  process.exit(0)
}
const keys = ["POINTS_DB_PASSWORD", "POINTS_WEBHOOK_TOKEN", "POINTS_REVIEW_TOKEN", "POINTS_VIEW_TOKEN"]
const lines = keys.map((k) => k + "=" + randomBytes(32).toString("hex"))
lines.push("FIDER_SOURCE=local", "FIDER_TENANT_ID=1", "")
writeFileSync(env, lines.join("\n"), { flag: "wx", mode: 0o600 })
console.log("Created a local .env. Keep it private and retain it with the database.")
