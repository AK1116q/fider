export type Channel = "review" | "webhook"
type Identity = { tenantId: number; postNumber: number; authorId: number; actorId: number }
const statuses = ["open", "planned", "started", "completed", "declined", "duplicate"] as const
type Status = typeof statuses[number]
export type Event = Identity & (
  | { event: "new_post" | "new_comment" | "delete_post" | "valid" }
  | { event: "change_status"; status: Status }
  | { event: "publication"; executorId: number; publishUrl: string }
)

export type State = {
  reviewed?: string
  capped?: boolean
  adopted?: string
  completed?: string
  proof?: { executorId: number; publishUrl: string; reviewerId: number }
  published?: string
  closed?: "duplicate" | "deleted"
  hold?: boolean
}
type Kind = "submit" | "adopted" | "published_author" | "published_executor"
type Award = { kind: Kind; userId: number; points: number }
export class InputError extends Error {}
export class Conflict extends Error {}

export const policy = Object.freeze({ submission: 10, dailyLimit: 3, adoption: 50, publication: 200, authorPercent: 60 })
const calendar = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai", dateStyle: "short" })
export const businessDay = (now: Date) => calendar.format(now)

export function id(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) throw new InputError("invalid ID")
  return value
}

export function parseEvent(raw: unknown, channel: Channel): Event {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new InputError("object required")
  const obj = raw as Record<string, unknown>
  const ids = { tenantId: id(obj.tenantId), postNumber: id(obj.postNumber), authorId: id(obj.authorId), actorId: id(obj.actorId) }
  const event = obj.event
  if (channel === "review") {
    if (event === "valid") return { ...ids, event }
    if (event === "publication" && typeof obj.publishUrl === "string" && obj.publishUrl.length <= 2048) {
      const url = URL.parse(obj.publishUrl)
      if (!url || url.protocol !== "https:" || url.username || url.password) throw new InputError("invalid publication URL")
      return { ...ids, event, executorId: id(obj.executorId), publishUrl: url.href }
    }
  } else {
    if (event === "new_post" && ids.actorId === ids.authorId) return { ...ids, event }
    if (event === "new_comment") {
      id(obj.commentId)
      return { ...ids, event }
    }
    if (event === "delete_post") return { ...ids, event }
    if (event === "change_status") {
      const status = statuses.find((s) => s === obj.status)
      if (status) return { ...ids, event, status }
    }
  }
  throw new InputError("unexpected event or channel")
}

// Keep facts rather than a last-seen status. Late delivery must not reset a prior decision.
export function decide(previous: State, e: Event, day: string, submissions: number) {
  const state = { ...previous }
  const awards: Award[] = []
  const result = { state, awards, reverse: false }
  const status = e.event === "change_status" ? e.status : undefined
  if (state.closed) return result
  if (e.event === "delete_post" || status === "duplicate") {
    state.closed = status === "duplicate" ? "duplicate" : "deleted"
    return { ...result, reverse: true }
  }
  if (status === "declined" || status === "open") state.hold = true
  if (state.hold) return result
  if (!state.reviewed && (e.event === "valid" || status === "planned")) {
    state.reviewed = day
    state.capped = submissions >= policy.dailyLimit
    if (!state.capped) awards.push({ kind: "submit", userId: e.authorId, points: policy.submission })
  }
  if (!state.adopted && status === "planned") {
    state.adopted = day
    awards.push({ kind: "adopted", userId: e.authorId, points: policy.adoption })
  }
  if (status === "completed") state.completed ??= day
  if (e.event === "publication") {
    const { executorId, publishUrl, actorId } = e
    if (state.proof && (state.proof.executorId !== executorId || state.proof.publishUrl !== publishUrl)) {
      throw new Conflict("publication evidence conflict")
    }
    state.proof ??= { executorId, publishUrl, reviewerId: actorId }
  }
  if (state.completed && state.adopted && state.proof && !state.published) {
    state.published = day
    const authorPoints = Math.floor(policy.publication * policy.authorPercent / 100)
    awards.push({ kind: "published_author", userId: e.authorId, points: authorPoints })
    awards.push({ kind: "published_executor", userId: state.proof.executorId, points: policy.publication - authorPoints })
  }
  return result
}
