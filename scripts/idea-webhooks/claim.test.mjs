import test from "node:test"
import assert from "node:assert/strict"
import { resolveClaim } from "./claim.mjs"

const common = { tenantId: 1, postNumber: 8, authorId: 20 }
const proposal = { ...common, event: "new_comment", actorId: 30, commentId: 7, comment: "认领" }
const review = {
  ...common, event: "change_status", actorId: 10, previous: "planned", status: "started",
  responseText: "确认认领 #7",
}
const comment = { id: 7, user: { id: 30 }, content: "认领", isApproved: true }
const post = {
  number: 8, user: { id: 20 }, status: "started",
  response: { user: { id: 10 }, text: "确认认领 #7" },
}
const resolve = (patch = {}) => resolveClaim({ review, post, proposals: [proposal], comments: [comment], ...patch })

test("reviewer selects one specific claim even with another candidate and repeated delivery", () => {
  const other = { ...proposal, actorId: 40, commentId: 6 }
  assert.deepEqual(resolve({ proposals: [other, proposal, proposal] }), {
    postNumber: 8, authorId: 20, reviewerId: 10, executorId: 30, commentId: 7,
  })
})
test("an unconfirmed, stale or unrelated comment cannot assign an executor", () => {
  for (const patch of [
    { event: "new_post" }, { tenantId: 2 }, { postNumber: 9 }, { actorId: 90 },
    { comment: "我建议其他人认领" }, { authorId: 80 }, { commentId: 8 },
  ]) assert.equal(resolve({ proposals: [{ ...proposal, ...patch }] }), null)
  for (const patch of [
    { previous: "open" }, { status: "planned" }, { actorId: 30 }, { responseText: "确认认领 #8" },
    { responseText: "" }, { responseText: "确认认领 #7 或 #6" },
  ]) assert.equal(resolve({ review: { ...review, ...patch } }), null)
  assert.equal(resolve({ comments: [] }), null)
  assert.equal(resolve({ post: { ...post, status: "duplicate" } }), null)
  assert.equal(resolve({ post: { ...post, response: null } }), null)
  for (const patch of [{ isApproved: false }, { editedAt: "2026-01-01" }, { content: "取消" }]) {
    assert.equal(resolve({ comments: [{ ...comment, ...patch }] }), null)
  }
})
