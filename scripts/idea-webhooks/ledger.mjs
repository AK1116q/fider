import assert from "node:assert/strict"

export async function runLedger({ admin, member, executor, until, auth }) {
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
  assert.equal((await send(hook, auth, replay)).written, 0)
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
  assert.equal((await send("/review", reviewer, evidence)).written, 0)
  const published = await waitFor(8, 4)
  const sum = (rows, uid) => rows.filter((e) => e.userId === uid).reduce((total, e) => total + e.points, 0)
  assert.equal(sum(published, ids.authorId), 180)
  assert.equal(sum(published, executorId), 80)
  assert.equal(sum(published, ids.actorId), 0)
  console.log("PASS  Reviewed publication: author 180, executor 80, reviewer 0.")
  await admin(path, { text: "结束隔离测试" }, "DELETE")
  const reversed = await waitFor(9, 8)
  assert.equal(sum(reversed, ids.authorId), 0)
  assert.equal(sum(reversed, executorId), 0)
  assert.equal((await send(hook, auth, replay)).written, 0)
  await waitFor(10, 8)
  console.log("PASS  Delete creates four reversing entries. Delayed adoption ignored. Both balances 0.")
}
