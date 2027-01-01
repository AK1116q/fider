import React, { useState } from "react"
import { RewardArt, RewardID } from "../../public/pages/Rewards/RewardArt"
import { catalog, Reward } from "../../public/pages/Rewards/catalog"
import { Idea, ledger, ranking, score, Member } from "./model"
import { Avatar, Icon, Dialog } from "./ui"

interface Props {
  ideas: Idea[]
  user: Member
}

export function Board({ ideas, user, more }: Props & { more?: () => void }) {
  return (
    <section className={"card board " + (more ? "compact" : "")}>
      <div className="row between">
        <h2 className="row">
          <Icon name="award" size={22} />
          本月排行榜
        </h2>
        {more && (
          <button className="row link" onClick={more}>
            全部
            <Icon name="arrow" size={15} />
          </button>
        )}
      </div>
      {ranking(ideas)
        .slice(0, more ? 3 : undefined)
        .map(({ member, rank, points }) => (
          <div key={member} className="row ranking">
            <em data-place={rank}>{rank}</em>
            <Avatar name={member} />
            <b>{member}</b>
            {user === member && <span className="me">我</span>}
            <strong className="push">{points} 分</strong>
          </div>
        ))}
    </section>
  )
}

export function Points({ ideas, user, open }: Props & { open: (id: number) => void }) {
  const [expanded, toggle] = useState(false)
  const entries = ledger(ideas, user)
  return (
    <div className="stack">
      <div className="heading">
        <h1>排行榜</h1>
        <p>本月积分按投稿和征用奖励合计，同分并列。</p>
      </div>
      <section className="card balance">
        <div className="row between">
          <div>
            {user} · 本月积分<h1>{score(ideas, user)} 分</h1>
          </div>
          <button className="btn" aria-expanded={expanded} data-testid="ledger" onClick={() => toggle(!expanded)}>
            {expanded ? "收起明细" : "我的积分明细"}
            <Icon name="down" />
          </button>
        </div>
        {expanded && (
          <div>
            {entries.map((e) => (
              <button key={e.id + e.label} onClick={() => open(e.id)} className="row entry">
                <span>
                  {e.label} · #{e.id}
                </span>
                <span>{e.title}</span>
                <b className="push">+{e.points}</b>
              </button>
            ))}
            {!entries.length && <p>本月暂无积分记录。</p>}
          </div>
        )}
      </section>
      <Board user={user} ideas={ideas} />
      <div className="card details stack">
        <h2>试点积分规则</h2>
        <p>本次演示中，点子被征用时记有效提交 10 分、征用 50 分。每人每天最多获得 3 次提交奖励，超出后仍可获得征用分。投票和评论不计分。</p>
      </div>
    </div>
  )
}

export function Shop({ balance, wishes, toggle }: { balance: number; wishes: RewardID[]; toggle: (id: RewardID) => void }) {
  const [item, select] = useState<Reward>()
  const [quantity, change] = useState(1)
  const [saved, filter] = useState(false)
  const cost = (item?.price || 0) * quantity
  return (
    <>
      <div className="heading">
        <h1>
          积分商城 <span className="tag">预览</span>
        </h1>
        <p>奖品和分值均为示例，预算待定。试算不会扣分或生成订单。</p>
      </div>
      <div className="toolbar row between">
        <div className="tabs row">
          <button aria-pressed={!saved} onClick={() => filter(false)}>
            全部奖品
          </button>
          <button aria-pressed={saved} onClick={() => filter(true)}>
            心愿单 · {wishes.length}
          </button>
        </div>
        <b>本月 {balance} 分</b>
      </div>
      <div className="goods">
        {catalog
          .filter((r) => !saved || wishes.includes(r.id))
          .map((r) => (
            <div className="card product" key={r.id}>
              <div className="art" style={{ background: r.color }}>
                <RewardArt id={r.id} />
                <button aria-pressed={wishes.includes(r.id)} aria-label={"心愿单 · " + r.name} onClick={() => toggle(r.id)}>
                  {wishes.includes(r.id) ? "♥" : "♡"}
                </button>
              </div>
              <h2>{r.name}</h2>
              <p>{r.description}</p>
              <div className="row between">
                <b>{r.price} 分</b>
                <button
                  className="btn soft"
                  data-testid={r.id}
                  onClick={() => {
                    change(1)
                    select(r)
                  }}
                >
                  兑换试算
                </button>
              </div>
            </div>
          ))}
      </div>
      {saved && !wishes.length && <div className="empty card">点奖品上的爱心，加入本次演示的心愿单。</div>}
      {item && (
        <Dialog title="兑换试算" close={() => select(undefined)}>
          <div className="stack">
            <div className="art" style={{ background: item.color }}>
              <RewardArt id={item.id} />
            </div>
            <h2>{item.name}</h2>
            <div className="row">
              {item.price} 分 / 件{" "}
              <button className="push btn" aria-label="减少数量" disabled={quantity <= 1} onClick={() => change(quantity - 1)}>
                −
              </button>
              <b>{quantity}</b>
              <button data-testid="increase" className="btn" aria-label="增加数量" disabled={quantity >= 99} onClick={() => change(quantity + 1)}>
                +
              </button>
            </div>
            <div className="sample" aria-live="polite">
              <b>预计需要 {cost} 分</b>
              <p>
                按本月 {balance} 分试算，{balance >= cost ? "还剩 " + (balance - cost) : "还差 " + (cost - balance)} 分。
              </p>
            </div>
            <p>仅供试算，不扣分、不会生成订单。</p>
            <button className="btn primary" onClick={() => select(undefined)}>
              完成试算
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}
