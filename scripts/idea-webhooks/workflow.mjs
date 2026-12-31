import assert from "node:assert/strict"
import { resolveClaim } from "./claim.mjs"

export async function runWorkflow({ admin, member, executor, accepted, until }) {
  const posts = "/api/v1/posts"
  const url = (n) => posts + "/" + n
  const event = (n, type, check = () => true) =>
    until(type + " #" + n, () => accepted.find((e) => e.postNumber === n && e.event === type && check(e)))
  const status = (n, value, text, originalNumber = 0, as = admin) =>
    as(url(n) + "/status", { status: value, text, originalNumber }, "PUT")
  const create = async (as, title) => {
    const { number } = await as(posts, { title, description: "隔离联调素材", attachments: [], tags: [] })
    const created = await event(number, "new_post")
    assert.equal(created.authorId, (await admin(url(number))).user.id)
    return number
  }
  const change = async (n, previous, next, text, original = 0) => {
    await status(n, next, text, original)
    const update = await event(n, "change_status", (e) => e.status === next && e.previous === previous)
    const detail = await admin(url(n))
    assert.equal(detail.status, next)
    assert.equal(update.actorId, detail.response.user.id)
    assert.equal(update.authorId, detail.user.id)
    assert.equal(update.responseText, detail.response.text)
    return update
  }
  const voteIDs = async (n) => {
    const ids = (await admin(url(n) + "/votes")).map((v) => v.user.id)
    assert.equal(new Set(ids).size, ids.length)
    assert.equal((await admin(url(n))).votesCount, ids.length)
    return ids.sort((a, b) => a - b)
  }
  const votes = (n) => url(n) + "/votes"
  const tag = await admin("/api/v1/tags", { name: "有效", color: "16855A", isPublic: false })
  const n = await create(member, "原始点子：把访谈整理成分镜")
  const detail = url(n)
  const tagPath = detail + "/tags/" + tag.slug
  await assert.rejects(member(tagPath, {}), /HTTP 403/)
  await assert.rejects(status(n, "planned", "自审", 0, member), /HTTP 403/)
  const before = await admin(detail)
  assert.equal(before.isApproved, true)
  assert.equal(before.status, "open")
  assert.deepEqual(before.tags, [])
  await admin(tagPath, {})
  const after = await admin(detail)
  assert.deepEqual(after.tags, [tag.slug])
  assert.deepEqual((await member(detail)).tags, [])
  assert.equal(after.status, "open")
  const approved = await admin(posts + "?view=recent&statuses=open&tags=" + tag.slug)
  assert.deepEqual(approved.map((p) => p.number), [n])
  assert.equal(accepted.length, 1)
  const adoption = await change(n, "open", "planned", "征用原始点子")
  assert.equal((await member(detail)).status, "planned")
  console.error("PASS  Staff-only approval, private tag visible in reconciliation, then one adoption")

  const claim = async (as) => {
    const { id } = await as(detail + "/comments", { content: "认领", attachments: [] })
    return event(n, "new_comment", (e) => e.commentId === id)
  }
  const first = await claim(member)
  const selected = await claim(executor)
  assert.notEqual(first.actorId, selected.actorId)
  assert.equal((await admin(detail)).status, "planned")
  await assert.rejects(status(n, "started", "自行确认", 0, executor), /HTTP 403/)
  const review = await change(n, "planned", "started", "确认认领 #" + selected.commentId)
  const assignment = resolveClaim({
    review, post: await admin(detail), proposals: accepted, comments: await admin(detail + "/comments"),
  })
  assert.equal(assignment?.executorId, selected.actorId)
  assert.equal(assignment.authorId, adoption.authorId)
  assert.equal(assignment.reviewerId, adoption.actorId)
  assert.equal(new Set([assignment.authorId, assignment.reviewerId, assignment.executorId]).size, 3)
  assert.equal((await member(detail)).status, "started")
  console.error("PASS  Two claims, one reviewed selection and three distinct identities")

  // A reviewer can edit a response without a status transition. Never silently change the assignment.
  await status(n, "started", "确认认领 #" + first.commentId)
  const edited = await admin(detail)
  assert.equal(edited.response.text, "确认认领 #" + first.commentId)
  assert.equal(resolveClaim({
    review, post: edited, proposals: accepted, comments: await admin(detail + "/comments"),
  }), null)

  const dup = await create(executor, "重复点子：从访谈生成分镜")
  const direct = await change(dup, "open", "planned", "直接征用后发现重复")
  assert.deepEqual((await admin(url(dup))).tags, [])
  assert.equal(direct.authorId, assignment.executorId)
  await admin(votes(n), {})
  await admin(votes(n), {})
  await admin(votes(dup), {})
  const originalVotes = await voteIDs(n)
  const duplicateVotes = await voteIDs(dup)
  assert.equal(originalVotes.length, 2)
  assert.equal(duplicateVotes.length, 2)
  const union = [...new Set([...originalVotes, ...duplicateVotes])].sort((a, b) => a - b)
  assert.equal(union.length, 3)
  const merged = await change(dup, "planned", "duplicate", "", n)
  assert.equal(merged.originalNumber, n)
  assert.equal((await member(url(dup))).response.original.number, n)
  assert.deepEqual(await voteIDs(n), union)
  await status(dup, "duplicate", "", n)
  assert.deepEqual(await voteIDs(n), union)
  assert.equal((await admin(detail)).status, "started")
  const explicit = await admin(posts + "?view=recent&statuses=duplicate")
  assert.deepEqual(explicit.map((p) => p.number), [dup])
  assert(!(await admin(posts)).some((p) => p.number === dup))
  console.error("PASS  Direct adoption, overlap deduplicated (2 + 2 -> 3), duplicate linked by REST and callback")

  const completed = await change(n, "started", "completed", "已完成，等待补录发布链接")
  assert.notEqual(completed.responseText, review.responseText)
  assert.equal((await member(detail)).status, "completed")
  const closed = await create(member, "已完成原帖：整理产品演示")
  await change(closed, "open", "completed", "隔离样例已完成")
  const late = await create(executor, "迟到的重复帖：产品演示整理")
  const closedBefore = await voteIDs(closed)
  const lateVotes = await voteIDs(late)
  assert.equal(closedBefore.length, 1)
  assert.equal(lateVotes.length, 1)
  assert.notEqual(closedBefore[0], lateVotes[0])
  const lateMerge = await change(late, "open", "duplicate", "", closed)
  assert.equal(lateMerge.originalNumber, closed)
  assert.deepEqual(await voteIDs(closed), closedBefore)
  assert.equal((await admin(url(late))).response.original.number, closed)
  const history = (number) => accepted.filter((e) => e.postNumber === number && e.event === "change_status")
  assert.deepEqual(history(n).map((e) => e.status), ["planned", "started", "completed"])
  assert.deepEqual(history(dup).map((e) => e.status), ["planned", "duplicate"])
  assert.equal(accepted.filter((e) => e.postNumber === n).length, 6)
  console.error("PASS  Same-status response edit detected via REST without another status callback")
  console.error("PASS  Completion overwrites the review reply; late duplicates link without adding votes to completed posts")
  console.log(JSON.stringify({
    review: { platformApprovedBeforeTag: before.isApproved, taggedStatus: after.status, adoption },
    claims: [first, selected], confirmation: review, assignmentAtConfirmation: assignment,
    sameStatusEdit: { status: edited.status, text: edited.response.text, additionalStatusEvents: history(n).length - 3 },
    completed,
    activeMerge: { originalVotes, duplicateVotes, merged, finalVotes: await voteIDs(n) },
    closedMerge: { originalVotes: closedBefore, duplicateVotes: lateVotes, merged: lateMerge, finalVotes: await voteIDs(closed) },
  }, null, 2))
}
