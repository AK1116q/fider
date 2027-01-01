import React from "react"
import { fireEvent, render, screen } from "@testing-library/react"
import { Post, PostStatus, Tag, UserRole, UserStatus } from "@fider/models"
import { FiderContext } from "@fider/services"
import { fiderMock } from "@fider/services/testing"
import { ListPosts } from "./ListPosts"
import { formatVideoSubmission } from "./VideoSubmission"

const tag: Tag = { id: 1, name: "Bug", slug: "bug", color: "ff0000", isPublic: true }
const post: Post = {
  id: 1,
  number: 10,
  slug: "add-typescript",
  title: "Add TypeScript",
  description: "",
  createdAt: "",
  status: PostStatus.Open.value,
  user: {
    id: 5,
    name: "John",
    isTrusted: false,
    role: UserRole.Collaborator,
    status: UserStatus.Active,
    avatarURL: "/static/avatars/letter/5/John",
  },
  hasVoted: false,
  response: null,
  votesCount: 5,
  commentsCount: 0,
  tags: [tag.slug],
  isApproved: true,
}

describe("<ListPosts />", () => {
  const onPostClick = jest.fn()
  const onTagClick = jest.fn()

  beforeEach(() => {
    onPostClick.mockClear()
    onTagClick.mockClear()
    render(
      <FiderContext.Provider value={fiderMock.notAuthenticated()}>
        <ListPosts posts={[post]} tags={[tag]} emptyText="" onPostClick={onPostClick} onTagClick={onTagClick} />
      </FiderContext.Provider>
    )
  })

  test("selects the tag without navigating or opening the post", () => {
    const allowed = fireEvent.click(screen.getByTitle(tag.name))

    expect(onTagClick).toHaveBeenCalledTimes(1)
    expect(onTagClick).toHaveBeenCalledWith(tag)
    expect(onPostClick).not.toHaveBeenCalled()
    expect(allowed).toBe(false)
  })

  test("opens the post when its title is clicked", () => {
    fireEvent.click(screen.getByText(post.title))

    expect(onPostClick).toHaveBeenCalledTimes(1)
    expect(onPostClick).toHaveBeenCalledWith(post.number, post.slug)
    expect(onTagClick).not.toHaveBeenCalled()
  })

  test("opens the video separately and keeps the reason readable without exposing the raw share text", () => {
    const url = "https://example.com/watch?v=12"
    const description = formatVideoSubmission({ url, audience: "产品账号", feasibility: "容易复刻", reason: "开头的转场很有趣" })
    render(
      <FiderContext.Provider value={fiderMock.authenticated()}>
        <ListPosts posts={[{ ...post, description }]} tags={[]} emptyText="" onPostClick={onPostClick} />
      </FiderContext.Provider>
    )
    const link = screen.getByRole("link", { name: /查看视频 · example.com/ })
    expect(link.getAttribute("href")).toBe(url)
    expect(link.getAttribute("rel")).toContain("noreferrer")
    expect(link.parentElement?.closest("a")).toBeNull()
    fireEvent.click(link)
    expect(onPostClick).not.toHaveBeenCalled()
    expect(screen.getByText("开头的转场很有趣")).toBeTruthy()
    expect(screen.getByText("适用对象 · 产品账号")).toBeTruthy()
  })
})
