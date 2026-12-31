import React, { useState } from "react"
import { useFider } from "@fider/hooks"
import "./Leaderboard.page.scss"

const labels = { submit: "提交", adopted: "征用", published_author: "发布 · 提议人", published_executor: "发布 · 执行人" }

interface Entry {
  id: string
  day: string
  postNumber: number
  points: number
  kind: keyof typeof labels
  reverses?: string
  reason?: string
}

interface Member {
  userId: number
  name: string
  rank: number
  total: number
  submit: number
  adopted: number
  published: number
  entries?: Entry[]
}

interface Props {
  season: string
  seasons: string[]
  members: Member[]
  unavailable?: boolean
}

const MyPoints = ({ member }: { member?: Member }) => {
  const [filter, setFilter] = useState("")
  const entries = member?.entries?.filter((e) => (filter === "reverse" ? e.reverses : e.kind.startsWith(filter)))
  return (
    <details className="my-points">
      <summary>
        我的积分 <strong>{member?.total ?? 0} 分</strong>
        <span>{member ? `第 ${member.rank} 名` : "暂无排名"} · 查看明细</span>
      </summary>
      <div className="entries">
        <select aria-label="筛选我的流水" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">全部记录</option>
          <option value="submit">提交分</option>
          <option value="adopted">征用分</option>
          <option value="published">发布分</option>
          <option value="reverse">仅看冲正</option>
        </select>
        {!entries?.length && <p>暂无符合条件的积分记录。</p>}
        {entries?.map((e) => (
          <div className="entry" key={e.id}>
            <div>
              {e.reverses && (e.reason === "duplicate" ? "重复投稿冲正 · " : "删帖冲正 · ")}
              {labels[e.kind]} · 点子 #{e.postNumber}
              <small>
                {e.day} · 流水 #{e.id}
                {e.reverses && ` · 原流水 #${e.reverses}`}
              </small>
            </div>
            <strong>
              {e.points > 0 && "+"}
              {e.points}
            </strong>
          </div>
        ))}
      </div>
    </details>
  )
}

export default function Leaderboard({ members, seasons, season, unavailable }: Props) {
  const fider = useFider()
  const [search, setSearch] = useState("")
  if (unavailable) {
    return (
      <div className="container page" id="p-leaderboard">
        <h1>暂时无法读取本站积分</h1>
        <p>请检查积分服务连接或所选月份。</p>
        <a href="/leaderboard">重试最新赛季</a> · <a href="/">返回首页</a>
      </div>
    )
  }
  const me = fider.session.user.id
  const visible = members.filter((m) => m.name.toLowerCase().includes(search.trim().toLowerCase()))
  return (
    <div className="container page" id="p-leaderboard">
      <div className="heading">
        <div>
          <h1>赛季排行榜</h1>
          <p>
            本站积分 · {members.length} 位成员 · 共 {members.reduce((n, m) => n + m.total, 0)} 分
          </p>
        </div>
        <div>
          <select aria-label="选择赛季" value={season} onChange={(e) => window.location.assign("/leaderboard?season=" + encodeURIComponent(e.target.value))}>
            {seasons.map((s) => (
              <option key={s} value={s}>
                {s.replace("-", " 年 ")} 月
              </option>
            ))}
          </select>
          <button onClick={() => window.location.reload()}>刷新</button>
        </div>
      </div>
      <MyPoints member={members.find((m) => m.userId === me)} />
      {members.length === 0 ? (
        <div className="empty">
          <h2>本月还没有积分记录</h2>
          <p>点子通过初审或被征用后，积分会出现在这里。</p>
          <a href="/">返回首页投稿 →</a>
        </div>
      ) : (
        <section>
          <div className="heading">
            <h2>成员排名</h2>
            <input type="search" aria-label="搜索成员" placeholder="搜索成员" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <table>
            <thead>
              <tr>
                <th>排名</th>
                <th>成员</th>
                <th>提交</th>
                <th>征用</th>
                <th>发布</th>
                <th>总分</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((m) => (
                <tr key={m.userId} className={m.userId === me ? "own" : ""}>
                  <td>
                    <span data-medal={m.total > 0 && m.rank <= 3 ? m.rank : undefined}>{m.rank}</span>
                  </td>
                  <td>
                    {m.name}
                    {m.userId === me && "（我）"}
                  </td>
                  <td>{m.submit}</td>
                  <td>{m.adopted}</td>
                  <td>{m.published}</td>
                  <td>
                    <strong>{m.total}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!visible.length && <p className="empty">没有找到该成员</p>}
        </section>
      )}
      <p className="note">按北京时间自然月统计，同分并列。扣回记录归入原赛季，仅本人可见个人流水。</p>
    </div>
  )
}
