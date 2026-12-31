export type Entry = {
  id: string
  userId: number
  day: string
  kind: "submit" | "adopted" | "published_author" | "published_executor"
  postNumber: number
  title?: string
  points: number
  reverses: string | null
  reason?: "duplicate" | "deleted" | null
}

export function rank(rows: Entry[], names: string[] = []) {
  function member(userId: number) {
    return { userId, name: names[userId - 1] ?? "成员 #" + userId, total: 0, submit: 0, adopted: 0,
      published: 0, rank: 0, entries: [] as Entry[] }
  }
  const grouped = new Map<number, ReturnType<typeof member>>()
  for (const entry of rows) {
    const user = grouped.get(entry.userId) ?? member(entry.userId)
    const type = entry.kind === "submit" || entry.kind === "adopted" ? entry.kind : "published"
    user[type] += entry.points
    user.total += entry.points
    user.entries.push(entry)
    grouped.set(entry.userId, user)
  }
  const members = [...grouped.values()].sort((a, b) => b.total - a.total || a.userId - b.userId)
  members.forEach((user, i) => {
    user.rank = i && user.total === members[i - 1].total ? members[i - 1].rank : i + 1
    user.entries.sort((a, b) => b.day.localeCompare(a.day) || Number(BigInt(b.id) - BigInt(a.id)))
  })
  return members
}
