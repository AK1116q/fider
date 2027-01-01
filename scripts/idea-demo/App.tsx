import React, { useState } from "react"
import { createRoot } from "react-dom/client"
import type { RewardID } from "../../public/pages/Rewards/RewardArt"
import { Idea, Member, Draft, initialIdeas, submit, vote, review, comment, score } from "./model"
import { Avatar, Icon, Dialog, Logo, roles } from "./ui"
import { Feed, Details, Compose, Mode, Decision } from "./Ideas"
import { Board, Points, Shop } from "./Points"

const pages = ["灵感广场", "我的点子", "路线图", "排行榜", "积分商城", "评审工作台"] as const
type Page = (typeof pages)[number]
type Modal = Mode | "reset" | "roles" | "approve" | "decline"
type Scene = "start" | "posted" | "discuss" | "review" | "reviewed" | "progress" | "score" | "shop"
const phases: Record<Scene, number> = { start: 0, posted: 1, discuss: 1, review: 2, reviewed: 3, progress: 3, score: 4, shop: 5 }

function Guide({
  scene,
  author,
  peer,
  next,
  reset,
  atReview,
}: {
  scene: Scene
  author: Member
  peer: Member
  next: () => void
  reset: () => void
  atReview: boolean
}) {
  const steps = [
    ["分享灵感", author + " 提交一个视频选题"],
    ["同事互动", peer + " 投票并补充建议"],
    ["评审征用", "林晓 筛选并回复投稿"],
    ["查看进展", author + " 收到评审反馈"],
    ["核对积分", "查看排行榜和奖励明细"],
    ["商城试算", "用积分试算示例奖品"],
  ]
  const actions: Record<Scene, string> = {
    start: "开始演示",
    posted: "切换到" + peer + "，去互动",
    discuss: "切换到林晓，去评审",
    review: atReview ? "填写征用意见" : "回到本次投稿",
    reviewed: "回到" + author + "，看结果",
    progress: "核对积分",
    score: "去商城试算",
    shop: "重新演示",
  }
  const index = phases[scene]
  return (
    <section className="card guide">
      <div className="row between">
        <h2 className="row">
          <Icon name="compass" size={22} />
          演示向导
        </h2>
        <button className="row reset" data-testid="reset" onClick={reset}>
          <Icon name="reset" size={16} />
          重置
        </button>
      </div>
      <ol>
        {steps.map(([name, detail], i) => (
          <li key={name} aria-current={i === index ? "step" : undefined} className={i === index ? "current" : i < index ? "done" : ""}>
            <span>{i < index ? <Icon name="check" size={15} /> : i + 1}</span>
            <div>
              <b>{name}</b>
              <small>{detail}</small>
            </div>
          </li>
        ))}
      </ol>
      <button className="btn primary" data-testid={scene === "start" ? "start" : "guide-next"} onClick={next}>
        {actions[scene]}
        <Icon name="arrow" />
      </button>
      <small className="local-note">虚构数据，仅本页有效，刷新即重置</small>
    </section>
  )
}

function App({ reset }: { reset: () => void }) {
  const [ideas, save] = useState(initialIdeas)
  const [user, as] = useState<Member>("陈晨")
  const [page, setPage] = useState<Page>("灵感广场")
  const [modal, show] = useState<Modal>()
  const [selected, select] = useState<number>()
  const [focus, track] = useState<number>()
  const [scene, step] = useState<Scene>("start")
  const [wish, setWish] = useState<Partial<Record<Member, RewardID[]>>>({})
  const [videos, onlyVideo] = useState(false)
  const [message, notice] = useState("")
  const close = () => show(undefined)
  const current = ideas.find((i) => i.id === selected)
  const focusItem = ideas.find((i) => i.id === focus)
  const author = focusItem?.author || "陈晨"
  const peer = author === "苏晴" ? "周末" : "苏晴"
  const wishes = wish[user] || []
  const reviewing = page === "评审工作台" && user === "林晓"
  const queue = ideas.filter((i) => i.status === "open" && (!videos || i.url))

  function go(to: Page, id?: number, actor = user) {
    close()
    notice("")
    setPage(to)
    select(id)
    as(actor)
    onlyVideo(false)
    window.scrollTo(0, 0)
  }
  function send(draft: Draft) {
    const posts = submit(ideas, user, draft)
    if (posts === ideas) return
    const id = posts[0].id
    save(posts)
    track(id)
    step("posted")
    go("灵感广场", id)
    notice("投稿成功，等待评审。可以切换到同事视角，试试投票和评论。")
  }
  function confirm(item: Idea, text: string) {
    const adopted = modal === "approve"
    const updated = review(ideas, item.id, user, adopted ? "planned" : "declined", text)
    if (updated === ideas) return
    save(updated)
    track(item.id)
    step("reviewed")
    close()
    const delta = score(updated, item.author) - score(ideas, item.author)
    notice(adopted ? "已征用，进入计划中。" + item.author + " 获得 " + delta + " 分。" : "已标记为未采纳，投稿人可以看到反馈。")
    window.scrollTo(0, 0)
  }

  function next() {
    switch (scene) {
      case "start":
        go("灵感广场", undefined, "陈晨")
        show("sample")
        break
      case "posted":
        go("灵感广场", focus, peer)
        step("discuss")
        break
      case "discuss":
        go("评审工作台", focus, "林晓")
        step("review")
        break
      case "review":
        if (reviewing && selected === focus) show("approve")
        else go("评审工作台", focus, "林晓")
        break
      case "reviewed":
        go("我的点子", undefined, author)
        step("progress")
        break
      case "progress":
        go("排行榜", undefined, author)
        step("score")
        break
      case "score":
        go("积分商城", undefined, author)
        step("shop")
        break
      case "shop":
        show("reset")
        break
    }
  }

  const toggle = (id: number) => save(vote(ideas, id, user))
  const open = (id: number) => go(page, id)
  function discussion(item: Idea) {
    return (
      <Details
        item={item}
        key={item.id + user}
        user={user}
        toggle={toggle}
        add={(text) => save(comment(ideas, item.id, user, text))}
        decide={reviewing ? (yes) => show(yes ? "approve" : "decline") : undefined}
      />
    )
  }
  function content() {
    if (reviewing) {
      return (
        <div className="stack">
          <div className="heading">
            <h1>评审工作台</h1>
            <p>查看同事的推荐理由和讨论，再决定是否加入计划。</p>
          </div>
          <div className="row queue card">
            <b>待评审 · {queue.length}</b>
            <select
              aria-label="待评审点子"
              value={current?.status === "open" ? current.id : ""}
              onChange={(e) => {
                notice("")
                select(Number(e.target.value))
              }}
            >
              <option value="" disabled>
                {queue.length ? "选择一条投稿" : "暂无待评审投稿"}
              </option>
              {queue.map((i) => (
                <option key={i.id} value={i.id}>
                  #{i.id}　{i.title}
                </option>
              ))}
            </select>
            <label className="row">
              <input
                type="checkbox"
                checked={videos}
                onChange={(e) => {
                  onlyVideo(e.target.checked)
                  notice("")
                  select(ideas.find((i) => i.status === "open" && (!e.target.checked || i.url))?.id)
                }}
              />
              只看视频
            </label>
          </div>
          {current ? discussion(current) : <div className="card empty">暂无待评审投稿</div>}
        </div>
      )
    }
    if (current)
      return (
        <div className="stack">
          <button className="link row" onClick={() => go(page)}>
            <Icon name="back" />
            返回{page}
          </button>
          {discussion(current)}
        </div>
      )
    if (page === "排行榜") return <Points ideas={ideas} user={user} open={open} />
    if (page === "积分商城")
      return (
        <Shop
          balance={score(ideas, user)}
          wishes={wishes}
          toggle={(id) => setWish({ ...wish, [user]: wishes.includes(id) ? wishes.filter((w) => w !== id) : [...wishes, id] })}
        />
      )
    if (page !== "评审工作台") return <Feed key={page + user} user={user} view={page} ideas={ideas} open={open} toggle={toggle} compose={show} />
  }

  return (
    <>
      <header>
        <div className="shell bar row">
          <button className="brand row" aria-label="Idea Hub 首页" onClick={() => go("灵感广场")}>
            <Logo />
            Idea Hub
          </button>
          <span className="badge">离线演示</span>
          <nav className="row">
            {pages
              .filter((p) => p !== "评审工作台" || user === "林晓")
              .map((p) => (
                <button
                  key={p}
                  aria-current={page === p ? "page" : undefined}
                  onClick={() => go(p, p === "评审工作台" ? ideas.find((i) => i.status === "open")?.id : undefined)}
                >
                  {p}
                </button>
              ))}
          </nav>
          <button className="row push profile" aria-label={"切换身份，当前" + user} onClick={() => show("roles")}>
            <Avatar name={user} />
            <b>{user}</b>
            <span>{roles[user]}</span>
            <Icon name="down" size={15} />
          </button>
        </div>
      </header>
      <div className="shell layout">
        <main>
          {message && (
            <div className="notice row" role="status">
              <Icon name="check" />
              {message}
            </div>
          )}
          {content()}
        </main>
        <aside>
          <Guide scene={scene} author={author} peer={peer} next={next} reset={() => show("reset")} atReview={reviewing && selected === focus} />
          {page !== "排行榜" && <Board ideas={ideas} user={user} more={() => go("排行榜")} />}
        </aside>
      </div>

      {(modal === "sample" || modal === "video" || modal === "text") && <Compose mode={modal} close={close} send={send} />}
      {modal === "roles" && (
        <Dialog title="切换演示身份" close={close}>
          <div className="stack">
            <p>所有身份共用这一次演示的投稿与进度。选择评审可进入工作台。</p>
            {(Object.keys(roles) as Member[]).map((name) => (
              <button
                key={name}
                className="row role"
                aria-pressed={name === user}
                onClick={() => {
                  if (name === "林晓") go("评审工作台", ideas.find((i) => i.status === "open")?.id, name)
                  else go("灵感广场", current?.id, name)
                }}
              >
                <Avatar name={name} />
                <b>{name}</b>
                {roles[name]}
                {name === user && <Icon name="check" />}
              </button>
            ))}
          </div>
        </Dialog>
      )}
      {(modal === "approve" || modal === "decline") && current && reviewing && (
        <Decision item={current} approve={modal === "approve"} close={close} confirm={(reply) => confirm(current, reply)} />
      )}
      {modal === "reset" && (
        <Dialog title="重新开始演示？" close={close}>
          <div className="stack">
            <p>清除本页的临时操作，恢复最初的 6 条示例投稿和积分。不会影响本机站点。</p>
            <div className="row end">
              <button className="btn" onClick={close}>
                取消
              </button>
              <button className="btn primary" data-testid="confirm-reset" onClick={reset}>
                确认重置
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  )
}
// A fresh component tree also resets filters, pending form state and open dialogs.
function Session() {
  const [round, restart] = useState(0)
  return (
    <App
      key={round}
      reset={() => {
        restart(round + 1)
        window.scrollTo(0, 0)
      }}
    />
  )
}
createRoot(document.getElementById("root")!).render(<Session />)
