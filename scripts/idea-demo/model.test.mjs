import test from "node:test"
import assert from "node:assert/strict"
import { initialIdeas, submit, vote, comment, review, ledger, ranking, score, example } from "./model.ts"
import { policy } from "../../points-service/src/rules.ts"

test("台灯投稿、同事反馈与征用，重置后回到初始榜单", () => {
  const initial = initialIdeas()
  assert.deepEqual(
    initial.map((i) => i.id),
    [5, 6, 4, 3, 2, 1]
  )
  assert.deepEqual(ranking(initial), [
    { member: "周末", rank: 1, points: 120 },
    { member: "陈晨", rank: 2, points: 60 },
    { member: "苏晴", rank: 2, points: 60 },
  ])
  const posted = submit(initial, "陈晨", example)
  assert.equal(posted[0].id, 7)
  assert.deepEqual(posted[0].votes, ["陈晨"])
  const liked = vote(posted, 7, "苏晴")
  assert.deepEqual(liked[0].votes, ["陈晨", "苏晴"])
  assert.deepEqual(vote(liked, 7, "苏晴"), posted)
  const response = comment(liked, 7, "苏晴", "  同机位对比很清楚。 ")
  assert.deepEqual(response[0].comments, [{ author: "苏晴", text: "同机位对比很清楚。" }])
  assert.equal(score(response, "陈晨"), 60)
  const adopted = review(response, 7, "林晓", "planned", "下周试拍")
  assert.equal(adopted[0].status, "planned")
  assert.equal(adopted[0].reply, "下周试拍")
  assert.deepEqual(ledger(adopted, "陈晨").slice(0, 2), [
    { id: 7, title: example.title, label: "征用", points: policy.adoption },
    { id: 7, title: example.title, label: "提交", points: policy.submission },
  ])
  assert.equal(score(adopted, "陈晨"), 120)
  assert.deepEqual(
    ranking(adopted).map((row) => row.rank),
    [1, 1, 3]
  )
  assert.equal(review(adopted, 7, "林晓", "planned", ""), adopted)
  assert.deepEqual(initialIdeas(), initial)
})

test("无效操作不改状态，拒绝评审需要理由且不加分", () => {
  const initial = initialIdeas()
  assert.equal(submit(initial, "陈晨", { ...example, title: " " }), initial)
  assert.equal(submit(initial, "陈晨", { ...example, reason: "" }), initial)
  assert.equal(comment(initial, 5, "周末", " "), initial)
  assert.equal(vote(initial, 404, "苏晴"), initial)
  assert.equal(review(initial, 5, "苏晴", "planned", ""), initial)
  assert.equal(review(initial, 5, "林晓", "declined", " "), initial)
  assert.equal(review(initial, 5, "林晓", "planned", "a".repeat(501)), initial)
  const declined = review(initial, 5, "林晓", "declined", "  需要更多示例 ")
  assert.equal(declined[0].status, "declined")
  assert.equal(declined[0].reply, "需要更多示例")
  assert.deepEqual(ranking(declined), ranking(initial))
  assert.equal(review(declined, 5, "林晓", "planned", ""), declined)
})

test("按当天征用顺序计算每位作者的提交奖励，超额帖仍获征用分", () => {
  let ideas = initialIdeas()
  for (let i = 0; i < 4; i++) ideas = submit(ideas, "陈晨", { ...example, title: "点子 " + i })
  for (const id of [10, 9, 7, 8, 5]) ideas = review(ideas, id, "林晓", "planned", "")
  assert.equal(score(ideas, "陈晨"), 60 + policy.dailyLimit * policy.submission + 4 * policy.adoption)
  assert.deepEqual(
    ledger(ideas, "陈晨")
      .filter((row) => row.id === 8)
      .map((row) => row.label),
    ["征用"]
  )
  assert.equal(score(ideas, "苏晴"), 120)
})
