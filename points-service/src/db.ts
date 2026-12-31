import { readFile } from "node:fs/promises"
import pg from "pg"
import { businessDay, Conflict, decide, InputError, parseEvent, type Channel, type State } from "./rules.ts"

const connectionString = process.env.POINTS_DATABASE_URL
if (!connectionString || new URL(connectionString).pathname !== "/idea_points") {
  throw new Error("Provide a dedicated idea_points database")
}
export const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 5000, statement_timeout: 10000 })
pool.on("error", () => console.error("Idle database connection failed"))

export async function migrate() {
  await pool.query(await readFile(new URL("./schema.sql", import.meta.url), "utf8"))
}

// Keep only known template fields. HTTP headers, session cookies and unknown fields stay out.
const allowed = new Set(["event", "tenantId", "postNumber", "actorId", "authorId", "title", "comment",
  "commentId", "previous", "status", "responseText", "originalNumber", "publishUrl", "executorId",
  "reconciledBoard", "respondedAt"])

export async function store(board: string, channel: Channel, raw: unknown, now = new Date()) {
  const event = parseEvent(raw, channel)
  if (event.tenantId !== Number(process.env.FIDER_TENANT_ID)) throw new InputError("wrong tenant")
  const { postNumber, authorId } = event
  const day = businessDay(now)
  const season = day.slice(0, 7)
  const db = await pool.connect()
  try {
    await db.query("BEGIN")
    // Serialize writes per board in the local pilot. Covers both callbacks for one post
    // and concurrent submissions by the same author on different posts.
    await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["idea-ledger:" + board])
    const old = (await db.query("SELECT author_id, facts FROM hub.idea_meta WHERE board=$1 AND post_number=$2",
      [board, postNumber])).rows[0]
    if (old && Number(old.author_id) !== authorId) throw new Conflict("post author conflict")
    const previous: State = old?.facts ?? {}
    // A REST recovery may only fill a missing adoption. Recheck under the same lock as callbacks.
    const recovery = raw as { reconciledBoard?: string, respondedAt?: string }
    if (recovery.reconciledBoard !== undefined) {
      const observed = new Date(recovery.respondedAt ?? "")
      if (recovery.reconciledBoard !== board || event.event !== "change_status" || event.status !== "planned" ||
          !old || previous.hold || previous.closed || previous.completed || previous.proof || previous.adopted ||
          !Number.isFinite(observed.getTime()) || observed > now || businessDay(observed) !== day) {
        throw new Conflict("recheck the post before reconciliation")
      }
    }
    const used = await db.query(
      "SELECT count(*)::int AS n FROM hub.point_events WHERE board=$1 AND user_id=$2 AND business_day=$3 AND kind='submit'",
      [board, authorId, day])
    const { state, awards, reverse } = decide(previous, event, day, used.rows[0].n)
    const users = [authorId, event.actorId, ...awards.map((a) => a.userId)]
    await db.query("INSERT INTO hub.users(board,user_id) SELECT $1, unnest($2::bigint[]) ON CONFLICT DO NOTHING", [board, users])
    await db.query("INSERT INTO hub.seasons(board,season) VALUES ($1,$2) ON CONFLICT DO NOTHING", [board, season])
    await db.query(
      "INSERT INTO hub.idea_meta(board,post_number,author_id,facts) VALUES ($1,$2,$3,$4) ON CONFLICT (board,post_number) DO UPDATE SET facts=EXCLUDED.facts",
      [board, postNumber, authorId, state])
    const body = Object.fromEntries(Object.entries(raw as object).filter(([k, v]) =>
      allowed.has(k) && (typeof v === "number" || typeof v === "string")))
    const receipt = await db.query(
      "INSERT INTO hub.receipts(board,post_number,channel,body,received_at) VALUES ($1,$2,$3,$4,$5) RETURNING id",
      [board, postNumber, channel, body, now])
    const receiptId = receipt.rows[0].id
    for (const award of awards) {
      await db.query(
        "INSERT INTO hub.point_events(board,post_number,user_id,season,business_day,kind,points,receipt_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",
        [board, postNumber, award.userId, season, day, award.kind, award.points, receiptId])
    }
    let written = awards.length
    if (reverse) {
      const reversed = await db.query(
        "INSERT INTO hub.point_events(board,post_number,user_id,season,business_day,kind,points,receipt_id,reverses) " +
        "SELECT board,post_number,user_id,season,$3,'reversal',-points,$4,id FROM hub.point_events " +
        "WHERE board=$1 AND post_number=$2 AND points>0 ON CONFLICT (reverses) DO NOTHING",
        [board, postNumber, day, receiptId])
      written = reversed.rowCount ?? 0
    }
    await db.query("COMMIT")
    return { receiptId, written, state }
  } catch (error) {
    await db.query("ROLLBACK")
    throw error
  } finally {
    db.release()
  }
}

export async function entries(board: string, post: number) {
  // Return both views of the post from one consistent PostgreSQL snapshot.
  const result = await pool.query(`
    SELECT $1::text AS board,
      (SELECT json_build_object('authorId', author_id, 'adopted', facts ? 'adopted',
          'held', facts ? 'hold' OR facts ? 'closed', 'publication', facts ? 'completed' OR facts ? 'proof')
       FROM hub.idea_meta WHERE board=$1 AND post_number=$2) AS facts,
      (SELECT encode(sha256(convert_to(body->>'title', 'UTF8')), 'hex') FROM hub.receipts
       WHERE board=$1 AND post_number=$2 AND body->>'event'='new_post' ORDER BY id LIMIT 1) AS "titleHash",
      (SELECT count(*)::int FROM hub.receipts WHERE board=$1 AND post_number=$2) AS receipts,
      COALESCE(json_agg(json_build_object(
        'id', id::text, 'userId', user_id, 'season', season, 'kind', kind,
        'points', points, 'reverses', reverses::text
      ) ORDER BY id), '[]'::json) AS entries
    FROM hub.point_events WHERE board=$1 AND post_number=$2
  `, [board, post])
  return result.rows[0]
}
