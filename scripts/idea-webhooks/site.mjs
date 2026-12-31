import assert from "node:assert/strict"
import { provisionCategories } from "./categories.mjs"

async function checkCategories({ admin, member, session, invite, mail, until }) {
  const staff = session()
  const email = "editor@example.com"
  await invite(staff, email, "Editor")
  const id = (await staff("/")).user.id
  await admin("/_api/admin/roles/collaborator/users", { userID: id })
  // Changing roles invalidates existing sessions. Use a fresh sign-in from the test mailbox.
  await assert.rejects(staff("/"), /HTTP 401/)
  const messages = async () => (await (await fetch(mail + "/messages")).json()).messages
  const old = new Set((await messages()).map((m) => m.ID))
  await staff("/_api/signin", { email })
  const msg = await until("role sign-in", async () =>
    (await messages()).find((m) => !old.has(m.ID) && m.To[0].Address === email))
  const html = (await (await fetch(mail + "/message/" + msg.ID)).json()).HTML
  const code = msg.Subject.match(/\d{6}/)?.[0] ?? html.match(/>(\d{6})</)?.[1]
  assert(code)
  await staff("/_api/signin/verify", { email, code })
  assert.equal((await staff("/")).user.role, "collaborator")
  const tags = "/api/v1/tags"
  const posts = "/api/v1/posts"
  const original = await admin(tags, { name: "视频选题", isPublic: true, color: "314159" })
  const privateTag = await admin(tags, { name: "有效", isPublic: false, color: "15856D" })
  assert.equal((await provisionCategories(admin)).length, 4)
  assert.equal((await provisionCategories(admin, true)).length, 4)
  assert.deepEqual(await provisionCategories(admin, true), [])
  const publicTags = await member(tags)
  assert.equal(publicTags.length, 5)
  assert(publicTags.every((t) => t.isPublic))
  assert.equal(publicTags.find((t) => t.id === original.id).color, "314159")
  assert.equal((await staff(tags)).length, 6)
  const draft = { title: "公开分类投稿测试", description: "样例", tags: [original.slug], attachments: [] }
  await assert.rejects(member(posts, { ...draft, tags: [privateTag.slug] }), /HTTP 403/)
  const post = await member(posts, draft)
  const path = posts + "/" + post.number
  const edit = path + "/tags/" + privateTag.slug
  await assert.rejects(member(edit, {}), /HTTP 403/)
  await staff(edit, {})
  assert.deepEqual((await member(path)).tags, [original.slug])
  assert((await admin(path)).tags.includes(privateTag.slug))
  await admin(edit, undefined, "DELETE")
  for (const client of [staff, member]) {
    await assert.rejects(client(tags, { name: "越权测试", color: "123456", isPublic: true }), /HTTP 403/)
    await assert.rejects(client(tags + "/" + original.slug, undefined, "DELETE"), /HTTP 403/)
  }
  console.log("PASS  Five public categories, repeat setup, member posting, staff tagging, admin-only management.")
}

export async function runSite(clients) {
  const { admin, member, until } = clients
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
  await checkCategories(clients)
}
