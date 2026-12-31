import assert from "node:assert/strict"
import { reconcile } from "./reconcile.mjs"

export async function runLedger({ admin, member, executor, until, auth, ids: hooks, webhook }) {
  const reviewer = "Bearer " + process.env.POINTS_REVIEW_TOKEN
  async function send(path, credential, data, expected = 200) {
    const response = await fetch("http://ledger:3010" + path, {
      method: data ? "POST" : "GET",
      headers: { Authorization: credential, "Content-Type": "application/json" },
      body: JSON.stringify(data), signal: AbortSignal.timeout(8000),
    })
    assert.equal(response.status, expected, path + " returned " + response.status)
    return response.json()
  }
  const hook = "/webhooks/fider"
  const viewer = "Bearer " + process.env.POINTS_VIEW_TOKEN
  const live = "/api/leaderboard?mode=live"
  await send(live, auth, undefined, 401)
  await send(live, reviewer, undefined, 401)
  await send(live, "", undefined, 401)
  await send("/review", viewer, {}, 401)
  await send(hook, viewer, {}, 401)
  await send("/ledger/1", viewer, undefined, 401)
  await send(live + "&season=invalid", viewer, undefined, 400)
  assert.deepEqual((await send(live, viewer)).members, [])
  assert((await send("/api/leaderboard?mode=demo", "")).members.length > 0)
  console.log("PASS  Viewer cannot write. Only the read-only credential opens the live board. Demo is separate.")
  await send(hook, "Bearer invalid", {}, 401)
  await send("/review", auth, {}, 401)
  await send("/ledger/1", auth, undefined, 401)
  const post = await member("/api/v1/posts", {
    title: "积分联调：整理一个脚本", description: "虚构素材", attachments: [], tags: [],
  })
  const path = "/api/v1/posts/" + post.number
  const ledger = () => send("/ledger/" + post.number, reviewer)
  const waitFor = (count, rows) => until("receipts " + count, async () => {
    const data = await ledger()
    return data.receipts === count && data.entries.length === rows && data.entries
  })
  const change = (status, text) => admin(path + "/status", { status, text, originalNumber: 0 }, "PUT")
  await waitFor(1, 0)
  console.log("PASS  New post received with no award. Webhook cannot call review or read the ledger.")
  await change("planned", "已征用")
  const first = await waitFor(2, 2)
  const info = await admin(path)
  const ids = { tenantId: 1, postNumber: post.number, authorId: info.user.id, actorId: info.response.user.id }
  assert.deepEqual(first.map((e) => [e.userId, e.points]), [[ids.authorId, 10], [ids.authorId, 50]])
  const replay = { ...ids, event: "change_status", previous: "open", status: "planned" }
  const beforeReplay = await send(live, viewer)
  assert.equal((await send(hook, auth, replay)).written, 0)
  assert.deepEqual(await send(live, viewer), beforeReplay)
  await send(hook, auth, { ...replay, tenantId: 2 }, 400)
  await send(hook, auth, { ...replay, authorId: 9999 }, 409)
  const claim = await executor(path + "/comments", { content: "认领", attachments: [] })
  await waitFor(4, 2)
  const comments = await admin(path + "/comments")
  const executorId = comments.find((c) => c.id === claim.id).user.id
  assert.equal(new Set([executorId, ids.authorId, ids.actorId]).size, 3)
  await change("started", "确认认领 #" + claim.id)
  await waitFor(5, 2)
  await change("completed", "待核验发布链接")
  await waitFor(6, 2)
  console.log("PASS  +10 submission, +50 adoption. Replay and completion without evidence add nothing.")
  // Simulate explicit staff verification. The comment alone never releases points.
  const evidence = { ...ids, event: "publication", executorId, publishUrl: "https://example.com/film" }
  await send(hook, auth, evidence, 400)
  assert.equal((await send("/review", reviewer, evidence)).written, 2)
  const beforeRetry = await send(live, viewer)
  assert.equal((await send("/review", reviewer, evidence)).written, 0)
  const published = await waitFor(8, 4)
  const sum = (rows, uid) => rows.filter((e) => e.userId === uid).reduce((total, e) => total + e.points, 0)
  assert.equal(sum(published, ids.authorId), 180)
  assert.equal(sum(published, executorId), 80)
  assert.equal(sum(published, ids.actorId), 0)
  const board = await send(live, viewer)
  assert.deepEqual(board, beforeRetry)
  assert.deepEqual(board.members.map((m) => [m.rank, m.userId, m.total]), [[1, ids.authorId, 180], [2, executorId, 80]])
  for (const m of board.members) {
    assert.equal(m.total, m.entries.reduce((n, e) => n + e.points, 0))
    assert.equal(m.total, m.submit + m.adopted + m.published)
  }
  assert(!JSON.stringify(board).includes("example.com"))
  console.log("PASS  Reviewed publication: author 180, executor 80, reviewer 0.")
  await admin(path, { text: "结束隔离测试" }, "DELETE")
  const reversed = await waitFor(9, 8)
  assert.equal(sum(reversed, ids.authorId), 0)
  assert.equal(sum(reversed, executorId), 0)
  assert.equal((await send(hook, auth, replay)).written, 0)
  await waitFor(10, 8)
  const afterDeletion = await send(live, viewer)
  assert.deepEqual(afterDeletion.members.map((m) => [m.rank, m.total]), [[1, 0], [1, 0]])
  const corrections = afterDeletion.members.flatMap((m) => m.entries).filter((e) => e.reverses)
  assert.deepEqual(corrections.map((e) => e.reason), Array(4).fill("deleted"))
  console.log("PASS  Board and details reconcile before and after reversal; tied ranks are retained.")
  console.log("PASS  Delete creates four reversing entries. Delayed adoption ignored. Both balances 0.")

  const hookPath = "/_api/admin/webhook/" + hooks.change_status
  await admin(hookPath, { ...webhook("change_status"), status: "disabled" }, "PUT")
  const { number } = await member("/api/v1/posts", {
    title: "隔离样例：漏收一次征用", description: "虚构素材", attachments: [], tags: [],
  })
  const points = (route, data) => send(route, data ? auth : reviewer, data)
  const read = () => points("/ledger/" + number)
  await until("original receipt", async () => (await read()).receipts === 1)
  await admin("/api/v1/posts/" + number + "/status", { status: "planned", text: "确认征用", originalNumber: 0 }, "PUT")
  const args = { number, source: "lab", tenantId: 1, fider: admin, points }
  assert.equal((await reconcile(args)).status, "missing-adoption")
  const conflict = async (route) => ({ ...await admin(route), user: { id: 99999 } })
  assert.equal((await reconcile({ ...args, fider: conflict, apply: true })).status, "author-conflict")
  assert.equal((await read()).receipts, 1)
  assert.equal((await reconcile({ ...args, apply: true })).written, 2)
  assert.equal((await reconcile({ ...args, apply: true })).status, "already-recorded")
  assert.equal((await read()).receipts, 2)
  await admin(hookPath, webhook("change_status"), "PUT")
  const detail = await admin("/api/v1/posts/" + number)
  const late = { ...replay, postNumber: number, authorId: detail.user.id, actorId: detail.response.user.id }
  assert.equal((await send(hook, auth, late)).written, 0)
  assert.deepEqual((await read()).entries.map((e) => e.points), [10, 50])
  console.log("PASS  Disabled callback detected via REST. Dry run and conflict wrote nothing. Repair, retry and late delivery total 60.")
}
