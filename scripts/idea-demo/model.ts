export type Member = "陈晨" | "苏晴" | "周末" | "林晓"
export type Status = "open" | "planned" | "declined"
export interface Draft {
  title: string
  url: string
  reason: string
  audience: string
  feasibility: string
  category: string
}
export interface Idea extends Draft {
  id: number
  author: Member
  status: Status
  reply: string
  votes: Member[]
  comments: { author: Member; text: string }[]
  when: string
  // Only new decisions count towards today's cap, in review order per author.
  adoptionOrder?: number
}

export const categories = ["视频选题", "对标素材", "产品业务点子", "流程提效", "客户洞察"]
export const example: Draft = {
  title: "用一盏台灯拍出三种产品光影",
  url: "https://example.com/ideas/light",
  reason: "固定相机，只改变台灯的位置。正面、侧面和背面各拍一次，直观看出光线怎样改变质感。",
  audience: "产品演示账号",
  feasibility: "容易复刻",
  category: "视频选题",
}

export function initialIdeas(): Idea[] {
  function seed(id: number, author: Member, title: string, reason: string, category: string, voters: Member[], reply = ""): Idea {
    return {
      id,
      author,
      title,
      reason,
      category,
      reply,
      status: reply ? "planned" : "open",
      url: "",
      audience: "",
      feasibility: "",
      votes: [author, ...voters],
      comments: [],
      when: id >= 5 ? "昨天" : "前天",
    }
  }
  return [
    {
      ...seed(5, "苏晴", "同一件产品，拍出早晨和深夜两种氛围", "用窗边的自然光和桌上的暖光对比，同一个场景只换光线，看看情绪会有什么变化。", "对标素材", [
        "陈晨",
      ]),
      url: "https://example.com/ideas/day-and-night",
      audience: "产品演示账号",
      feasibility: "容易复刻",
      comments: [{ author: "陈晨", text: "可以固定构图，把两段画面剪成一个转场。" }],
    },
    {
      ...seed(6, "周末", "用十秒钟回答评论区最常见的问题", "每周挑一个大家反复问的问题，用一个镜头示范解决方法，再把短片贴回原评论。", "视频选题", [
        "林晓",
        "苏晴",
      ]),
      comments: [{ author: "苏晴", text: "第一期可以试试如何快速收纳桌面的线材。" }],
    },
    seed(
      4,
      "周末",
      "新手教程加上前后效果对照",
      "让新手先看到做完这一步能有什么变化，再讲操作方法，更容易跟上。",
      "客户洞察",
      ["苏晴", "林晓"],
      "先在入门教程里加入一组对比镜头。"
    ),
    seed(
      3,
      "苏晴",
      "开箱视频从一个真实问题讲起",
      "把“包装里有什么”换成“通勤包里放得下吗”，开场就给观众一个继续看的理由。",
      "视频选题",
      ["陈晨"],
      "选一个高频问题做下期的开场。"
    ),
    {
      ...seed(
        2,
        "陈晨",
        "把常用的拍摄机位画成一张图",
        "在平面图上标出相机、人物和灯的位置。换人拍摄时，也能快速还原上一期的画面。",
        "流程提效",
        ["苏晴", "周末"],
        "先给桌面演示做一版，拍摄前试用。"
      ),
      comments: [{ author: "周末", text: "把焦段和机位高度也标出来，下次搭景更省时间。" }],
    },
    seed(
      1,
      "周末",
      "产品图加一张手持对比照",
      "单看尺寸数字很难想象大小。试试让产品和一只手同时出镜，给大家一个直观参照。",
      "产品业务点子",
      ["陈晨", "苏晴"],
      "下次拍摄时补一组手持画面。"
    ),
  ]
}

export function submit(ideas: Idea[], author: Member, draft: Draft): Idea[] {
  const title = draft.title.trim()
  const reason = draft.reason.trim()
  if (!title || (draft.url && !reason)) return ideas
  const id = ideas.reduce((max, idea) => Math.max(max, idea.id), 0) + 1
  return [{ ...draft, title, reason, id, author, status: "open", reply: "", votes: [author], comments: [], when: "刚刚" }, ...ideas]
}

function update(ideas: Idea[], id: number, change: (item: Idea) => Idea): Idea[] {
  const index = ideas.findIndex((item) => item.id === id)
  if (index < 0) return ideas
  const next = change(ideas[index])
  if (next === ideas[index]) return ideas
  const copy = ideas.slice()
  copy[index] = next
  return copy
}

export function vote(ideas: Idea[], id: number, actor: Member) {
  return update(ideas, id, (item) => {
    const votes = item.votes.includes(actor) ? item.votes.filter((member) => member !== actor) : [...item.votes, actor]
    return { ...item, votes }
  })
}

export function comment(ideas: Idea[], id: number, actor: Member, text: string) {
  if (!text.trim()) return ideas
  return update(ideas, id, (item) => ({ ...item, comments: [...item.comments, { author: actor, text: text.trim() }] }))
}

export function review(ideas: Idea[], id: number, actor: Member, status: "planned" | "declined", reply: string) {
  reply = reply.trim()
  if (actor !== "林晓" || reply.length > 500 || (status === "declined" && !reply)) return ideas
  return update(ideas, id, (item) => {
    if (item.status !== "open") return item
    if (status === "declined") return { ...item, status, reply }
    if (status !== "planned") return item
    const prior = ideas.filter((other) => other.author === item.author && other.adoptionOrder)
    return { ...item, status, reply, adoptionOrder: prior.length + 1 }
  })
}

// One demo session represents one day. Mirror the direct adoption path in points-service/src/rules.ts.
export function ledger(ideas: Idea[], member: Member) {
  return ideas
    .filter((item) => item.author === member && item.status === "planned")
    .sort((a, b) => (b.adoptionOrder ?? 0) - (a.adoptionOrder ?? 0))
    .flatMap(({ id, title, adoptionOrder }) => {
      const entries = [{ id, title, label: "征用", points: 50 }]
      if (!adoptionOrder || adoptionOrder <= 3) entries.push({ id, title, label: "提交", points: 10 })
      return entries
    })
}

export function score(ideas: Idea[], member: Member) {
  return ledger(ideas, member).reduce((sum, entry) => sum + entry.points, 0)
}

export function ranking(ideas: Idea[]) {
  const members: Member[] = ["林晓", "陈晨", "周末", "苏晴"]
  const sorted = members
    .map((member) => ({ member, points: score(ideas, member) }))
    .filter((row) => row.points > 0)
    .sort((a, b) => b.points - a.points)
  return sorted.map(({ member, points }) => ({ member, rank: 1 + sorted.findIndex((row) => row.points === points), points }))
}
