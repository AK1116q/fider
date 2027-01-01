import React from "react"
import { fireEvent, render, screen, within } from "@testing-library/react"
import { FiderContext, http } from "@fider/services"
import { fiderMock } from "@fider/services/testing"
import { formatVideoSubmission } from "@fider/pages/Home/components/VideoSubmission"
import Review from "./Review.page"

const idea = {
  number: 2,
  slug: "demo",
  author: "作者甲",
  title: "产品开场方式",
  description: "普通的点子",
  createdAt: "2027-01-03T02:10:00Z",
  votes: 8,
  comments: 2,
  tags: [],
  status: "open",
  response: "",
  reviewer: "",
  revision: "v2",
}
const video = {
  ...idea,
  number: 1,
  title: "转场技巧",
  author: "作者乙",
  tags: ["clip"],
  votes: 1,
  revision: "v1",
  description: formatVideoSubmission({ url: "https://example.com/v", audience: "产品账号", feasibility: "容易复刻", reason: "推荐镜头" }),
}
const setup = () => {
  render(
    <FiderContext.Provider value={fiderMock.authenticated()}>
      <Review ideas={[idea, video]} tags={[{ id: 1, slug: "clip", name: "视频选题", isPublic: true, color: "314159" }]} />
    </FiderContext.Provider>
  )
}
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }))
const heading = () => within(screen.getByRole("article")).getByRole("heading").textContent
afterEach(() => {
  jest.restoreAllMocks()
})

test("combines queue filters and opens the original video without mixing up posts", () => {
  setup()
  expect(heading()).toBe(video.title)
  fireEvent.change(screen.getByLabelText("投稿排序"), { target: { value: "votes" } })
  expect(heading()).toBe(idea.title)
  click("只看视频投稿")
  expect(heading()).toBe(video.title)
  expect(screen.getByRole("link", { name: /查看视频/ }).getAttribute("href")).toBe("https://example.com/v")
  fireEvent.change(screen.getByLabelText("搜索投稿"), { target: { value: "作者甲" } })
  click("清除筛选")
  expect(heading()).toBe(idea.title)
  fireEvent.change(screen.getByLabelText("按分类筛选"), { target: { value: "clip" } })
  expect(heading()).toBe(video.title)
})

test("decline requires a reason and remains visible after a conflict; a cancelled reason cannot become an adoption reply", async () => {
  const post = jest
    .spyOn(http, "post")
    .mockResolvedValueOnce({ ok: false, data: null, error: { errors: [{ message: "投稿内容已变化" }] } })
    .mockResolvedValueOnce({ ok: true, data: { status: "planned", reviewer: "评审", response: "" } })
  setup()
  click("不采纳")
  const reply = screen.getByRole("textbox")
  fireEvent.change(reply, { target: { value: "   " } })
  click("确认不采纳")
  expect(post).not.toHaveBeenCalled()
  fireEvent.change(reply, { target: { value: " 请补充示例 " } })
  click("确认不采纳")
  expect((await screen.findByRole("alert")).textContent).toContain("投稿内容已变化")
  expect(post).toHaveBeenCalledWith("/_api/review/1", { status: "declined", revision: "v1", text: "请补充示例" })
  expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe(" 请补充示例 ")
  click("取消")
  click("征用")
  expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe("")
  click("确认征用")
  await screen.findByRole("status")
  expect(post).toHaveBeenLastCalledWith("/_api/review/1", { status: "planned", revision: "v1", text: "" })
  expect(heading()).toBe(idea.title)
  click(/已征用/)
  expect(heading()).toBe(video.title)
  expect(screen.queryByRole("button", { name: "征用" })).toBeNull()
})
