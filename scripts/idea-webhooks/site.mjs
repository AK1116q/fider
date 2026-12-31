import assert from "node:assert/strict"

export async function runSite({ admin, member, until }) {
  const anonymous = await fetch("http://app:3000/leaderboard", { redirect: "manual" })
  assert([302, 303, 307, 401, 403].includes(anonymous.status))
  const board = async (client) => {
    const data = await client("/leaderboard")
    assert.equal(data.settings.hasLeaderboard, true)
    assert.equal(data.page, "Leaderboard/Leaderboard.page")
    assert(!JSON.stringify(data).includes(process.env.POINTS_VIEW_TOKEN))
    return data.props
  }
  assert.deepEqual((await board(member)).members, [])
  assert.equal((await member("/leaderboard?season=invalid")).props.unavailable, true)
  const post = await member("/api/v1/posts", {
    title: "从脚本生成短片分镜", description: "隔离样例", attachments: [], tags: [],
  })
  const path = "/api/v1/posts/" + post.number
  await admin(path + "/status", { status: "planned", text: "已征用", originalNumber: 0 }, "PUT")
  const author = await until("site award", async () => (await board(member)).members.find((m) => m.total === 60))
  assert.equal(author.name, "Author")
  assert.deepEqual(author.entries.map((e) => e.points), [50, 10])
  const other = (await board(admin)).members[0]
  assert.equal(other.total, 60)
  assert(!("entries" in other))
  await admin(path, { text: "测试冲正" }, "DELETE")
  const zero = await until("site reversal", async () => (await board(member)).members.find((m) => m.total === 0))
  assert.equal(zero.entries.filter((e) => e.reason === "deleted").length, 2)
  console.log("PASS  Fork site: private navigation, empty, unavailable, real +60 and reversal, own entries only.")
}
