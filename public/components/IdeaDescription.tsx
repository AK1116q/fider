import React from "react"
import { Icon, Markdown } from "./common"
import play from "@fider/assets/images/heroicons-play.svg"
import { parseVideoSubmission } from "@fider/pages/Home/components/VideoSubmission"
import "./IdeaDescription.scss"

interface Props {
  description: string
  className?: string
  maxLength?: number
}

// Keep ordinary and manually edited posts readable even when the video fields no longer match.
export function IdeaDescription({ description, className, maxLength }: Props) {
  const video = parseVideoSubmission(description)
  const style = maxLength ? "plainText" : "full"
  if (!video) return <Markdown className={className} text={description} maxLength={maxLength} style={style} />

  return (
    <div className="c-idea-description">
      <div className="c-idea-description__details">
        <a href={video.url} target="_blank" rel="noopener noreferrer" title={video.url}>
          <Icon sprite={play} />
          <span>查看视频 · {new URL(video.url).hostname}</span>
          <span aria-hidden="true">↗</span>
        </a>
        {video.audience && <span>适用对象 · {video.audience}</span>}
        <span>{video.feasibility}</span>
      </div>
      <Markdown className={className} text={video.reason} maxLength={maxLength} style={style} />
    </div>
  )
}
