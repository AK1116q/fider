import test from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { compare, reconcile } from "./reconcile.mjs"

const now = new Date("2027-01-31T16:01:00Z")
const post = { number: 8, user: { id: 2 }, title: "样例", status: "planned", isApproved: true,
  createdAt: "2027-01-31T16:00:00Z", response: { user: { id: 1 }, respondedAt: "2027-01-31T16:00:30Z" } }
const ledger = { board: "lab:1", facts: { authorId: 2 }, titleHash: createHash("sha256").update(post.title).digest("hex") }
const check = (p, l = {}) => compare({ ...post, ...p }, { ...ledger, ...l }, 8, "lab:1", now)

test("only today's verified adoption can be recovered", () => {
  assert.equal(check({}), "missing-adoption")
  assert.equal(check({ createdAt: "2027-01-31T15:59:59Z" }), "check-date")
  assert.equal(check({ createdAt: "unavailable" }), "check-date")
  assert.equal(check({ response: null }), "missing-evidence")
  assert.equal(check({ response: { ...post.response, respondedAt: "2027-02-02T00:00:00Z" } }), "check-date")
  for (const status of ["open", "duplicate", "started", "completed", "deleted", "declined"]) {
    assert.equal(check({ status }), "unsupported-status")
  }
})

test("conflicting identity, edits, holds and publication evidence block recovery", () => {
  assert.equal(check({}, { board: "another:1" }), "identity-conflict")
  assert.equal(check({ number: 3 }), "identity-conflict")
  assert.equal(check({ user: { id: 3 } }), "author-conflict")
  assert.equal(check({ title: "已修改" }), "needs-review")
  assert.equal(check({ isApproved: false }), "needs-review")
  assert.equal(check({}, { facts: null }), "missing-receipt")
  for (const flag of ["held", "publication"]) {
    assert.equal(check({}, { facts: { ...ledger.facts, [flag]: true } }), "needs-review")
  }
})

test("a change between reads prevents any write", async () => {
  const time = new Date().toISOString()
  const current = { ...post, createdAt: time, response: { ...post.response, respondedAt: time } }
  let reads = 0
  const result = await reconcile({ number: 8, tenantId: 1, source: "lab", apply: true,
    fider: async () => ++reads === 1 ? current : { ...current, status: "declined" },
    points: async (route) => {
      assert.equal(route, "/ledger/8")
      return ledger
    },
  })
  assert.equal(result.status, "changed")
  assert.equal(result.written, 0)
})
