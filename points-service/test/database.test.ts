import test from "node:test"
import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import { store, pool, migrate } from "../src/db.ts"
import { readSeason } from "../src/board.ts"

const user = { tenantId: 1, postNumber: 1, authorId: 2, actorId: 1 }
const valid = { ...user, event: "valid" }
const planned = { ...user, event: "change_status", status: "planned" }
const deleted = { ...user, event: "delete_post" }
const jan = new Date("2027-01-31T15:59:58Z")
const feb = new Date("2027-01-31T16:00:02Z")
const board = () => "test-" + randomUUID()

test.before(async () => {
  assert.equal(process.env.DISPOSABLE_LAB, "true", "Run via npm run test:integration")
  await migrate()
})
test.after(async () => { await pool.end() })

test("recovery races recheck adoption, day and hold under the board lock", async () => {
  const source = board()
  await store(source, "webhook", { ...user, event: "new_post", actorId: 2, title: "测试" }, jan)
  const recovery = { ...planned, reconciledBoard: source, respondedAt: jan.toISOString() }
  await assert.rejects(store(source, "webhook", recovery, feb), /recheck/)
  const attempts = await Promise.allSettled([store(source, "webhook", recovery, jan), store(source, "webhook", recovery, jan)])
  assert.equal(attempts.filter((a) => a.status === "fulfilled").length, 1)
  assert.equal((await readSeason(source, "2027-01"))[0].total, 60)
  await store(source, "webhook", { ...planned, postNumber: 2, status: "declined" }, jan)
  await assert.rejects(store(source, "webhook", { ...recovery, postNumber: 2 }, jan), /recheck/)
})

test("parallel review and planned callbacks give one submission and one adoption", async () => {
  const source = board()
  await Promise.all(Array.from({ length: 20 }, (_, i) =>
    i % 2 ? store(source, "review", valid, jan) : store(source, "webhook", planned, jan)))
  const r = await pool.query("SELECT points FROM hub.point_events WHERE board=$1 ORDER BY points", [source])
  assert.deepEqual(r.rows.map((x) => x.points), [10, 50])
  await assert.rejects(store(source, "webhook", { ...planned, authorId: 9 }, jan), /conflict/)
  const receipts = await pool.query("SELECT * FROM hub.receipts WHERE board=$1", [source])
  assert.equal(receipts.rowCount, 20)
})
test("independent boards never share awards, receipts omit unknown fields and cannot be changed", async () => {
  const left = board()
  const right = board()
  await store(left, "webhook", { ...planned, extraField: "ignored" }, jan)
  await store(right, "webhook", planned, jan)
  await store(left, "webhook", deleted, jan)
  const totals = await pool.query("SELECT board, sum(points)::int AS total FROM hub.point_events WHERE board IN ($1,$2) GROUP BY board", [left, right])
  const byBoard = new Map(totals.rows.map((r) => [r.board, r.total]))
  assert.equal(byBoard.get(left), 0)
  assert.equal(byBoard.get(right), 60)
  await store(right, "webhook", { ...planned, status: "duplicate" }, feb)
  const member = (await readSeason(right, "2027-01"))[0]
  assert.equal(member.total, 0)
  assert.deepEqual(member.entries.filter((e) => e.reverses).map((e) => e.reason), ["duplicate", "duplicate"])
  const saved = await pool.query("SELECT body FROM hub.receipts WHERE board=$1 ORDER BY id", [left])
  assert.deepEqual(saved.rows[0].body, planned)
  await assert.rejects(pool.query("DELETE FROM hub.receipts WHERE board=$1", [left]), /append-only/)
})
test("the daily cap holds across posts, survives reversal and resets at Shanghai midnight", async () => {
  const source = board()
  await Promise.all(Array.from({ length: 8 }, (_, i) =>
    store(source, "review", { ...valid, postNumber: i + 1 }, jan)))
  const rows = await pool.query("SELECT post_number FROM hub.point_events WHERE board=$1", [source])
  assert.equal(rows.rowCount, 3)
  await store(source, "webhook", { ...deleted, postNumber: Number(rows.rows[0].post_number) }, jan)
  const capped = await store(source, "review", { ...valid, postNumber: 9 }, jan)
  assert.equal(capped.state.capped, true)
  assert.equal((await store(source, "review", { ...valid, postNumber: 9 }, feb)).written, 0)
  assert.equal((await store(source, "review", { ...valid, postNumber: 10 }, feb)).written, 1)
  assert.equal((await store(source, "review", { ...valid, authorId: 6, postNumber: 11 }, jan)).written, 1)
})
test("split awards stay in their own season, reversals link once to every original row", async () => {
  const source = board()
  await store(source, "webhook", planned, jan)
  await store(source, "webhook", { ...planned, status: "completed" }, jan)
  const proof = { ...user, event: "publication", executorId: 3, publishUrl: "https://example.com/demo" }
  await store(source, "review", proof, feb)
  const janRank = await readSeason(source, "2027-01")
  assert.deepEqual(janRank.map((m) => [m.userId, m.total]), [[2, 60]])
  assert.deepEqual((await readSeason(source, "2027-02")).map((m) => m.total), [120, 80])
  assert.deepEqual(await readSeason(board(), "2027-02"), [])
  const balances = async () => (await pool.query(
    "SELECT season, user_id::int AS uid, sum(points)::int AS total FROM hub.point_events WHERE board=$1 GROUP BY season, user_id ORDER BY season, user_id",
    [source])).rows
  assert.deepEqual(await balances(), [
    { season: "2027-01", uid: 2, total: 60 },
    { season: "2027-02", uid: 2, total: 120 },
    { season: "2027-02", uid: 3, total: 80 },
  ])
  await Promise.all([deleted, { ...planned, status: "duplicate" }, deleted].map((e) => store(source, "webhook", e, feb)))
  await store(source, "webhook", planned, feb)
  assert.deepEqual((await balances()).map((x) => x.total), [0, 0, 0])
  const linked = await pool.query("SELECT 1 FROM hub.point_events a JOIN hub.point_events b ON b.reverses=a.id WHERE a.board=$1 AND a.points=-b.points AND a.user_id=b.user_id AND a.season=b.season", [source])
  assert.equal(linked.rowCount, 4)
  const corrected = await readSeason(source, "2027-01")
  assert.equal(corrected[0].total, 0)
  assert.equal(corrected[0].entries.length, 4)
  assert.equal(corrected[0].entries[0].day, "2027-02-01")
  assert.equal(corrected[0].entries.find((e) => e.reverses && e.kind === "adopted")?.points, -50)
  for (const sql of ["UPDATE hub.point_events SET points=1", "DELETE FROM hub.point_events"]) {
    await assert.rejects(pool.query(sql + " WHERE board=$1", [source]), /append-only/)
  }
})
