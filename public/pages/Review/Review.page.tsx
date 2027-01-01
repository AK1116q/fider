import React, { useMemo, useState } from "react"
import { useFider } from "@fider/hooks"
import { Icon } from "@fider/components/common"
import { IdeaDescription } from "@fider/components/IdeaDescription"
import { parseVideoSubmission } from "@fider/pages/Home/components/VideoSubmission"
import { http } from "@fider/services"
import { Tag } from "@fider/models"
import play from "@fider/assets/images/heroicons-play.svg"
import bulb from "@fider/assets/images/heroicons-light-bulb.svg"
import search from "@fider/assets/images/heroicons-search.svg"
import check from "@fider/assets/images/heroicons-check-circle.svg"
import "./Review.page.scss"

interface Idea {
  number: number
  title: string
  slug: string
  author: string
  description: string
  createdAt: string
  tags: string[]
  status: string
  votes: number
  comments: number
  revision: string
  reviewer: string
  response: string
}

const stages: Record<string, string> = {
  open: "待评审",
  planned: "已征用",
  started: "制作中",
  completed: "已完成",
  declined: "未采纳",
  duplicate: "已合并",
  all: "全部",
}
const queues = ["open", "planned", "declined", "all"]
type Decision = "planned" | "declined"
type Reply = Pick<Idea, "response" | "reviewer"> & { status: Decision }
// Keep dates consistent with the UTC+8 calendar in My Ideas.
const day = (value: string) => new Date(Date.parse(value) + 8 * 3600000).toISOString().slice(0, 10)

export default function Review({ ideas: initial, tags }: { ideas: Idea[]; tags: Tag[] }) {
  const { isReadOnly } = useFider()
  const [ideas, setIdeas] = useState(initial)
  const [queue, setQueue] = useState("open")
  const [query, setQuery] = useState("")
  const [tag, setTag] = useState("")
  const [order, setOrder] = useState("oldest")
  const [onlyVideos, setOnlyVideos] = useState(false)
  const [selected, setSelected] = useState<number>()
  const [limit, setLimit] = useState(30)
  const [decision, setDecision] = useState<Decision>()
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  const videos = useMemo(() => new Set(ideas.filter((i) => parseVideoSubmission(i.description)).map((i) => i.number)), [ideas])
  const needle = query.trim().toLowerCase()
  const filtered = ideas.filter(
    (i) =>
      (!onlyVideos || videos.has(i.number)) &&
      (!tag || i.tags?.includes(tag)) &&
      (!needle || [i.title, i.author, i.description, "#" + i.number].some((s) => s.toLowerCase().includes(needle)))
  )
  const list = filtered
    .filter((i) => queue === "all" || i.status === queue)
    .sort((a, b) => (order === "votes" ? b.votes - a.votes || a.number - b.number : order === "newest" ? b.number - a.number : a.number - b.number))
  const active = list.find((i) => i.number === selected) ?? list[0]
  const draftKey = `${active?.number}:${decision}`
  const text = drafts[draftKey] ?? ""
  const hasFilters = !!(needle || tag || onlyVideos)
  const choose = (number?: number) => {
    setSelected(number)
    setDecision(undefined)
    setError("")
    setNotice("")
    if (number === undefined) setLimit(30)
  }
  const reset = () => {
    setQuery("")
    setTag("")
    setOnlyVideos(false)
    choose()
  }

  const submit = async () => {
    if (!active || active.status !== "open" || saving || !decision || isReadOnly || (decision === "declined" && !text.trim())) return
    setSaving(true)
    setError("")
    try {
      const result = await http.post<Reply>(`/_api/review/${active.number}`, { status: decision, text: text.trim(), revision: active.revision })
      if (!result.ok) {
        setError(result.error?.errors?.[0]?.message || "无法提交，请刷新列表后核对投稿状态。")
        return
      }
      setIdeas(ideas.map((i) => (i.number === active.number ? { ...i, ...result.data } : i)))
      setDrafts((d) => ({ ...d, [draftKey]: "" }))
      choose()
      setNotice(`#${active.number} 《${active.title}》${stages[result.data.status]}`)
    } catch {
      setError("未能确认提交结果，请刷新列表核对后再试。")
    } finally {
      setSaving(false)
    }
  }

  return (
    <main id="p-review" className="container page">
      <header>
        <h1>评审工作台</h1>
        <button disabled={saving} onClick={() => window.location.reload()}>
          刷新列表
        </button>
      </header>
      <nav aria-label="评审进度">
        {queues.map((q) => (
          <button
            key={q}
            className={q === queue ? "selected" : ""}
            aria-pressed={q === queue}
            disabled={saving}
            onClick={() => {
              setQueue(q)
              choose()
            }}
          >
            {stages[q]} <span>{q === "all" ? filtered.length : filtered.filter((i) => i.status === q).length}</span>
          </button>
        ))}
      </nav>
      <div className="review-filters">
        <label>
          <Icon sprite={search} />
          <input
            type="search"
            aria-label="搜索投稿"
            placeholder="搜索标题、作者或正文"
            value={query}
            disabled={saving}
            onChange={(e) => {
              setQuery(e.target.value)
              choose()
            }}
          />
        </label>
        <select
          aria-label="按分类筛选"
          value={tag}
          disabled={saving}
          onChange={(e) => {
            setTag(e.target.value)
            choose()
          }}
        >
          <option value="">全部分类</option>
          {tags.map((t) => (
            <option key={t.id} value={t.slug}>
              {t.name}
              {t.isPublic ? "" : "（私有）"}
            </option>
          ))}
        </select>
        <select
          aria-label="投稿排序"
          value={order}
          disabled={saving}
          onChange={(e) => {
            setOrder(e.target.value)
            choose()
          }}
        >
          <option value="oldest">最早投稿</option>
          <option value="newest">最新投稿</option>
          <option value="votes">票数最多</option>
        </select>
        <button
          aria-pressed={onlyVideos}
          className={onlyVideos ? "selected" : ""}
          disabled={saving}
          onClick={() => {
            setOnlyVideos(!onlyVideos)
            choose()
          }}
        >
          <Icon sprite={play} />
          只看视频投稿
        </button>
      </div>
      {notice && (
        <div role="status" className="review-notice">
          <Icon sprite={check} />
          {notice}
        </div>
      )}
      {!active ? (
        <section className="review-empty">
          <h2>{hasFilters ? "没有符合筛选条件的投稿" : queue === "open" ? "待评审的点子已处理完" : "暂无投稿"}</h2>
          {hasFilters && <button onClick={reset}>清除筛选</button>}
          {!hasFilters && queue !== "all" && (
            <button
              onClick={() => {
                setQueue("all")
                choose()
              }}
            >
              查看全部投稿
            </button>
          )}
        </section>
      ) : (
        <div className={selected ? "review-board review-board--reading" : "review-board"}>
          <section aria-label="投稿列表" className="review-list">
            {list.slice(0, limit).map((i) => (
              <button
                className={i.number === active.number ? "selected" : ""}
                key={i.number}
                disabled={saving}
                aria-pressed={i.number === active.number}
                onClick={() => choose(i.number)}
              >
                <span className="review-byline">
                  <Icon sprite={videos.has(i.number) ? play : bulb} />
                  <span>{i.author}</span>
                  <time dateTime={i.createdAt}>{day(i.createdAt)}</time>
                </span>
                <strong>{i.title}</strong>
                <span className="review-counts">
                  {i.votes} 票 · {i.comments} 评论{queue === "all" && <span>{stages[i.status]}</span>}
                </span>
              </button>
            ))}
            {limit < list.length && (
              <button className="review-more" disabled={saving} onClick={() => setLimit(limit + 30)}>
                加载更多
              </button>
            )}
          </section>
          <article>
            <button className="review-back" disabled={saving} onClick={() => choose()}>
              ‹ 返回投稿列表
            </button>
            <div className="review-info">
              <span className="review-stage">{stages[active.status]}</span> #{active.number}
              <a href={`/posts/${active.number}/${active.slug}`} target="_blank" rel="noopener noreferrer">
                查看原帖 ↗
              </a>
            </div>
            <h2>{active.title}</h2>
            <div className="review-meta">
              {active.author} · {day(active.createdAt)} · {active.votes} 票 · {active.comments} 评论
            </div>
            <div className="review-content">{active.description ? <IdeaDescription description={active.description} /> : "投稿人未填写正文"}</div>
            <div className="review-tags">
              {tags
                .filter((t) => active.tags?.includes(t.slug))
                .map((t) => (
                  <span key={t.id}>
                    {t.name}
                    {!t.isPublic && " · 私有"}
                  </span>
                ))}
            </div>
            {active.reviewer && (
              <aside>
                <b>{active.reviewer} · 最新处理</b>
                {active.response && <p>{active.response}</p>}
              </aside>
            )}
            {active.status === "open" && !isReadOnly && (
              <section className="review-actions" aria-label="评审决定">
                {!decision ? (
                  <div className="review-buttons">
                    <button className="primary" onClick={() => setDecision("planned")}>
                      征用
                    </button>
                    <button onClick={() => setDecision("declined")}>不采纳</button>
                  </div>
                ) : (
                  <>
                    <label htmlFor="review-response">{decision === "declined" ? "未采纳理由（必填）" : "征用说明（选填）"}</label>
                    <textarea
                      autoFocus
                      id="review-response"
                      rows={3}
                      disabled={saving}
                      value={text}
                      maxLength={500}
                      placeholder={decision === "declined" ? "请说明原因，方便投稿人后续改进" : "可以写下后续的制作方向"}
                      onChange={(e) => {
                        setDrafts({ ...drafts, [draftKey]: e.target.value })
                        setError("")
                      }}
                    />
                    <p>决定和回复将在原帖公开。{decision === "planned" && "征用后进入路线图的“计划中”。"}</p>
                    {error && (
                      <p className="review-error" role="alert">
                        {error}
                      </p>
                    )}
                    <div className="review-buttons">
                      <button
                        className={decision === "planned" ? "primary" : "decline"}
                        disabled={saving || (decision === "declined" && !text.trim())}
                        onClick={submit}
                      >
                        {saving ? "提交中…" : decision === "planned" ? "确认征用" : "确认不采纳"}
                      </button>
                      <button
                        disabled={saving}
                        onClick={() => {
                          setDecision(undefined)
                          setError("")
                        }}
                      >
                        取消
                      </button>
                    </div>
                  </>
                )}
              </section>
            )}
          </article>
        </div>
      )}
    </main>
  )
}
