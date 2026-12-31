import { rank, type Entry } from "./ranking.ts"
import { decide, type Event, type State } from "./rules.ts"

// Synthetic input only. These events never go through the database writer.
export const demoSeasons = ["2026-12", "2026-11", "2026-10"]
const names = ["林知夏", "陈宇航", "周小满", "江一凡", "苏禾", "陆晨", "方可", "许安然", "唐越", "余乐", "叶清", "沈远"]
const titles = ["用 AI 把会议录音变成行动清单", "把旅行照片做成定格动画", "一分钟讲清产品使用技巧", "从草图到一张活动海报",
  "一周内容选题日历", "办公室里的声音采集计划", "把访谈整理成分镜脚本", "零基础制作数据动画", "复盘一条短视频的前三秒",
  "给旧物拍一支微电影", "多语言产品演示短片", "自动整理客户反馈里的高频问题", "用手机拍出窗边自然光", "给工作流做一次减法"]

export function demo(season: string) {
  const index = demoSeasons.indexOf(season)
  if (index < 0) return []
  const rows: Entry[] = []
  // Counts of submissions, adoptions and publications per author.
  const volumes = [[12, 9, 7], [11, 8, 6], [10, 7, 5], [9, 6, 4], [8, 5, 3], [7, 5, 2],
    [7, 4, 2], [7, 4, 2], [6, 3, 1], [5, 2, 1], [4, 2, 0], [3, 1, 0]]
  const member = (i: number) => 1 + (i + index * 5) % names.length
  let number = 100
  volumes.forEach(([count, planned, published], i) => {
    for (let j = 0; j < count; j++) {
      const authorId = member(i)
      const postNumber = ++number
      const meta = { actorId: 99, tenantId: 1, authorId, postNumber }
      const title = titles[(i * 3 + j + index) % titles.length]
      const day = (offset: number) => season + "-" + String(1 + j * 2 + i % 4 + offset).padStart(2, "0")
      let facts: State = {}
      const apply = (event: Event, date: string) => {
        const result = decide(facts, event, date, 0)
        facts = result.state
        for (const award of result.awards) {
          rows.push({ id: String(rows.length + 1), ...award, day: date, postNumber, title, reverses: null })
        }
        if (result.reverse) {
          for (const row of rows.filter((r) => r.postNumber === postNumber)) {
            rows.push({ ...row, id: String(rows.length + 1), points: -row.points, day: date, reverses: row.id, reason: "deleted" })
          }
        }
      }
      apply({ ...meta, event: "valid" }, day(0))
      if (j < planned) apply({ ...meta, event: "change_status", status: "planned" }, day(1))
      if (j < published) {
        apply({ ...meta, event: "change_status", status: "completed" }, day(2))
        apply({ ...meta, event: "publication", executorId: member(i + 1 + index), publishUrl: "https://example.com/demo" }, day(2))
      }
      if (i === 0 && j === count - 1) apply({ ...meta, event: "delete_post" }, day(2))
    }
  })
  return rank(rows, names)
}
