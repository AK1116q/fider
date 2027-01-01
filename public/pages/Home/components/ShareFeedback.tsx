import "./ShareFeedback.scss"

import React, { useEffect, useRef, useState } from "react"
import { SignInControl } from "@fider/components/common/SignInControl"
import { Modal, CloseIcon, Form, Button, Input, LegalFooter, Icon } from "@fider/components/common"
import lightBulb from "@fider/assets/images/heroicons-light-bulb.svg"
import play from "@fider/assets/images/heroicons-play.svg"
import { useFider } from "@fider/hooks"
import { Trans } from "@lingui/react/macro"
import { actions, Failure, querystring, classSet, cache, navigator } from "@fider/services"
import { i18n } from "@lingui/core"
import { Tag } from "@fider/models"
import { SimilarPosts } from "../components/SimilarPosts"
import CommentEditor from "@fider/components/common/form/CommentEditor"
import {
  CACHE_KEYS,
  clearCache,
  clearCachedDescription,
  getCachedDescription,
  getCachedTags,
  getCachedTitle,
  getCachedVideo,
  getCachedVideoMode,
  setCachedDescription,
  setCachedTags,
  setCachedTitle,
  setCachedVideo,
  setCachedVideoMode,
  setPostPending,
} from "./PostCache"
import { useAttachments } from "@fider/hooks/useAttachments"
import { extractVideoUrl, feasibilityOptions, formatVideoSubmission, videoUrl } from "./VideoSubmission"

interface ShareFeedbackProps {
  isOpen: boolean
  placeholder: string
  onClose: () => void
  tags: Tag[]
  initialVideo?: boolean
}

export const ShareFeedback: React.FC<ShareFeedbackProps> = (props) => {
  const fider = useFider()
  const { isOpen, onClose, initialVideo } = props

  const getTagsCachedValue = (): Tag[] => {
    if (!categories.length) {
      return []
    }

    const cacheValue = getCachedTags()
    const urlValue = querystring.get("tags")
    const combined = [...cacheValue, ...urlValue.split(",")]
    const tagsAsStrings = Array.from(new Set(combined.map((s) => s.trim()).filter((s) => s.length > 0)))

    return categories.filter((tag) => tagsAsStrings.includes(tag.slug))
  }

  const categories = fider.settings.postWithTags ? props.tags.filter((tag) => tag.isPublic) : []

  const descriptionTemplate = fider.session.tenant.descriptionTemplate || ""
  const hasCachedDraft = getCachedDescription().trim() !== ""
  const prefillTemplate = !hasCachedDraft && descriptionTemplate !== ""

  const [title, setTitle] = useState(getCachedTitle())
  const [description, setDescription] = useState(prefillTemplate ? descriptionTemplate : getCachedDescription())
  const [videoMode, setVideoMode] = useState(() => initialVideo ?? getCachedVideoMode())
  const [video, setVideo] = useState(getCachedVideo)
  const { attachments, handleImageUploaded, getImageSrc, clearAttachments } = useAttachments({
    cacheKey: CACHE_KEYS.ATTACHMENT,
    useLocalStorage: true,
    maxAttachments: 3,
  })
  const [tags, setTags] = useState(getTagsCachedValue())
  const [error, setError] = useState<Failure | undefined>(undefined)
  const [justVerified, setJustVerified] = useState(false)
  const titleRef = useRef<HTMLInputElement>()
  // Handle browser back button
  useEffect(() => {
    if (isOpen) {
      // Push a new state when modal opens
      window.history.pushState({ modalOpen: true }, "", window.location.href)

      const handlePopState = () => {
        // If we're going back and the modal is open, close it
        if (isOpen) {
          onClose()
        }
      }

      window.addEventListener("popstate", handlePopState)

      return () => {
        window.removeEventListener("popstate", handlePopState)
      }
    }
  }, [isOpen, onClose])

  // Handle modal close - go back in history if we pushed a state
  const handleClose = () => {
    // Check if we can go back (and if the previous state was pushed by us)
    if (window.history.state?.modalOpen) {
      window.history.back()
    } else {
      onClose()
    }
  }

  useEffect(() => {
    if (!isOpen) return
    if (initialVideo !== undefined) changeMode(initialVideo)
    titleRef.current?.focus()
  }, [isOpen, initialVideo])

  const changeMode = (enabled: boolean) => {
    setVideoMode(enabled)
    setCachedVideoMode(enabled)
  }

  const changeVideo = (changes: Partial<typeof video>) => {
    const updated = { ...video, ...changes }
    setVideo(updated)
    setCachedVideo(updated)
  }

  const pasteLink = (event: React.ClipboardEvent) => {
    const url = extractVideoUrl(event.clipboardData.getData("text/plain"))
    if (url && !fider.isReadOnly) {
      event.preventDefault()
      changeVideo({ url })
    }
  }

  const handleTitleChange = (value: string) => {
    setTitle(value)
    setCachedTitle(value)
  }

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault()
    }
  }

  const handleTagsChanged = (newTags: Tag[]) => {
    setCachedTags(newTags.map((tag) => tag.slug))
    setTags(newTags)
  }

  const handleDescriptionChange = (value: string) => {
    // If the description is emptied (e.g. the prefilled template is deleted),
    // remove it from the cache so reopening the modal prefills the template again
    // instead of restoring an empty draft.
    if (value.trim() === "") {
      clearCachedDescription()
    } else {
      setCachedDescription(value)
    }
    setDescription(value)
  }

  const onSubmitFeedback = () => {
    setPostPending(true)
  }

  const clearError = () => setError(undefined)

  // Match CreateNewPost's normalized UTF-8 byte limits for both submission modes.
  const titleBytes = new TextEncoder().encode(title.replace(/[ \t\n\r\f]+/g, " ").trim()).length
  const isTitleLongEnough = titleBytes >= 10
  const url = videoMode ? videoUrl(video.url.trim()) : undefined
  const hasReason = description.trim() !== "" && description.trim() !== descriptionTemplate.trim()
  const canSubmit = !fider.isReadOnly && isTitleLongEnough && titleBytes <= 100 && (!videoMode || (!!url && hasReason))

  const finaliseFeedback = async () => {
    if (canSubmit) {
      const minDelay = new Promise((resolve) => setTimeout(resolve, 1000))

      const [result] = await Promise.all([
        actions.createPost(
          title,
          url ? formatVideoSubmission({ ...video, url, reason: description }) : description,
          attachments,
          tags.map((tag) => tag.slug)
        ),
        minDelay,
      ])

      if (result.ok) {
        clearError()
        clearCache()
        clearAttachments()
        if (!result.data.isApproved) {
          cache.session.set("POST_CREATED_MODERATION", "true")
        } else {
          cache.session.set("POST_CREATED_SUCCESS", "true")
        }
        navigator.goTo(`/posts/${result.data.number}/${result.data.slug}`)
      } else if (result.error) {
        setError(result.error)
        // The title and its duplicate warning can be off-screen on a phone.
        if (result.error.errors?.some((item) => item.field === "title")) titleRef.current?.focus()
        else titleRef.current?.closest("form")?.scrollIntoView?.({ block: "start" })
      }
    }
  }

  const onCodeVerified = (): void => {
    // The user is signed in from here on, even if createPost fails (e.g. title too short).
    // Switch to the authenticated view so the consumed code can't be resubmitted (#1672).
    setJustVerified(true)
    finaliseFeedback()
  }

  const isAuthenticated = fider.session.isAuthenticated || justVerified

  return (
    <Modal.Window className="c-share-feedback" isOpen={isOpen} onClose={handleClose} size="fullscreen" center={false}>
      <Modal.Header>
        <div className="flex flex-items-center justify-end">
          <CloseIcon closeModal={handleClose} />
        </div>
      </Modal.Header>
      <Modal.Content>
        <div className="c-share-feedback__content mb-4">
          <div className="c-share-feedback__heading">
            <h1 className="text-large">
              <Trans id="newpost.modal.title">Share your idea...</Trans>
            </h1>
            <div className="c-share-feedback__mode" role="group" aria-label="投稿类型">
              <button type="button" className={!videoMode ? "c-share-feedback__selected" : ""} aria-pressed={!videoMode} onClick={() => changeMode(false)}>
                <Icon sprite={lightBulb} />
                普通想法
              </button>
              <button type="button" className={videoMode ? "c-share-feedback__selected" : ""} aria-pressed={videoMode} onClick={() => changeMode(true)}>
                <Icon sprite={play} />
                视频投稿
              </button>
            </div>
          </div>
          <div className="c-share-feedback-form">
            <Form error={error}>
              <Input
                field="title"
                inputRef={titleRef}
                maxLength={255}
                label={videoMode ? "投稿标题" : i18n._({ id: "newpost.modal.title.label", message: "Give your idea a title" })}
                value={title}
                disabled={fider.isReadOnly}
                onChange={handleTitleChange}
                onKeyDown={handleKeyDown}
                placeholder={
                  videoMode
                    ? "例如，用一个长镜头介绍新品"
                    : i18n._({ id: "newpost.modal.title.placeholder", message: "Something short and snappy, sum it up in a few words" })
                }
              >
                {!isTitleLongEnough && (
                  <p className="c-share-feedback__title-hint text-sm text-blue-600 mt-1 pl-1">
                    <Trans id="newpost.modal.title.tooshort">Keep going - add a few more words!</Trans>
                  </p>
                )}
                {titleBytes > 100 && <p className="text-sm text-red-700 mt-1">标题过长，请缩短到 100 字节以内（约 33 个汉字）。</p>}
              </Input>
              {videoMode && (
                <div onPaste={pasteLink}>
                  <Input
                    field="videoUrl"
                    label="视频链接"
                    inputMode="url"
                    value={video.url}
                    disabled={fider.isReadOnly}
                    onChange={(value) => changeVideo({ url: value })}
                    onKeyDown={handleKeyDown}
                    placeholder="粘贴链接或整段分享文案，自动提取第一个网址"
                  >
                    <div className="c-share-feedback__source" aria-live="polite">
                      {url ? (
                        <a href={url} target="_blank" rel="noopener noreferrer nofollow">
                          <Icon sprite={play} />
                          打开视频 · {new URL(url).hostname} ↗
                        </a>
                      ) : video.url ? (
                        <span>请输入完整的 http:// 或 https:// 链接，请勿包含登录信息。</span>
                      ) : null}
                    </div>
                  </Input>
                </div>
              )}
              <div className="mb-4" role={videoMode ? "group" : undefined} aria-label={videoMode ? "推荐理由" : undefined}>
                {videoMode && (
                  <p className="c-share-feedback__reason">
                    推荐理由 <span>必填</span>
                  </p>
                )}
                <CommentEditor
                  field="description"
                  onChange={handleDescriptionChange}
                  initialValue={description}
                  disabled={fider.isReadOnly}
                  maxAttachments={3}
                  maxImageSizeKB={5 * 1024}
                  placeholder={
                    videoMode
                      ? "视频里哪一点值得借鉴？我们可以怎么做？"
                      : i18n._({
                          id: "newpost.modal.description.placeholder",
                          message: "Paste a video link and explain why you recommend it, or describe your idea.",
                        })
                  }
                  onImageUploaded={handleImageUploaded}
                  onGetImageSrc={getImageSrc}
                />
              </div>
              {videoMode && (
                <div className="c-share-feedback__details">
                  <Input
                    field="videoAudience"
                    label="适用账号或对象（选填）"
                    value={video.audience}
                    maxLength={60}
                    disabled={fider.isReadOnly}
                    onChange={(audience) => changeVideo({ audience })}
                    onKeyDown={handleKeyDown}
                    placeholder="例如，产品账号、新用户"
                  />
                  <div className="c-form-field">
                    <label htmlFor="video-feasibility">复刻难度</label>
                    <select
                      id="video-feasibility"
                      value={video.feasibility}
                      disabled={fider.isReadOnly}
                      onChange={(e) => changeVideo({ feasibility: e.target.value })}
                    >
                      {feasibilityOptions.map((option) => (
                        <option key={option}>{option}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
              <SimilarPosts title={title} tags={props.tags} />
              {categories.length > 0 && (
                <fieldset className="c-share-feedback__categories">
                  <legend>
                    <Trans id="newpost.categories">Choose categories (optional, select any)</Trans>
                  </legend>
                  <div>
                    {categories.map((tag) => {
                      const selected = tags.some((t) => t.id === tag.id)
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          className={selected ? "c-share-feedback__selected" : ""}
                          aria-pressed={selected}
                          disabled={fider.isReadOnly}
                          onClick={() => handleTagsChanged(selected ? tags.filter((t) => t.id !== tag.id) : [...tags, tag])}
                        >
                          {selected && <span aria-hidden="true">✓ </span>}
                          {tag.name}
                        </button>
                      )
                    })}
                  </div>
                </fieldset>
              )}
            </Form>
          </div>
        </div>
        {/* Use the same validation before sign-in and after verification. */}
        {!isAuthenticated ? (
          <div className="c-share-feedback__content">
            <div
              className={classSet({ "c-share-feedback-signin": true, "c-share-feedback-signin--locked": !canSubmit })}
              {...(!canSubmit && { inert: "true" })}
            >
              <h2 className="text-title text-center mb-4">
                <Trans id="newpost.modal.submit">Submit your idea</Trans>
              </h2>
              <SignInControl
                onSubmit={onSubmitFeedback}
                onCodeVerified={onCodeVerified}
                signInButtonText={i18n._({ id: "signin.message.email", message: "Continue with Email" })}
                useEmail={true}
                redirectTo={fider.settings.baseURL}
              />
            </div>
          </div>
        ) : (
          <div className="c-share-feedback__content">
            <div className="c-share-feedback-signin">
              <div className="flex justify-center">
                <Button variant="primary" onClick={finaliseFeedback} disabled={!canSubmit}>
                  {videoMode ? "提交视频投稿" : <Trans id="newpost.modal.submit">Submit your idea</Trans>}
                </Button>
              </div>
            </div>
          </div>
        )}
        {!isAuthenticated ? <LegalFooter /> : null}
      </Modal.Content>
    </Modal.Window>
  )
}
