// Only run inside the disposable Compose lab. No access to the developer's board.
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { once } from "node:events"
import { setTimeout as delay } from "node:timers/promises"

const app = "http://app:3000"
const mail = "http://mail:8025/api/v1"
const siteMode = process.argv.includes("--site")
const ledgerMode = process.argv.includes("--ledger") || siteMode
const endpoint = ledgerMode ? "http://ledger:3010/webhooks/fider" : "http://probe:8080/events"
const token = process.env.LAB_WEBHOOK_TOKEN
assert(token && token.length === 64)
const auth = "Bearer " + token
const accepted = []
const workflowMode = process.argv.includes("--workflow")
let failNextComment = false
const layouts = {
  new_post: '"title":{{quote .post_title}}',
  new_comment: '"commentId":{{.comment_id}},"comment":{{quote .comment}}',
  change_status: '"previous":{{quote .post_old_status}},"status":{{quote .post_status}}',
  delete_post: '"status":{{quote .post_status}}',
}
if (workflowMode) {
  layouts.change_status += ',"responseText":{{quote .post_response_text}}' +
    '{{if .post_response_original_number}},"originalNumber":{{.post_response_original_number}}{{end}}'
}
function webhook(type) {
  const author = type === "new_post" ? ".author_id" : ".post_author_id"
  const content = [
    '"event":' + JSON.stringify(type), '"tenantId":{{.tenant_id}}', '"postNumber":{{.post_number}}',
    '"authorId":{{' + author + '}}', '"actorId":{{.author_id}}', layouts[type],
  ].join(",")
  return {
    name: "Lab " + type, type, status: "enabled", url: endpoint, http_method: "POST",
    http_headers: { Authorization: auth, "Content-Type": "application/json" },
    content: "{" + content + "}",
  }
}

const server = createServer(async (req, res) => {
  const respond = (status) => res.writeHead(status).end()
  if (req.method !== "POST" || req.url !== "/events") return respond(404)
  if (req.headers.authorization !== auth) return respond(401)
  if (req.headers["content-type"]?.split(";")[0] !== "application/json") return respond(415)
  try {
    const chunks = []
    let size = 0
    for await (const chunk of req) {
      size += chunk.length
      if (size > 65536) return respond(413)
      chunks.push(chunk)
    }
    const event = JSON.parse(Buffer.concat(chunks).toString())
    if (!Object.hasOwn(layouts, event.event) ||
        ![event.tenantId, event.postNumber, event.authorId, event.actorId].every((v) => Number.isSafeInteger(v) && v > 0)) {
      return respond(422)
    }
    if (failNextComment && event.event === "new_comment") {
      failNextComment = false
      return respond(503)
    }
    accepted.push(event)
    respond(204)
  } catch {
    respond(400)
  }
})

async function until(label, read) {
  const deadline = Date.now() + 20000
  do {
    const data = await read()
    if (data) return data
    await delay(200)
  } while (Date.now() < deadline)
  throw new Error("Timeout: " + label)
}

function session() {
  const cookies = new Map()
  return async (path, body, method = body === undefined ? "GET" : "POST") => {
    const response = await fetch(app + path, {
      method, redirect: "manual", signal: AbortSignal.timeout(8000),
      headers: {
        "Content-Type": "application/json", Accept: "application/json",
        Cookie: Array.from(cookies.values()).join("; "),
      },
      body: JSON.stringify(body),
    })
    for (const header of response.headers.getSetCookie()) {
      cookies.set(header.split("=")[0], header.split(";")[0])
    }
    if (path.startsWith("/signup/verify?") && [302, 303, 307].includes(response.status)) return
    if (!response.ok) throw new Error(method + " " + path.split("?")[0] + " HTTP " + response.status)
    if (response.headers.get("content-type")?.includes("application/json")) return response.json()
    return response.text()
  }
}

async function verification(email, kind) {
  const read = async (path) => (await fetch(mail + path, { signal: AbortSignal.timeout(5000) })).json()
  const msg = await until(kind + " email", async () =>
    (await read("/messages")).messages.find((m) => m.To[0].Address === email))
  const body = (await read("/message/" + msg.ID)).HTML
  const key = body.split(app + "/" + kind + "/verify?k=")[1]?.match(/^[\w-]+/)?.[0]
  assert(key, "Expected local verification link")
  return key
}

const admin = session()
const member = session()
async function invite(client, guest, name) {
  await admin("/api/v1/invitations/send", { subject: "Lab", message: "Join %invite%", recipients: [guest] })
  const key = await verification(guest, "invite")
  await client("/invite/verify?k=" + key)
  await client("/_api/signin/complete", { kind: 4, key, name })
}
async function setup() {
  const email = "review@example.com"
  const guest = "author@example.com"
  await admin("/_api/tenants", { name: "Reviewer", tenantName: "Webhook Lab", email })
  await admin("/signup/verify?k=" + await verification(email, "signup"))
  await admin("/_api/admin/settings/privacy", {
    isPrivate: true, isSignUpDisabled: true, isFeedEnabled: false, isModerationEnabled: false,
  })
  await invite(member, guest, "Author")
  const ids = {}
  for (const type of Object.keys(layouts)) {
    const { id } = await admin("/_api/admin/webhook", webhook(type))
    assert(Number.isInteger(id) && id > 0)
    ids[type] = id
  }
  console.error("PASS  Isolated private board, two test identities and four active hooks")
  return ids
}

async function negativeTests() {
  for (const [credential, type, body, status] of [
    ["", "application/json", "{}", 401],
    ["Bearer wrong", "application/json", "{}", 401],
    [auth, "text/plain", "{}", 415],
    [auth, "application/json", "{", 400],
    [auth, "application/json", "{}", 422],
  ]) {
    const headers = { "Content-Type": type }
    if (credential) headers.Authorization = credential
    const response = await fetch(endpoint, { method: "POST", headers, body })
    assert.equal(response.status, status)
  }
  assert.equal(accepted.length, 0)
  console.error("PASS  Missing and invalid bearer, wrong media type, malformed JSON and empty event rejected")
}

async function checkFailure(path, hookId) {
  // Read only the state of this test hook from the admin page. Never log the rendered headers.
  async function hookStatus() {
    const page = await admin("/admin/webhooks")
    assert(Array.isArray(page.props?.webhooks), "Missing hook list on lab admin page")
    return page.props.webhooks.find((w) => w.id === hookId)?.status
  }
  const comment = (content) => admin(path + "/comments", { content, attachments: [] })
  failNextComment = true
  const failed = await comment("故障演练：本次投递返回 503")
  await until("failed status", async () => (await hookStatus()) === "failed")
  const missed = await comment("故障演练：停用期间的评论")
  const comments = await admin(path + "/comments")
  const received = new Set(accepted.filter((e) => e.event === "new_comment").map((e) => e.commentId))
  const gap = comments.filter((c) => !received.has(c.id)).map((c) => c.id).sort()
  assert.deepEqual(gap, [failed.id, missed.id].sort())
  // Reconcile only the IDs for this one post in memory, without awarding any points.
  const reconcile = () => {
    const before = received.size
    for (const comment of comments) received.add(comment.id)
    return received.size - before
  }
  assert.equal(reconcile(), 2)
  assert.equal(reconcile(), 0)
  await admin("/_api/admin/webhook/" + hookId, webhook("new_comment"), "PUT")
  assert.equal(await hookStatus(), "enabled")
  const restored = await comment("恢复后的新评论")
  await until("recovered callback", () => accepted.find((e) => e.commentId === restored.id))
  assert(!accepted.some((e) => gap.includes(e.commentId)))
  console.error("PASS  HTTP 503 -> failed; REST located two missing comments; enabled -> fresh callback received")
}

async function run() {
  if (!ledgerMode) await negativeTests()
  const ids = await setup()
  if (siteMode) {
    const { runSite } = await import("./site.mjs")
    return runSite({ admin, member, until, invite, session, mail })
  }
  if (workflowMode || ledgerMode) {
    const executor = session()
    await invite(executor, "executor@example.com", "Executor")
    if (ledgerMode) {
      const { runLedger } = await import("./ledger.mjs")
        return runLedger({ admin, member, executor, until, auth, ids, webhook })
    }
    const { runWorkflow } = await import("./workflow.mjs")
    return runWorkflow({ admin, member, executor, accepted, until })
  }
  const event = (type) => until(type, () => accepted.find((e) => e.event === type))
  const title = '用 AI 整理 "会议纪要"'
  const post = await member("/api/v1/posts", { title, description: "虚构的隔离测试数据", attachments: [], tags: [] })
  const path = "/api/v1/posts/" + post.number
  const created = await event("new_post")
  assert.equal(created.title, title)
  const initial = await admin(path)
  assert.equal(initial.status, "open")
  assert.equal(created.actorId, initial.user.id)
  const content = '建议补充 "待办清单" 示例。\n请用虚构数据。'
  const comment = await admin(path + "/comments", { content, attachments: [] })
  const added = await event("new_comment")
  assert.equal(added.commentId, comment.id)
  assert.equal(added.comment, content)
  await admin(path + "/status", { status: "planned", text: "已征用", originalNumber: 0 }, "PUT")
  const changed = await event("change_status")
  const planned = await admin(path)
  assert.equal(changed.previous, initial.status)
  assert.equal(changed.status, "planned")
  assert.equal(changed.status, planned.status)
  assert.notEqual(changed.actorId, created.authorId)
  console.error("PASS  Real post, comment, open -> planned and REST identity cross-check")
  await checkFailure(path, ids.new_comment)
  assert.equal((await admin(path)).title, title)
  await admin(path, { text: "隔离样例已验收" }, "DELETE")
  const deleted = await event("delete_post")
  assert.equal(deleted.status, "deleted")
  const samples = [created, added, changed, deleted]
  for (const item of samples) {
    assert.equal(item.tenantId, created.tenantId)
    assert.equal(item.postNumber, post.number)
    assert.equal(item.authorId, initial.user.id)
    if (item !== created) assert.equal(item.actorId, planned.response.user.id)
  }
  assert.equal(accepted.length, 5)
  console.error("PASS  Delete received, all four real event types correlated to the same test post")
  console.log(JSON.stringify(samples, null, 2))
}

server.listen(8080, "0.0.0.0")
await once(server, "listening")
try {
  await run()
} finally {
  server.close()
}
