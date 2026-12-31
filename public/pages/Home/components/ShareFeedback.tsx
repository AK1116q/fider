import "./ShareFeedback.scss"

import React, { useEffect, useRef, useState } from "react"
import { SignInControl } from "@fider/components/common/SignInControl"
import { Modal, CloseIcon, Form, Button, Input, LegalFooter } from "@fider/components/common"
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
  setCachedDescription,
  setCachedTags,
  setCachedTitle,
  setPostPending,
} from "./PostCache"
import { useAttachments } from "@fider/hooks/useAttachments"

interface ShareFeedbackProps {
  isOpen: boolean
  placeholder: string
  onClose: () => void
  tags: Tag[]
}

export const ShareFeedback: React.FC<ShareFeedbackProps> = (props) => {
  const fider = useFider()
  const { isOpen, onClose } = props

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
    if (isOpen) titleRef.current?.focus()
  }, [isOpen])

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

  const finaliseFeedback = async () => {
    if (title) {
      const minDelay = new Promise((resolve) => setTimeout(resolve, 1000))

      const [result] = await Promise.all([
        actions.createPost(
          title,
          description,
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
  // The server checks the title length in UTF-8 bytes (Go's len), so count the same way,
  // otherwise CJK titles the server accepts can't be submitted (#1738).
  const isTitleLongEnough = new TextEncoder().encode(title.replace(/\s+/g, " ").trim()).length >= 10

  return (
    <Modal.Window className="c-share-feedback" isOpen={isOpen} onClose={handleClose} size="fullscreen" center={false}>
      <Modal.Header>
        <div className="flex flex-items-center justify-end">
          <CloseIcon closeModal={handleClose} />
        </div>
      </Modal.Header>
      <Modal.Content>
        <div className="c-share-feedback__content mb-4">
          <h1 className="text-large pb-6">
            <Trans id="newpost.modal.title">Share your idea...</Trans>
          </h1>
          <div className="c-share-feedback-form">
            <Form error={error}>
              <Input
                field="title"
                inputRef={titleRef}
                maxLength={255}
                label={i18n._({ id: "newpost.modal.title.label", message: "Give your idea a title" })}
                value={title}
                disabled={fider.isReadOnly}
                onChange={handleTitleChange}
                onKeyDown={handleKeyDown}
                placeholder={i18n._({ id: "newpost.modal.title.placeholder", message: "Something short and snappy, sum it up in a few words" })}
              >
                {!isTitleLongEnough && (
                  <p className="c-share-feedback__title-hint text-sm text-blue-600 mt-1 pl-1">
                    <Trans id="newpost.modal.title.tooshort">Keep going - add a few more words!</Trans>
                  </p>
                )}
              </Input>
              <div className="mb-4">
                <CommentEditor
                  field="description"
                  onChange={handleDescriptionChange}
                  initialValue={description}
                  disabled={fider.isReadOnly}
                  maxAttachments={3}
                  maxImageSizeKB={5 * 1024}
                  placeholder={i18n._({
                    id: "newpost.modal.description.placeholder",
                    message: "Paste a video link and explain why you recommend it, or describe your idea.",
                  })}
                  onImageUploaded={handleImageUploaded}
                  onGetImageSrc={getImageSrc}
                />
              </div>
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
        {/* For unauthenticated users, always show the sign-in control, locked until the title is long enough */}
        {!isAuthenticated ? (
          <div className="c-share-feedback__content">
            <div
              className={classSet({ "c-share-feedback-signin": true, "c-share-feedback-signin--locked": !isTitleLongEnough })}
              {...(!isTitleLongEnough && { inert: "true" })}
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
                <Button variant="primary" onClick={finaliseFeedback} disabled={!isTitleLongEnough}>
                  <Trans id="newpost.modal.submit">Submit your idea</Trans>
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
