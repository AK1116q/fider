import React, { useEffect, useRef, useState } from "react"
import { useFider } from "@fider/hooks"
import { RewardArt, RewardID } from "./RewardArt"
import "./Rewards.page.scss"

interface Reward {
  id: RewardID
  name: string
  category: string
  price: number
  description: string
  color: string
}

// Illustrative catalog only. No inventory, orders or balance mutations.
const catalog: Reward[] = [
  { id: "cookie", name: "海盐巧克力曲奇", category: "零食饮品", price: 60, description: "独立小包装，一袋 6 枚", color: "#ffeedb" },
  { id: "book", name: "摄影构图入门", category: "图书文具", price: 180, description: "从取景到光影的图解手册，一本", color: "#e5efff" },
  { id: "stand", name: "折叠手机支架", category: "办公好物", price: 120, description: "角度可调，适合桌面拍摄和看样片", color: "#dff4e9" },
  { id: "coffee", name: "挂耳咖啡组合", category: "零食饮品", price: 90, description: "三种风味，独立包装共 5 包", color: "#fae7df" },
  { id: "notes", name: "灵感手账套装", category: "图书文具", price: 100, description: "A5 点阵笔记本和一支铅笔", color: "#f0e8ff" },
  { id: "mouse", name: "静音无线鼠标", category: "办公好物", price: 300, description: "轻巧便携，适合日常办公", color: "#e3f2fa" },
]
const filters = ["全部", ...new Set(catalog.map((r) => r.category)), "我的心愿单"]

function Heart({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">
      <path
        d="M12 21C9 18 2 14 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 6-7 10-10 13Z"
        stroke="currentColor"
        fill={filled ? "currentColor" : "none"}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export default function Rewards({ season, score }: { season: string; score: number | null }) {
  const { session } = useFider()
  const key = `reward-wishes:${session.tenant.id}:${session.user.id}`
  const [wishes, setWishes] = useState<RewardID[]>([])
  const [localOnly, setLocalOnly] = useState(false)
  const [filter, setFilter] = useState(filters[0])
  const [selected, setSelected] = useState<Reward>()
  const [quantity, setQuantity] = useState(1)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "[]")
      setWishes(catalog.filter((r) => Array.isArray(saved) && saved.includes(r.id)).map((r) => r.id))
    } catch {
      setLocalOnly(true)
    }
  }, [key])

  function toggle(id: RewardID) {
    const next = wishes.includes(id) ? wishes.filter((w) => w !== id) : [...wishes, id]
    setWishes(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      setLocalOnly(true)
    }
  }

  const visible = catalog.filter((r) => filter === "全部" || r.category === filter || (filter === "我的心愿单" && wishes.includes(r.id)))
  const cost = (selected?.price ?? 0) * quantity

  return (
    <div id="p-rewards" className="container page">
      <div className="reward-intro">
        <div>
          <h1>
            积分商城 <span>预览版</span>
          </h1>
          <p>奖品与分值均为示例，预算待定。可收藏、试算，暂不开放兑换。</p>
        </div>
        <a href="/leaderboard" className="score-box">
          <span>{season.replace("-", " 年 ")} 月 · 我的赛季积分</span>
          <strong>{score === null ? "暂不可用" : score + " 分"}</strong>
          <span>查看明细 →</span>
        </a>
      </div>
      <div className="reward-tabs" role="group" aria-label="奖品分类">
        {filters.map((f) => (
          <button key={f} className={filter === f ? "reward-tab--active" : undefined} onClick={() => setFilter(f)} aria-pressed={filter === f}>
            {f === "我的心愿单" && <Heart filled={false} />}
            {f}
            {f === "我的心愿单" && ` (${wishes.length})`}
          </button>
        ))}
      </div>
      <div className="reward-grid">
        {visible.map((r) => {
          const saved = wishes.includes(r.id)
          return (
            <article key={r.id}>
              <div className="reward-image" style={{ background: r.color }}>
                <RewardArt id={r.id} />
                <button
                  className={saved ? "wish wish--saved" : "wish"}
                  aria-label={`${saved ? "移出心愿单" : "加入心愿单"} · ${r.name}`}
                  aria-pressed={saved}
                  onClick={() => toggle(r.id)}
                >
                  <Heart filled={saved} />
                </button>
              </div>
              <div className="reward-info">
                <h2>{r.name}</h2>
                <p>{r.description}</p>
                <div className="reward-price">
                  <strong>
                    {r.price} <small>积分</small>
                  </strong>
                  <button
                    onClick={() => {
                      setSelected(r)
                      setQuantity(1)
                      dialog.current?.showModal()
                    }}
                    aria-label={`试算 · ${r.name}`}
                  >
                    兑换试算
                  </button>
                </div>
              </div>
            </article>
          )
        })}
      </div>
      {!visible.length && (
        <div className="reward-empty">
          心愿单还是空的，点击奖品右上角的爱心即可收藏。<button onClick={() => setFilter("全部")}>查看全部奖品</button>
        </div>
      )}
      <p className="reward-note" role="status">
        {localOnly ? "当前浏览器无法保存心愿单，离开页面后将清空。" : "心愿单仅保存在当前浏览器，不会提交兑换申请。"}
      </p>
      <dialog ref={dialog} aria-labelledby="calc-title" onClose={() => setSelected(undefined)}>
        <div className="reward-price">
          <h2 id="calc-title">兑换试算</h2>
          <button aria-label="关闭" onClick={() => dialog.current?.close()}>
            ×
          </button>
        </div>
        {selected && (
          <>
            <div className="reward-image" style={{ background: selected.color }}>
              <RewardArt id={selected.id} />
            </div>
            <h2>{selected.name}</h2>
            <div className="quantity">
              <span>{selected.price} 积分 / 件</span>
              <button aria-label="减少数量" disabled={quantity <= 1} onClick={() => setQuantity(quantity - 1)}>
                −
              </button>
              <b>{quantity}</b>
              <button aria-label="增加数量" disabled={quantity >= 99} onClick={() => setQuantity(quantity + 1)}>
                +
              </button>
            </div>
            <div className="estimate" aria-live="polite">
              <strong>预计需要 {cost} 积分</strong>
              <p>
                {score === null
                  ? "暂时无法读取赛季积分"
                  : score >= cost
                    ? `按本月 ${score} 分试算，还剩 ${score - cost} 分。`
                    : `按本月 ${score} 分试算，还差 ${cost - score} 分。`}
              </p>
            </div>
            <p>仅供参考。赛季积分与可兑换余额的关系待定，本次试算不会扣分或生成订单。</p>
          </>
        )}
      </dialog>
    </div>
  )
}
