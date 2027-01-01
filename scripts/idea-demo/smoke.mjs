import assert from "node:assert/strict"
import { chromium, expect } from "@playwright/test"

const demo = new URL("../../output/Idea-Hub-Demo/Idea-Hub.html", import.meta.url).href
const title = "用一盏台灯拍出三种产品光影"
const reply = "下周试拍一组同机位对比。"

async function rehearse(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: 850 }, offline: true, serviceWorkers: "block" })
  const errors = []
  await context.route(/^(https?|wss?):/i, (route) => {
    errors.push("Unexpected network request: " + new URL(route.request().url()).origin)
    return route.abort()
  })
  const page = await context.newPage()
  page.setDefaultTimeout(5000)
  page.on("pageerror", (error) => errors.push(error.message))
  const field = (name) => page.getByTestId(name)
  const click = (name) => field(name).click()
  const press = (name) => page.getByRole("button", { name, exact: true }).click()
  const check = async (label, ...texts) => {
    for (const text of texts) await expect(page.locator("body")).toContainText(text, { useInnerText: true })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    assert.ok(overflow <= 0, `${label} exceeds ${width}px by ${overflow}px`)
    assert.deepEqual(errors, [])
  }

  await page.goto(demo)
  await expect(field("start")).toBeVisible()
  await check("home")
  await click("start")
  await expect(field("title")).toHaveValue(title)
  await expect(field("url")).toHaveValue(/^https?:\/\//)
  await field("reason").fill("用同一个杯子展示三种光线的区别。")
  await expect(field("title")).toHaveValue(title)
  await check("submission")
  await click("submit")
  await check("submitted", title)

  await click("guide-next")
  await check("discussion", title, "苏晴")
  await click("detail-vote")
  const comment = "建议试试磨砂杯。"
  await field("comment-text").fill(comment)
  await click("send-comment")
  await check("comment", comment)

  await click("guide-next")
  await check("review", "林晓", title)
  await click("adopt")
  await field("reply").fill(reply)
  await click("confirm-review")
  await click("guide-next")
  await check("my ideas", "陈晨", title, "计划中", reply)
  await click("guide-next")
  await check("leaderboard", "120 分")
  await click("ledger")
  await check("ledger", "+50", "+10")

  await click("guide-next")
  await click("cookie")
  await click("increase")
  await expect(page.getByRole("dialog")).toContainText("还剩 0 分")
  await check("rewards")
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await press("排行榜")
  await expect(page.locator(".balance h1")).toHaveText("120 分")
  await press("灵感广场")
  const search = page.getByRole("searchbox")
  await search.fill("不存在的标题")
  await check("filtered", "没有匹配的点子")
  await click("reset")
  await click("confirm-reset")
  await expect(search).toHaveValue("")
  await expect(field("start")).toBeVisible()
  await expect(page.locator("body")).not.toContainText(title, { useInnerText: true })
  await check("reset")

  await expect(page.locator("nav")).not.toContainText("评审工作台")
  await press("视频投稿")
  await field("title").fill("另一个独立的选题")
  await field("reason").fill("验证未采纳分支")
  await field("url").fill("https://test:password@example.com")
  await expect(field("submit")).toBeDisabled()
  await field("url").fill("看看 https://example.com/other。")
  await expect(field("url")).toHaveValue("https://example.com/other")
  await click("submit")
  await click("guide-next")
  await click("guide-next")
  await press("不采纳")
  await expect(field("confirm-review")).toBeDisabled()
  await field("reply").fill("请补充对比镜头后再提交。")
  await click("confirm-review")
  await click("guide-next")
  await check("declined", "请补充对比镜头后再提交。")
  await click("guide-next")
  await expect(page.locator(".balance h1")).toHaveText("60 分")
  await page.reload()
  await expect(field("start")).toBeVisible()
  await expect(page.locator(".post")).toHaveCount(6)
  await check("reload")
  await context.close()
  console.log(`PASS offline demo (${width}px)`)
}

const browser = await chromium.launch({ channel: process.env.DEMO_BROWSER || "msedge" })
try {
  for (const width of [1320, 375]) await rehearse(browser, width)
} finally {
  await browser.close()
}
