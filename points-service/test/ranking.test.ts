import test from "node:test"
import assert from "node:assert/strict"
import { rank, type Entry } from "../src/ranking.ts"
import { demo, demoSeasons } from "../src/demo.ts"

const row = (userId: number, kind: Entry["kind"], points: number, day = "2026-12-01"): Entry =>
  ({ userId, kind, points, postNumber: 3, day, id: "1", reverses: null })

test("net scores, tied ranks and a stable order including fully reversed members", () => {
  const rows = [row(3, "submit", 10), row(2, "submit", 10), row(5, "published_executor", 80),
    { ...row(5, "published_executor", -80, "2027-01-03"), id: "2", reverses: "1" }]
  const members = rank(rows)
  assert.deepEqual(members.map((m) => [m.userId, m.rank, m.total]), [[2, 1, 10], [3, 1, 10], [5, 3, 0]])
  assert.equal(members[2].published, 0)
  assert.equal(members[2].entries[0].reverses, "1")
  assert.deepEqual(rank([]), [])
})
test("P1-1 example shows author 180, executor 80 and no double count across categories", () => {
  const members = rank([row(2, "published_author", 120), row(3, "published_executor", 80),
    row(2, "adopted", 50), row(2, "submit", 10)])
  assert.deepEqual(members.map((m) => [m.submit, m.adopted, m.published, m.total]), [[10, 50, 120, 180], [0, 0, 80, 80]])
})
test("every demo season reconciles to the displayed entries and stays isolated", () => {
  assert(demoSeasons.length > 1)
  for (const season of demoSeasons) {
    const members = demo(season)
    assert(members.length >= 5)
    assert(members.some((m) => m.entries.some((e) => e.reverses !== null)))
    for (const m of members) {
      assert.equal(m.total, m.entries.reduce((n, entry) => n + entry.points, 0))
      assert.equal(m.total, m.submit + m.adopted + m.published)
      assert(m.entries.every((e) => e.day.startsWith(season) && e.userId === m.userId))
    }
  }
})
