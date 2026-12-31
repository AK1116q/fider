// Read-only smoke test for the private local board. Never follow a login redirect with credentials.
import assert from "node:assert/strict"

const key = process.env.FIDER_API_KEY
const number = Number(process.argv[2] ?? "1")
assert(key, "FIDER_API_KEY is required")
assert(Number.isSafeInteger(number) && number > 0, "Provide a positive post number")

async function request(path, token) {
  const headers = { Accept: "application/json" }
  if (token) headers.Authorization = "Bearer " + token
  return fetch("http://localhost:3000/api/v1/" + path, {
    headers,
    redirect: "manual",
    signal: AbortSignal.timeout(10000),
  })
}

async function read(path) {
  const response = await request(path, key)
  assert.equal(response.status, 200, path + " needs a valid staff API key")
  assert.match(response.headers.get("content-type") ?? "", /^application\/json\b/)
  return response.json()
}

for (const path of ["posts", "posts/" + number, "tags", "users"]) {
  const anonymous = await request(path)
  assert.equal(anonymous.status, 307, path + " should redirect anonymous requests")
  assert.equal(new URL(anonymous.headers.get("location"), anonymous.url).pathname, "/signin")
  const invalid = await request(path, "invalid-local-test")
  assert.equal(invalid.status, 400, path + " should reject invalid credentials")
  await Promise.all([anonymous.body?.cancel(), invalid.body?.cancel()])
}
console.log("PASS  Anonymous requests require login and invalid keys are rejected.")

const post = await read("posts/" + number)
assert.equal(post.number, number)
assert(Number.isSafeInteger(post.user?.id))
assert(Number.isInteger(post.votesCount) && post.votesCount >= 0)
assert(Array.isArray(post.tags))
const tags = await read("tags")
assert(tags.some((t) => t.isPublic && post.tags.includes(t.slug)), "Missing public test tag")
const review = tags.find((t) => !t.isPublic && t.name === "有效")
assert(review && post.tags.includes(review.slug), "Missing private review tag")
console.log("PASS  Post #" + number + " has an author, vote count and both kinds of tags.")

// The default 'all' view overrides statuses in Fider v0.43.0.
for (const statuses of ["open", "planned", "completed", "open,planned"]) {
  const results = await read("posts?view=recent&limit=all&statuses=" + statuses)
  const allowed = statuses.split(",")
  assert(results.every((p) => allowed.includes(p.status)), "Unexpected status in " + statuses)
  const match = results.find((p) => p.number === number)
  assert.equal(Boolean(match), allowed.includes(post.status), "Wrong membership in " + statuses)
  if (match) {
    assert.equal(match.user.id, post.user.id)
    assert.equal(match.status, post.status)
    assert(match.tags.includes(review.slug))
  }
}
console.log("PASS  List and detail agree for status " + post.status + " with view=recent.")
