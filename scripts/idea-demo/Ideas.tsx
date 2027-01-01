import React, { useState } from "react"
import { extractVideoUrl, videoUrl, feasibilityOptions } from "../../public/pages/Home/components/VideoSubmission"
import { Idea, Member, Draft, example, categories } from "./model"
import { Cover } from "./Cover"
import { Byline, Icon, Plane, Dialog, Avatar } from "./ui"

export type Mode = "video" | "text" | "sample"
export function Compose({ mode, close, send }: { mode: Mode; close: () => void; send: (d: Draft) => void }) {
  const video = mode !== "text"
  const [form, set] = useState<Draft>(
    mode === "sample"
      ? example
      : { title: "", reason: "", url: "", audience: "", feasibility: feasibilityOptions[0], category: video ? categories[0] : categories[2] }
  )
  function bind(key: keyof Draft) {
    return {
      value: form[key],
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const value = e.target.value
        set({ ...form, [key]: key === "url" ? (extractVideoUrl(value) ?? value) : value })
      },
    }
  }
  const bytes = new TextEncoder().encode(form.title.replace(/[ \t\n\r\f]+/g, " ").trim()).length
  const url = videoUrl(form.url)
  const valid = bytes >= 10 && bytes <= 100 && (!video || Boolean(url && form.reason.trim()))
  return (
    <Dialog title={video ? "视频投稿" : "分享想法"} close={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) send({ ...form, url: url || "" })
        }}
      >
        {video && (
          <div className="row between sample">
            <span>仅用于演示，不上传或播放视频。</span>
            <button type="button" className="link" onClick={() => set(example)}>
              填入示例
            </button>
          </div>
        )}
        <label>
          投稿标题
          <input data-testid="title" {...bind("title")} placeholder="用一句话说清你的想法" maxLength={100} />
          {bytes > 0 && (bytes < 10 || bytes > 100) && <small>{bytes < 10 ? "标题再具体一点，至少 10 字节。" : "请缩短到 100 字节以内，约 33 个汉字。"}</small>}
        </label>
        {video && (
          <label>
            视频链接
            <input data-testid="url" {...bind("url")} placeholder="粘贴链接或含有链接的分享文字" maxLength={2000} />
            {form.url && !url && <small>请输入不含账号密码的 http 或 https 链接。</small>}
          </label>
        )}
        <label>
          {video ? "推荐理由" : "想法内容"}
          <textarea
            data-testid="reason"
            {...bind("reason")}
            placeholder={video ? "这个视频的哪一点值得借鉴？" : "可以补充背景或做法"}
            rows={3}
            maxLength={1500}
          />
        </label>
        {video && (
          <div className="pair">
            <label>
              适用对象
              <input {...bind("audience")} placeholder="选填" maxLength={60} />
            </label>
            <label>
              复刻难度
              <select {...bind("feasibility")}>
                {feasibilityOptions.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </label>
          </div>
        )}
        <label>
          分类
          <select {...bind("category")}>
            {categories.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
        <div className="row end">
          <button type="button" className="btn" onClick={close}>
            取消
          </button>
          <button data-testid="submit" className="btn primary" disabled={!valid}>
            {video ? "提交视频投稿" : "提交想法"}
          </button>
        </div>
      </form>
    </Dialog>
  )
}

export interface Reader {
  user: Member
  ideas: Idea[]
  open: (id: number) => void
  toggle: (id: number) => void
}
type FeedProps = Reader & { view: "灵感广场" | "我的点子" | "路线图"; compose: (m: Mode) => void }

function Reply({ item }: { item: Idea }) {
  if (item.status === "open") return null
  return (
    <div className={"reply " + item.status}>
      <b>{item.status === "planned" ? "已征用" : "未采纳"} · 林晓</b>
      {item.reply && <p>{item.reply}</p>}
    </div>
  )
}
function Vote({ item, user, toggle, detail }: { item: Idea; user: Member; toggle: Reader["toggle"]; detail?: boolean }) {
  const voted = item.votes.includes(user)
  return (
    <button
      data-testid={detail ? "detail-vote" : undefined}
      className={"reaction" + (voted ? " chosen" : "")}
      aria-pressed={voted}
      aria-label={(voted ? "取消投票" : "投票") + " · " + item.title}
      onClick={() => toggle(item.id)}
    >
      <Icon name="vote" size={17} />
      {detail && (voted ? "已投票 " : "投票 ")}
      {item.votes.length}
    </button>
  )
}

export function Feed({ ideas, user, open, toggle, view, compose }: FeedProps) {
  const [query, search] = useState("")
  const [tab, filter] = useState("全部")
  const mine = view === "我的点子",
    road = view === "路线图"
  const posts = ideas.filter((i) => (mine ? i.author === user : road ? i.status === "planned" : true))
  const filtered = posts.filter(
    (i) =>
      (tab === "全部" ||
        (tab === "只看视频" && i.url) ||
        (tab === "待评审" && i.status === "open") ||
        (tab === "已征用" && i.status === "planned") ||
        (tab === "未采纳" && i.status === "declined")) &&
      [i.title, i.author, i.category, i.reason].join(" ").toLowerCase().includes(query.trim().toLowerCase())
  )
  return (
    <>
      {mine ? (
        <div className="summary card">
          <div className="row between">
            <h1>我的点子</h1>
            <button className="btn primary" onClick={() => compose("video")}>
              <Icon name="video" />
              视频投稿
            </button>
          </div>
          <div className="stats">
            {[
              [posts.length, "投稿总数"],
              [posts.reduce((s, i) => s + i.votes.filter((v) => v !== user).length, 0), "收到的赞"],
              [posts.reduce((s, i) => s + i.comments.length, 0), "评论总数"],
              [posts.filter((i) => i.status === "planned").length, "已征用"],
            ].map(([n, label]) => (
              <div key={label}>
                <b>{n}</b>
                {label}
              </div>
            ))}
          </div>
        </div>
      ) : road ? (
        <div className="heading">
          <h1>路线图</h1>
          <p>已征用的点子进入计划，点开可以查看原帖和评审意见。</p>
        </div>
      ) : (
        <div className="hero">
          <Plane />
          <h1>灵感广场</h1>
          <p>分享好视频，让灵感成为团队的下一个选题。</p>
          <div className="row">
            <button className="btn primary" onClick={() => compose("video")}>
              <Icon name="video" />
              视频投稿
            </button>
            <button className="btn" onClick={() => compose("text")}>
              <Icon name="edit" size={17} />
              写点子
            </button>
          </div>
        </div>
      )}
      <div className="toolbar row between">
        {road ? (
          <h2>计划中 · {posts.length}</h2>
        ) : (
          <div className="tabs row">
            {["全部", mine ? "未采纳" : "只看视频", "待评审", "已征用"].map((label) => (
              <button key={label} aria-pressed={tab === label} onClick={() => filter(label)}>
                {label}
              </button>
            ))}
          </div>
        )}
        <label className="search">
          <Icon name="search" />
          <input type="search" aria-label="搜索点子" placeholder="搜索点子" value={query} onChange={(e) => search(e.target.value)} />
        </label>
      </div>
      <div className="stack feed">
        {filtered.map((item) => (
          <article className="card post" key={item.id}>
            <Byline item={item} />
            <button className="post-content" onClick={() => open(item.id)}>
              <div className="copy">
                <h2>{item.title}</h2>
                <p>{item.reason}</p>
              </div>
              <div className="thumb">
                <Cover id={item.id} />
                {item.url && (
                  <span>
                    <Icon name="video" size={14} /> 视频
                  </span>
                )}
              </div>
            </button>
            {(mine || road) && <Reply item={item} />}
            <div className="row post-foot">
              <span className="tag" data-category={item.category}>
                {item.category}
              </span>
              {item.url && (
                <span className="host">
                  <Icon name="link" size={14} />
                  {new URL(item.url).hostname}
                </span>
              )}
              <span className="push" />
              <Vote item={item} user={user} toggle={toggle} />
              <button className="reaction" onClick={() => open(item.id)} aria-label={"查看评论 · " + item.title}>
                <Icon name="comment" size={17} />
                {item.comments.length}
              </button>
            </div>
          </article>
        ))}
        {!filtered.length && <div className="empty card">{!posts.length ? "还没有符合条件的点子。" : "没有匹配的点子，试试其他关键词或分类。"}</div>}
      </div>
    </>
  )
}

export function Details({
  item,
  user,
  toggle,
  add,
  decide,
}: {
  item: Idea
  user: Member
  toggle: Reader["toggle"]
  add: (value: string) => void
  decide?: (approve: boolean) => void
}) {
  const [message, set] = useState("")
  return (
    <div className="stack">
      <article className="card details stack">
        <Byline item={item} />
        <h1>{item.title}</h1>
        <div className="row">
          <span className="tag">{item.category}</span>
          <small>点子 #{item.id}</small>
        </div>
        {item.url && (
          <div className="video-info row">
            <div className="thumb">
              <Cover id={item.id} />
            </div>
            <div>
              <b className="row">
                <Icon name="video" /> {new URL(item.url).hostname}
              </b>
              <p>
                {item.audience || "不限对象"} · {item.feasibility}
              </p>
              <details>
                <summary>查看链接 · 离线不播放</summary>
                <small>{item.url}</small>
              </details>
            </div>
          </div>
        )}
        <p className="prose">{item.reason}</p>
        <Reply item={item} />
        <div className="row wrap">
          <Vote item={item} user={user} toggle={toggle} detail />
          <span className="row">
            <Icon name="comment" />
            {item.comments.length} 条评论
          </span>
          {decide && item.status === "open" && (
            <div className="row push">
              <button className="btn" onClick={() => decide(false)}>
                不采纳
              </button>
              <button className="btn primary" data-testid="adopt" onClick={() => decide(true)}>
                <Icon name="check" />
                征用
              </button>
            </div>
          )}
        </div>
      </article>
      <section className="card details stack">
        <h2>评论 · {item.comments.length}</h2>
        {item.comments.map((c, index) => (
          <div className="comment" key={index}>
            <Avatar name={c.author} />
            <div>
              <b>{c.author}</b>
              <p>{c.text}</p>
            </div>
          </div>
        ))}
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            if (message.trim()) {
              add(message)
              set("")
            }
          }}
        >
          <textarea
            data-testid="comment-text"
            rows={2}
            placeholder="补充一个想法，或给同事一点建议…"
            aria-label="评论"
            maxLength={500}
            value={message}
            onChange={(e) => set(e.target.value)}
          />
          <div className="row between">
            <button
              type="button"
              className="link"
              onClick={() => set(item.title === example.title ? "同样的机位看对比很清楚，建议用磨砂杯试拍。" : "这个角度很有意思，可以先挑一个场景试试。")}
            >
              填入示例评论
            </button>
            <button className="btn primary" data-testid="send-comment" disabled={!message.trim()}>
              发表评论
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

export function Decision({ item, approve, close, confirm }: { item: Idea; approve: boolean; close: () => void; confirm: (text: string) => void }) {
  const [text, set] = useState("")
  return (
    <Dialog title={approve ? "征用这条点子？" : "不采纳这条点子？"} close={close}>
      <div className="stack">
        <b>{item.title}</b>
        <label>
          {approve ? "评审意见（选填）" : "未采纳理由（必填）"}
          <textarea
            data-testid="reply"
            rows={4}
            maxLength={500}
            value={text}
            onChange={(e) => set(e.target.value)}
            placeholder="回复会显示在原帖和投稿人的点子列表里。"
          />
        </label>
        <button
          className="link"
          onClick={() =>
            set(
              approve
                ? item.title === example.title
                  ? "进入下周选题池，先拍一组同机位的光影对比。"
                  : "进入下周选题池，先做一组对比。"
                : "本期已有相近选题，建议补充新的对比角度。"
            )
          }
        >
          填入示例回复
        </button>
        <p>{approve ? "确认后进入路线图的「计划中」，按试点规则记分。" : "确认后保留原帖和回复，不发放积分。"}</p>
        <div className="row end">
          <button className="btn" onClick={close}>
            取消
          </button>
          <button className="btn primary" data-testid="confirm-review" disabled={!approve && !text.trim()} onClick={() => confirm(text)}>
            {approve ? "确认征用" : "确认不采纳"}
          </button>
        </div>
      </div>
    </Dialog>
  )
}
