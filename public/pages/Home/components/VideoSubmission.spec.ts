import { markdown } from "@fider/services"
import { fiderAllowedSchemes } from "@fider/hooks"
import { extractVideoUrl, formatVideoSubmission, parseVideoSubmission, videoUrl } from "./VideoSubmission"

test("extracts the first web link without sharing the surrounding caption", () => {
  const url = "https://example.com/v?id=5&view=full#clip"
  expect(extractVideoUrl("复制这段话\n【" + url + "】，打开视频 https://example.com/no")).toBe(url)
  expect(extractVideoUrl("[视频](http://example.com/movie)")).toBe("http://example.com/movie")
})

test.each(["javascript:alert(1)", "//example.com/v", "data:text/html,test", "https://a:b@example.com", "https:///v", "https://bad host"])(
  "rejects invalid URLs and credentials in %s",
  (url) => {
    expect(videoUrl(url)).toBeUndefined()
    expect(parseVideoSubmission("视频链接：[视频](" + url + ")  \n复刻难度：待评估\n\n理由")).toBeUndefined()
  }
)

test("new posts remain readable in Markdown, including punctuation, images and multiline reasons", () => {
  jest.spyOn(fiderAllowedSchemes, "get").mockReturnValue("")
  const video = {
    url: videoUrl("https://example.com/movie(1)?id=5&view=full") || "",
    audience: "产品账号 [A] *新品*",
    feasibility: "容易复刻",
    reason: "开头的转场很有趣。\n\n**示例** ![](fider-image:demo)",
  }
  const description = formatVideoSubmission(video)
  expect(parseVideoSubmission(description)).toEqual(video)
  const html = document.createElement("div")
  html.innerHTML = markdown.full(description)
  expect(html.querySelector("a")?.href).toBe(video.url)
  expect(html.textContent).toContain(video.audience)
  expect(html.querySelector("strong")?.textContent).toBe("示例")
})

test("only recognizes well formed video posts and tolerates SSR without URL", () => {
  const video = { url: "https://example.com/v", audience: "", feasibility: "待评估", reason: "推荐转场" }
  const description = formatVideoSubmission(video)
  expect(parseVideoSubmission(description)).toEqual(video)
  expect(parseVideoSubmission("普通投稿 " + video.url)).toBeUndefined()
  const original = global.URL
  try {
    Object.defineProperty(global, "URL", { value: undefined, configurable: true })
    expect(parseVideoSubmission(description)).toBeUndefined()
  } finally {
    Object.defineProperty(global, "URL", { value: original, configurable: true })
  }
})
