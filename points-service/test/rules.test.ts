import test from "node:test"
import assert from "node:assert/strict"
import { businessDay, decide, parseEvent, type State } from "../src/rules.ts"

const ids = { tenantId: 1, postNumber: 8, authorId: 2, actorId: 1 }
const input = (event: string, extra = {}) => ({ ...ids, event, ...extra })
const status = (status: string) => input("change_status", { status })
const proof = input("publication", { executorId: 3, publishUrl: "https://example.com/film" })
function simulate(used = 0) {
  let state: State = {}
  return (data: Record<string, unknown>, day = "2027-01-01") => {
    const channel = data.event === "valid" || data.event === "publication" ? "review" : "webhook"
    const event = parseEvent(data, channel)
    const result = decide(state, event, day, used)
    state = result.state
    return result.awards.map((a) => [a.kind, a.userId, a.points])
  }
}

test("a post or comment alone earns nothing; approval followed by adoption counts once", () => {
  const step = simulate()
  assert.deepEqual(step(input("new_post", { actorId: 2 })), [])
  assert.deepEqual(step(input("new_comment", { commentId: 4, comment: "认领" })), [])
  assert.deepEqual(step(input("valid")), [["submit", 2, 10]])
  assert.deepEqual(step(status("planned")), [["adopted", 2, 50]])
  assert.deepEqual(step(input("valid")), [])
  assert.deepEqual(step(status("planned"), "2027-02-01"), [])
})
test("direct adoption grants both awards; capped submissions cannot retry tomorrow", () => {
  const step = simulate(2)
  assert.deepEqual(step(status("planned")), [["submit", 2, 10], ["adopted", 2, 50]])
  const capped = simulate(3)
  assert.deepEqual(capped(status("planned")), [["adopted", 2, 50]])
  assert.deepEqual(capped(input("valid"), "2027-01-02"), [])
})
test("publication needs adoption, completion and reviewed evidence, even out of order", () => {
  for (const [first, second] of [[proof, status("completed")], [status("completed"), proof]]) {
    const step = simulate()
    step(status("planned"))
    assert.deepEqual(step(first), [])
    assert.deepEqual(step(second), [["published_author", 2, 120], ["published_executor", 3, 80]])
    assert.deepEqual(step(second), [])
    assert.deepEqual(step(status("completed")), [])
    assert.throws(() => step({ ...proof, executorId: 4 }), /conflict/)
  }
  const late = simulate()
  assert.deepEqual(late(status("completed")), [])
  assert.deepEqual(late(proof), [])
  assert.equal(late(status("planned")).length, 4)
})
test("duplicate and deleted posts stay closed even if earlier events arrive late", () => {
  for (const end of [status("duplicate"), input("delete_post")]) {
    const step = simulate()
    step(end)
    for (const event of [status("planned"), input("valid"), proof, status("completed")]) {
      assert.deepEqual(step(event), [])
    }
  }
})
test("date boundaries use the Shanghai calendar", () => {
  assert.equal(businessDay(new Date("2026-12-31T15:59:59Z")), "2026-12-31")
  assert.equal(businessDay(new Date("2026-12-31T16:00:00Z")), "2027-01-01")
})
test("withdrawn or declined ideas require review before any further awards", () => {
  const step = simulate()
  step(status("planned"))
  assert.deepEqual(step(status("declined")), [])
  assert.deepEqual(step(status("completed")), [])
  assert.deepEqual(step(proof), [])
})
test("untrusted webhooks cannot sign off on evidence or supply arbitrary awards", () => {
  for (const data of [proof, input("valid"), input("grant"), input("new_post", { authorId: -1 }),
    status("invalid"), null, {}, { ...status("planned"), actorId: "1" }]) {
    assert.throws(() => parseEvent(data, "webhook"))
  }
  for (const publishUrl of ["file:///tmp/test", "", "javascript:void(0)", "https://demo@example.com"]) {
    assert.throws(() => parseEvent({ ...proof, publishUrl }, "review"))
  }
  assert.throws(() => parseEvent(status("planned"), "review"))
})
