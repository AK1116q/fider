export const feasibilityOptions = ["待评估", "容易复刻", "需要调整", "仅供参考"]

export interface VideoSubmission {
  url: string
  audience: string
  feasibility: string
  reason: string
}

// Keep validation local. The server-side renderer doesn't provide the browser URL API.
export function videoUrl(value: string): string | undefined {
  if (typeof URL === "undefined" || !/^https?:\/\/[^/]/i.test(value) || /[\s\\<>"\p{Cc}]/u.test(value)) return
  try {
    const url = new URL(value)
    if (!url.hostname || url.username || url.password) return
    // Keep parentheses in paths and queries from closing the Markdown link early.
    return url.href.replace(/\(/g, "%28").replace(/\)/g, "%29")
  } catch {
    return
  }
}

export function extractVideoUrl(text: string): string | undefined {
  const match = text.match(/https?:\/\/[^\s<>"'，。！？；、【】「」“”（）]+/i)
  if (!match) return
  let link = match[0].replace(/[.,!;:\]]+$/, "")
  if (!link.includes("(")) link = link.replace(/\)+$/, "")
  return videoUrl(link)
}

// A regular Markdown post stays readable in Fider, emails and API clients.
export function formatVideoSubmission({ url, audience, feasibility, reason }: VideoSubmission): string {
  const lines = ["视频链接：[" + new URL(url).hostname + "](" + url + ")"]
  const target = audience.replace(/[\r\n]+/g, " ").trim()
  if (target) lines.push("适用对象：" + target.replace(/[\\[\]*_~!]/g, "\\$&"))
  lines.push("复刻难度：" + feasibility)
  return lines.join("  \n") + "\n\n" + reason
}

export function parseVideoSubmission(description: string): VideoSubmission | undefined {
  const header = /^视频链接：\[.+?\]\((https?:\/\/[^\s)]+)\) *\r?\n(?:适用对象：(.+)\r?\n)?复刻难度：(.+)\r?\n\r?\n/.exec(description)
  if (!header || !feasibilityOptions.includes(header[3])) return
  const url = videoUrl(header[1])
  if (!url) return
  const audience = (header[2] || "").trim().replace(/\\([\\[\]*_~!])/g, "$1")
  return { url, audience, feasibility: header[3], reason: description.slice(header[0].length) }
}
