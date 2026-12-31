import { pathToFileURL } from "node:url"

const path = "/api/v1/tags"
const categories = [
  ["视频选题", "4361CA"],
  ["对标素材", "8958C2"],
  ["产品业务点子", "C76326"],
  ["流程提效", "138674"],
  ["客户洞察", "AC466A"],
]

// Only create missing public categories. Never modify visibility or overwrite existing tags.
export async function provisionCategories(request, apply = false) {
  const existing = await request(path)
  const missing = []
  for (const [name, color] of categories) {
    const tag = existing.find((t) => t.name === name)
    if (tag && !tag.isPublic) throw new Error("已有同名私有标签，请管理员先核对分类。")
    if (!tag) missing.push({ name, color, isPublic: true })
  }
  if (apply) {
    for (const tag of missing) await request(path, tag)
  }
  return missing.map((t) => t.name)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const key = process.env.FIDER_API_KEY
  if (!process.env.FIDER_BASE_URL) throw new Error("请在本地 .env 明确指定 FIDER_BASE_URL。")
  const site = new URL(process.env.FIDER_BASE_URL)
  if (!key || site.username || site.password ||
      (site.protocol !== "https:" && !(site.protocol === "http:" && ["localhost", "127.0.0.1"].includes(site.hostname)))) {
    throw new Error("请在本地 .env 配置管理员 API Key 和可信的站点地址。")
  }
  const apply = process.argv[2] === "--apply"
  const names = await provisionCategories(async (route, data) => {
    const res = await fetch(new URL(route, site.origin), {
      method: data ? "POST" : "GET", redirect: "error", signal: AbortSignal.timeout(8000),
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify(data),
    })
    if (!res.ok) throw new Error("标签请求失败，HTTP " + res.status)
    return res.json()
  }, apply)
  console.log(apply ? "已创建" : "待创建", names.length, names.join("、"))
}
