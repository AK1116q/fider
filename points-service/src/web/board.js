import { avatar } from "./avatar.js"

const $ = (id) => document.getElementById(id)
const icon = (id) => `<svg aria-hidden="true"><use href="#${id}"/></svg>`
const fmt = (n) => n.toLocaleString("zh-CN")
const month = (season) => season.replace("-", " 年 ") + " 月"
const labels = { submit: "有效提交", adopted: "征用", published_author: "发布 · 提议人", published_executor: "发布 · 执行人" }
let board
let credential = ""
let active
let loading = false
let noticeTimer

function face(m) {
  return avatar(m.userId, board.mode === "demo")
}

function renderPodium() {
  const members = board.members
  // Only award the three podium positions when all three ranks are unambiguous.
  const show = members[2]?.rank === 3 && members[1].rank === 2 && members[3]?.rank !== 3 && members[2].total > 0
  $("podium").hidden = !show
  $("podium").replaceChildren()
  if (!show) return
  for (const m of members.slice(0, 3)) {
    const button = document.createElement("button")
    button.className = "winner place" + m.rank
    button.innerHTML = `${face(m)}<strong></strong><span>${fmt(m.total)} <small>分</small></span>
      <b aria-label="第 ${m.rank} 名">${m.rank}</b>`
    button.querySelector("strong").textContent = m.name
    button.onclick = () => showDetails(m)
    $("podium").append(button)
  }
}

function renderRows() {
  const query = $("filter").value.trim()
  const matches = board.members.filter((m) =>
    m.name.includes(query) || String(m.userId) === query || "#" + m.userId === query)
  $("count").textContent = matches.length
  $("empty").hidden = matches.length > 0
  $("empty").textContent = board.members.length ? "没有找到匹配的成员，请换个关键词。" : "这个月还没有积分记录。试试切换赛季或查看演示数据。"
  $("rows").replaceChildren()
  for (const m of matches) {
    const row = document.createElement("button")
    row.className = "grid row"
    const badge = m.rank <= 3 && m.total > 0 ? "medal place" + m.rank : ""
    row.innerHTML = `<span><b class="${badge}" aria-label="第 ${m.rank} 名">${m.rank}</b></span>
      <span class="member">${face(m)}<strong></strong></span>
      <span class="metric"><span class="sr">提交分</span>${fmt(m.submit)}</span>
      <span class="metric"><span class="sr">征用分</span>${fmt(m.adopted)}</span>
      <span class="metric"><span class="sr">发布分</span>${fmt(m.published)}</span>
      <span class="total"><span>${fmt(m.total)}</span><progress aria-hidden="true" max="${board.members[0].total || 1}" value="${m.total}"></progress></span>
      ${icon("right")}`
    row.querySelector("strong").textContent = m.name
    row.onclick = () => showDetails(m)
    $("rows").append(row)
  }
}

function showDetails(m) {
  active = m
  $("profile").innerHTML = `<div class="identity">${face(m)}<div><h3></h3>
    <span>${$("mode").textContent} · ${month(board.season)} · 第 ${m.rank} 名</span></div></div>
    <div class="score"><div>赛季积分<strong>${fmt(m.total)}</strong></div>
    <div>提交分<b>${fmt(m.submit)}</b></div><div>征用分<b>${fmt(m.adopted)}</b></div><div>发布分<b>${fmt(m.published)}</b></div></div>`
  $("profile").querySelector("h3").textContent = m.name
  $("kind").value = "all"
  renderEntries()
  $("detail").showModal()
  $("detail").scrollTop = 0
}

function renderEntries() {
  const kind = $("kind").value
  const list = $("events")
  list.replaceChildren()
  for (const e of active.entries) {
    if (kind !== "all" && !(kind === "reversal" ? e.reverses : e.kind.startsWith(kind))) continue
    const row = document.createElement("article")
    const reason = { deleted: "删帖冲正", duplicate: "重复投稿冲正" }[e.reason] ?? "冲正"
    const description = e.reverses ? reason + " · " + labels[e.kind] : labels[e.kind]
    row.innerHTML = `<div><strong>${description}</strong><b class="${e.reverses ? "minus" : ""}">${e.points > 0 ? "+" : ""}${e.points}</b></div>
      <p></p><span>${e.day} · 流水 #${e.id}${e.reverses ? " · 对应原流水 #" + e.reverses : ""}</span>`
    row.querySelector("p").textContent = "点子 #" + e.postNumber + (e.title ? "　" + e.title : "")
    list.append(row)
  }
  if (!list.childElementCount) list.textContent = "该分类暂无记录"
}

function render() {
  const { mode, members, season, seasons, policy: p } = board
  $("mode").textContent = mode === "demo" ? "演示数据" : "本机账本"
  $("season").replaceChildren(...seasons.map((s) => new Option(month(s), s)))
  $("season").value = season
  $("summary").innerHTML = `${icon("people")}${fmt(members.length)} 位成员<span></span>
    ${icon("bolt")}${fmt(members.reduce((n, m) => n + m.total, 0))} 总积分`
  const author = Math.floor(p.publication * p.authorPercent / 100)
  $("policy").innerHTML = `<h3>有效提交　+${p.submission} 分</h3><p>首次通过初审或直接征用时计分，每人每天最多 ${p.dailyLimit} 条。</p>
    <h3>首次征用　+${p.adoption} 分</h3><p>奖励提议人，重复通知不会重复计分。</p>
    <h3>确认发布　+${p.publication} 分</h3><p>征用、完成及发布凭证齐全后，提议人获得 ${author} 分，执行人获得 ${p.publication - author} 分。</p>`
  renderPodium()
  renderRows()
  $("panel").hidden = false
}

async function load(mode, season, token, refresh = false) {
  if (loading) return
  loading = true
  $("panel").inert = $("podium").inert = true
  const controls = [$("source"), $("season"), $("refresh"), $("rules"), $("sample"), $("access").querySelector("button")]
  controls.forEach((c) => c.disabled = true)
  clearTimeout(noticeTimer)
  $("notice").hidden = $("authError").hidden = true
  const params = new URLSearchParams({ mode })
  if (season) params.set("season", season)
  try {
    const response = await fetch("/api/leaderboard?" + params, {
      headers: token ? { Authorization: "Bearer " + token } : {},
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) throw new Error(String(response.status))
    const data = await response.json()
    if (mode === "live" && !refresh && !season && !$("switcher").open) return
    board = data
    credential = token
    if (!refresh) $("filter").value = ""
    if ($("switcher").open) $("switcher").close()
    render()
    if (refresh) {
      $("notice").textContent = "榜单已刷新"
      $("notice").hidden = false
      noticeTimer = setTimeout(() => $("notice").hidden = true, 2000)
    }
  } catch (error) {
    const target = $("switcher").open ? $("authError") : $("notice")
    target.textContent = error.message === "401" ? "只读令牌无效或未配置，请检查本机配置。" : "读取失败，请检查积分服务后重试。"
    target.hidden = false
    if (board) $("season").value = board.season
    else $("summary").textContent = "暂无数据"
  } finally {
    $("panel").inert = $("podium").inert = false
    controls.forEach((c) => c.disabled = false)
    $("season").disabled = $("rules").disabled = !board
    loading = false
  }
}

$("refresh").onclick = () => load(board?.mode ?? "demo", board?.season, credential, true)
$("season").onchange = () => load(board.mode, $("season").value, credential)
$("filter").oninput = renderRows
$("kind").onchange = renderEntries
$("rules").onclick = () => $("help").showModal()
$("source").onclick = () => $("switcher").showModal()
$("sample").onclick = () => {
  // Drop the credential and live entries even if the demo request fails.
  credential = ""
  board = null
  for (const id of ["rows", "podium", "season", "summary", "count", "policy"]) $(id).replaceChildren()
  $("panel").hidden = $("podium").hidden = true
  $("filter").value = ""
  $("mode").textContent = "演示数据"
  $("switcher").close()
  load("demo", null, "")
}
$("access").onsubmit = (event) => {
  event.preventDefault()
  load("live", null, $("secret").value.trim())
  $("secret").value = ""
}
$("switcher").onclose = () => {
  $("secret").value = ""
  $("authError").hidden = true
}
$("detail").onclose = () => {
  active = null
  $("profile").replaceChildren()
  $("events").replaceChildren()
}
for (const dialog of document.querySelectorAll("dialog")) {
  dialog.querySelector(".close").onclick = () => dialog.close()
  dialog.onclick = (event) => {
    const r = dialog.getBoundingClientRect()
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close()
  }
}

load("demo", null, "")
