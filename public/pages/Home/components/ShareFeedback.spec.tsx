import React from "react"
import { act, screen, fireEvent, render } from "@testing-library/react"
import { setupModalRoot } from "@fider/services/testing"
import { Fider, FiderContext, http, navigator } from "@fider/services"
import { ShareFeedback } from "./ShareFeedback"
import { parseVideoSubmission } from "./VideoSubmission"
import { CACHE_KEYS } from "./PostCache"

const signedIn = () =>
  Fider.initialize({
    settings: { environment: "development", oauth: [] },
    tenant: { allowedSchemes: "" },
    user: { name: "Jon Snow" },
  })

beforeEach(() => {
  setupModalRoot()
  window.localStorage.clear()
})

const renderWithTitle = (title: string, fider = signedIn()) => {
  render(
    <FiderContext.Provider value={fider}>
      <ShareFeedback isOpen={true} placeholder="" onClose={() => undefined} tags={[]} />
    </FiderContext.Provider>
  )
  fireEvent.change(screen.getByRole("textbox", { name: /title/i }), { target: { value: title } })
}

// Translations are mocked out in tests, so query by structure rather than text.
const control = (selector: string) => {
  const element = document.querySelector(selector)
  if (!element) throw new Error("Missing control " + selector)
  return element
}
const submitButton = () => control(".c-share-feedback-signin button")
const markdownToggle = () => control(".c-markdown-toggle")
const hint = () => document.querySelector(".c-share-feedback__title-hint")

test("video links never populate, replace or restore the title", () => {
  renderWithTitle("")
  const title = screen.getByRole("textbox", { name: /title/i })
  const toggle = markdownToggle()
  expect(title.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  fireEvent.click(toggle)
  const body = screen.getByTestId("markdown-textarea")
  const link = "https://example.com/video"
  const edit = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } })
  edit(body, link)
  expect(title).toHaveValue("")
  expect(submitButton()).toBeDisabled()
  edit(title, "拍摄技巧分享")
  edit(body, "")
  expect(title).toHaveValue("拍摄技巧分享")
  edit(body, link)
  edit(title, "")
  expect(body).toHaveValue(link)
  edit(body, link + " 推荐理由")
  expect(title).toHaveValue("")
})

// The server counts UTF-8 bytes (minimum 10), so 4 CJK characters (12 bytes) are enough.
describe("<ShareFeedback /> submit button", () => {
  test.each([["abcdefghij"], ["深色模式"], ["ダークモード"]])("is enabled for %s", (title) => {
    renderWithTitle(title)
    expect(submitButton()).toBeEnabled()
    expect(hint()).toBeNull()
  })

  test.each([[""], ["abcdefghi"], ["農民曆"], ["  abc   def  "]])("is disabled with a hint for %p", (title) => {
    renderWithTitle(title)
    expect(submitButton()).toBeDisabled()
    expect(hint()).not.toBeNull()
  })
})

describe("<ShareFeedback /> signed out", () => {
  const signedOut = () => Fider.initialize({ settings: { environment: "development", oauth: [] }, tenant: { allowedSchemes: "", isEmailAuthAllowed: true } })
  const signIn = () => document.querySelector(".c-share-feedback-signin")

  test("sign-in is locked while the title is too short", () => {
    renderWithTitle("深色", signedOut())
    expect(signIn()).toHaveAttribute("inert")
    expect(hint()).not.toBeNull()
  })

  test("sign-in unlocks once the title is long enough", () => {
    renderWithTitle("深色模式", signedOut())
    expect(signIn()).not.toHaveAttribute("inert")
    expect(hint()).toBeNull()
  })

  test("requires a video link and reason before signing in", () => {
    renderWithTitle("深色模式", signedOut())
    fireEvent.click(screen.getByRole("button", { name: "视频投稿" }))
    expect(signIn()).toHaveAttribute("inert")
    fireEvent.change(screen.getByLabelText("视频链接"), { target: { value: "https://example.com/clip" } })
    expect(signIn()).toHaveAttribute("inert")
    fireEvent.click(markdownToggle())
    fireEvent.change(screen.getByTestId("markdown-textarea"), { target: { value: "适合夜间展示" } })
    expect(signIn()).not.toHaveAttribute("inert")
  })
})

describe("video submission", () => {
  beforeEach(() => {
    jest.spyOn(http, "get").mockResolvedValue({ ok: true, data: [] })
  })

  const renderDraft = (initialVideo?: boolean) =>
    render(
      <FiderContext.Provider value={signedIn()}>
        <ShareFeedback isOpen initialVideo={initialVideo} placeholder="" onClose={() => undefined} tags={[]} />
      </FiderContext.Provider>
    )

  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  test("retains title and body between modes and restores the video draft on reload", async () => {
    const form = renderDraft(true)
    fireEvent.change(screen.getByLabelText("投稿标题"), { target: { value: "拍摄技巧分享" } })
    fireEvent.change(screen.getByLabelText("视频链接"), { target: { value: "javascript:alert(1)" } })
    expect(screen.queryByRole("link", { name: /打开视频/ })).toBeNull()
    fireEvent.click(markdownToggle())
    fireEvent.change(screen.getByTestId("markdown-textarea"), { target: { value: "转场流畅" } })
    expect(submitButton()).toBeDisabled()
    fireEvent.paste(screen.getByLabelText("视频链接"), { clipboardData: { getData: () => "分享\nhttps://example.com/clip。复制本文" } })
    expect(screen.getByRole("link", { name: /打开视频/ })).toHaveAttribute("href", "https://example.com/clip")
    fireEvent.change(screen.getByLabelText(/适用账号/), { target: { value: "产品账号" } })
    fireEvent.change(screen.getByLabelText("复刻难度"), { target: { value: "需要调整" } })
    fireEvent.click(screen.getByRole("button", { name: "普通想法" }))
    expect(screen.getByRole("textbox", { name: /title/i })).toHaveValue("拍摄技巧分享")
    expect(screen.getByTestId("markdown-textarea")).toHaveValue("转场流畅")
    fireEvent.click(screen.getByRole("button", { name: "视频投稿" }))
    form.unmount()
    await act(async () => {
      renderDraft()
    })
    expect(screen.getByLabelText("投稿标题")).toHaveValue("拍摄技巧分享")
    expect(screen.getByLabelText("视频链接")).toHaveValue("https://example.com/clip")
    expect(screen.getByLabelText(/适用账号/)).toHaveValue("产品账号")
    expect(screen.getByLabelText("复刻难度")).toHaveValue("需要调整")
    expect(submitButton()).toBeEnabled()
  })

  test("returns focus to an off-screen duplicate title without losing the draft", async () => {
    jest.useFakeTimers()
    jest.spyOn(http, "post").mockResolvedValue({ ok: false, data: null, error: { errors: [{ field: "title", message: "标题已存在" }] } })
    renderDraft(true)
    const title = screen.getByLabelText("投稿标题")
    fireEvent.change(title, { target: { value: "拍摄技巧分享" } })
    fireEvent.change(screen.getByLabelText("视频链接"), { target: { value: "https://example.com/v" } })
    fireEvent.click(markdownToggle())
    fireEvent.change(screen.getByTestId("markdown-textarea"), { target: { value: "转场流畅" } })
    screen.getByTestId("markdown-textarea").focus()
    await act(async () => {
      fireEvent.click(submitButton())
      jest.advanceTimersByTime(1000)
    })
    expect(title).toHaveFocus()
    expect(screen.getByText("标题已存在")).toBeTruthy()
    expect(screen.getByLabelText("视频链接")).toHaveValue("https://example.com/v")
  })

  test("posts only the extracted URL and clears all drafts after success", async () => {
    jest.useFakeTimers()
    const send = jest.spyOn(http, "post").mockResolvedValue({ ok: true, data: { number: 10, slug: "demo", isApproved: true } })
    const goTo = jest.spyOn(navigator, "goTo").mockImplementation(() => undefined)
    renderDraft(true)
    fireEvent.change(screen.getByLabelText("投稿标题"), { target: { value: "拍摄技巧分享" } })
    fireEvent.paste(screen.getByLabelText("视频链接"), { clipboardData: { getData: () => "链接 https://example.com/v?id=2 打开看看" } })
    fireEvent.click(markdownToggle())
    fireEvent.change(screen.getByTestId("markdown-textarea"), { target: { value: "转场流畅" } })
    await act(async () => {
      fireEvent.click(submitButton())
      jest.advanceTimersByTime(1000)
    })
    expect(send).toHaveBeenCalledWith("/api/v1/posts", { title: "拍摄技巧分享", description: expect.any(String), attachments: [], tags: [] })
    const { description } = send.mock.calls[0][1] as { description: string }
    expect(parseVideoSubmission(description)).toEqual({ url: "https://example.com/v?id=2", audience: "", feasibility: "待评估", reason: "转场流畅" })
    expect(goTo).toHaveBeenCalledWith("/posts/10/demo")
    Object.values(CACHE_KEYS).forEach((key) => {
      // useAttachments writes an empty array while the component is still mounted.
      if (key === CACHE_KEYS.ATTACHMENT) expect(JSON.parse(window.localStorage.getItem(key) || "[]")).toEqual([])
      else expect(window.localStorage.getItem(key)).toBeNull()
    })
  })
})
