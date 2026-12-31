import { pathToFileURL } from "node:url"
import { createHash } from "node:crypto"

const calendar = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai", dateStyle: "short" })
const positive = (value) => Number.isSafeInteger(value) && value > 0

// A current snapshot cannot reconstruct deleted posts, earlier transitions or an executor.
export function compare(post, ledger, number, board, now = new Date()) {
  if (ledger.board !== board || post.number !== number) return "identity-conflict"
  if (!ledger.facts || !ledger.titleHash) return "missing-receipt"
  if (!positive(post.user?.id) || post.user.id !== ledger.facts.authorId) return "author-conflict"
  if (!post.title || createHash("sha256").update(post.title).digest("hex") !== ledger.titleHash ||
      post.isApproved !== true || ledger.facts.held) return "needs-review"
  if (post.status !== "planned") return "unsupported-status"
  if (ledger.facts.publication) return "needs-review"
  if (ledger.facts.adopted) return "already-recorded"
  const response = post.response
  if (!positive(response?.user?.id) || !response.respondedAt || !post.createdAt) return "missing-evidence"
  const created = new Date(post.createdAt)
  const observed = new Date(response.respondedAt)
  if (!(created <= observed && observed <= now) || calendar.format(created) !== calendar.format(now)) return "check-date"
  return "missing-adoption"
}

export async function reconcile({ number, source, tenantId, fider, points, apply = false }) {
  if (!positive(number) || !positive(tenantId) || !/^[\w.-]{1,64}$/.test(source || "")) {
    throw new Error("请核对来源、租户和帖号。")
  }
  const board = source + ":" + tenantId
  const path = "/api/v1/posts/" + number
  const post = await fider(path)
  const ledger = await points("/ledger/" + number)
  const status = compare(post, ledger, number, board)
  if (!apply || status !== "missing-adoption") return { number, status, written: 0 }

  // Re-read before writing. A change to the staff response or its author invalidates the plan.
  const current = await fider(path)
  if (compare(current, ledger, number, board) !== status ||
      current.response.user.id !== post.response.user.id || current.response.respondedAt !== post.response.respondedAt) {
    return { number, status: "changed", written: 0 }
  }
  const receipt = await points("/webhooks/fider", {
    event: "change_status", status: "planned", authorId: post.user.id, actorId: post.response.user.id,
    postNumber: number, tenantId, reconciledBoard: board, respondedAt: post.response.respondedAt,
  })
  return { number, status: "recovered", written: receipt.written, receiptId: receipt.receiptId }
}

function client(base, token) {
  const url = URL.parse(base)
  if (!url || !token || url.username || url.password || (url.protocol !== "https:" &&
      !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)))) {
    throw new Error("请核对站点地址和本地凭据。")
  }
  return async (route, data) => {
    const response = await fetch(new URL(route, url.origin), {
      method: data ? "POST" : "GET", signal: AbortSignal.timeout(8000), redirect: "error",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(data),
    })
    if (!response.ok) throw new Error("请求失败 HTTP " + response.status)
    return response.json()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = process.env
  const args = process.argv.slice(2)
  const apply = args[0] === "--apply"
  if (apply) args.shift()
  if (!args.length || args.some((n) => !/^[1-9]\d*$/.test(n) || !positive(Number(n)))) {
    throw new Error("用法：node reconcile.mjs [--apply] 帖号 [帖号...]")
  }
  const fider = client(env.FIDER_BASE_URL, env.FIDER_API_KEY)
  const endpoint = env.POINTS_BASE_URL ?? "http://127.0.0.1:3010"
  const read = client(endpoint, env.POINTS_REVIEW_TOKEN)
  const write = apply && client(endpoint, env.POINTS_WEBHOOK_TOKEN)
  const points = (route, data) => data ? write(route, data) : read(route)
  for (const number of new Set(args.map(Number))) {
    try {
      const result = await reconcile({ number, source: env.FIDER_SOURCE, tenantId: Number(env.FIDER_TENANT_ID), fider, points, apply })
      console.log(JSON.stringify(result))
      if (result.status !== "already-recorded" && result.status !== "recovered") process.exitCode ||= 2
    } catch (error) {
      // No response bodies, headers or URLs in reports.
      console.error(JSON.stringify({ number, status: "check-source", http: error.message.match(/HTTP (\d+)/)?.[1] }))
      process.exitCode = 1
    }
  }
}
