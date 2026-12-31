import { writeFileSync } from "node:fs"
import { randomBytes } from "node:crypto"

const keys = ["POINTS_DB_PASSWORD", "POINTS_WEBHOOK_TOKEN", "POINTS_REVIEW_TOKEN"]
const lines = keys.map((k) => k + "=" + randomBytes(32).toString("hex"))
lines.push("FIDER_SOURCE=local", "FIDER_TENANT_ID=1", "")
writeFileSync(new URL(".env", import.meta.url), lines.join("\n"), { flag: "wx", mode: 0o600 })
console.log("Created a local .env. Keep it private and retain it with the database.")
