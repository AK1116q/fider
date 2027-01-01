import React, { useEffect, useState } from "react"
import { useFider } from "@fider/hooks"
import { Icon } from "@fider/components"
import { Tag } from "@fider/models"
import { ShareFeedback } from "../Home/components/ShareFeedback"
import bulb from "@fider/assets/images/heroicons-light-bulb.svg"
import like from "@fider/assets/images/heroicons-thumbsup.svg"
import chat from "@fider/assets/images/heroicons-chat-alt-2.svg"
import check from "@fider/assets/images/heroicons-check-circle.svg"
import plus from "@fider/assets/images/heroicons-plus.svg"
import search from "@fider/assets/images/heroicons-search.svg"
import "./MyIdeas.page.scss"

interface Idea {
  number: number
  title: string
  slug: string
  day: string
  status: string
  isApproved: boolean
  tags: string[]
  likes: number
  votes: number
  comments: number
}

const stages: Record<string, string> = {
  pending: "待审核",
  open: "待评审",
  planned: "计划中",
  started: "进行中",
  completed: "已完成",
  declined: "未采纳",
  duplicate: "已合并",
}
const stage = (idea: Idea) => (idea.isApproved ? idea.status : "pending")
type Sort = "number" | "likes" | "comments"

export default function MyIdeas({ ideas, tags }: { ideas: Idea[]; tags: Tag[] }) {
  const fider = useFider()
  const [posting, setPosting] = useState(false)
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState("")
  const [order, setOrder] = useState<Sort>("number")
  const [limit, setLimit] = useState(20)
  const names = new Map(tags.filter((t) => t.isPublic).map((t) => [t.slug, t.name]))
  const filtered = ideas
    .filter((i) => (!status || stage(i) === status) && i.title.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => b[order] - a[order] || b.number - a.number)
  const stats = [
    { name: "投稿总数", value: ideas.length, icon: bulb },
    { name: "收到的赞", value: ideas.reduce((sum, i) => sum + i.likes, 0), icon: like },
    { name: "评论总数", value: ideas.reduce((sum, i) => sum + i.comments, 0), icon: chat },
    { name: "已完成", value: ideas.filter((i) => stage(i) === "completed").length, icon: check },
  ]
  useEffect(() => {
    const header = document.getElementById("c-header")
    header?.toggleAttribute("inert", posting)
    return () => header?.removeAttribute("inert")
  }, [posting])

  return (
    <>
      <ShareFeedback tags={tags} placeholder="" isOpen={posting} onClose={() => setPosting(false)} />
      <div id="p-my-ideas" className="container page" {...(posting && { inert: "true" })}>
        <div className="ideas-top">
          <h1>我的点子</h1>
          {!fider.isReadOnly && (
            <button className="new-idea" onClick={() => setPosting(true)}>
              <Icon sprite={plus} />
              分享想法
            </button>
          )}
        </div>
        <dl className="idea-stats">
          {stats.map((s) => (
            <div key={s.name}>
              <dt>
                <Icon sprite={s.icon} />
                {s.name}
              </dt>
              <dd>{s.value}</dd>
            </div>
          ))}
        </dl>
        <section>
          <div className="idea-tools">
            <label>
              <Icon sprite={search} />
              <input
                aria-label="搜索我的点子"
                type="search"
                placeholder="搜索标题"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setLimit(20)
                }}
              />
            </label>
            <select
              aria-label="筛选投稿状态"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value)
                setLimit(20)
              }}
            >
              <option value="">全部状态</option>
              {Object.entries(stages).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
            <select aria-label="投稿排序" value={order} onChange={(e) => setOrder(e.target.value as Sort)}>
              <option value="number">最新投稿</option>
              <option value="likes">获赞最多</option>
              <option value="comments">评论最多</option>
            </select>
          </div>
          {filtered.slice(0, limit).map((i) => (
            <a className="idea-item" key={i.number} href={`/posts/${i.number}/${i.slug}`}>
              <div className="idea-info">
                <h2>{i.title}</h2>
                <div className="idea-meta">
                  <time dateTime={i.day}>{i.day}</time>
                  {i.tags
                    ?.filter((t) => names.has(t))
                    .map((t) => (
                      <span key={t}>{names.get(t)}</span>
                    ))}
                </div>
              </div>
              <span className="idea-stage" data-stage={stage(i)}>
                {stages[stage(i)]}
              </span>
              <span className="idea-count">
                <Icon sprite={like} />
                <b>{i.likes}</b> 赞 <small>共 {i.votes} 票</small>
              </span>
              <span className="idea-count">
                <Icon sprite={chat} />
                <b>{i.comments}</b> 评论
              </span>
              <span className="idea-arrow" aria-hidden="true">
                ›
              </span>
            </a>
          ))}
          {filtered.length > limit && (
            <button className="ideas-more" onClick={() => setLimit(limit + 20)}>
              再看 {Math.min(filtered.length - limit, 20)} 条
            </button>
          )}
          {!filtered.length && (
            <div className="ideas-empty">
              {ideas.length ? (
                <>
                  没有符合条件的点子。
                  <button
                    onClick={() => {
                      setStatus("")
                      setQuery("")
                    }}
                  >
                    清除筛选
                  </button>
                </>
              ) : (
                "还没有投稿。分享第一条想法后，就能在这里查看进展。"
              )}
            </div>
          )}
        </section>
        <p className="ideas-note">收到的赞不含自己的投票。发帖时系统会自动投一票，计入总票数。点击点子可查看评论和评审回复。</p>
      </div>
    </>
  )
}
