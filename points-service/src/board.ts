import { pool } from "./db.ts"
import { businessDay } from "./rules.ts"
import { rank, type Entry } from "./ranking.ts"

export async function listSeasons(board: string) {
  const result = await pool.query<{ season: string }>(
    "SELECT season FROM hub.seasons WHERE board=$1 UNION SELECT $2::text AS season ORDER BY season DESC",
    [board, businessDay(new Date()).slice(0, 7)])
  return result.rows.map((row) => row.season)
}

// Keep reversals in the original award's category and season, but show the actual correction date.
export async function readSeason(board: string, season: string) {
  const result = await pool.query<Entry>(`
    SELECT e.id::text, e.user_id::float8 AS "userId", e.post_number::float8 AS "postNumber",
      to_char(e.business_day, 'YYYY-MM-DD') AS day, coalesce(a.kind, e.kind) AS kind,
      e.points, e.reverses::text,
      CASE WHEN r.body->>'event' = 'delete_post' THEN 'deleted'
           WHEN r.body->>'status' = 'duplicate' THEN 'duplicate' END AS reason
    FROM hub.point_events e
    LEFT JOIN hub.point_events a ON e.reverses = a.id AND e.board = a.board
    LEFT JOIN hub.receipts r ON e.reverses IS NOT NULL AND e.receipt_id = r.id AND r.board = e.board
    WHERE e.board=$1 AND e.season=$2
  `, [board, season])
  return rank(result.rows)
}
