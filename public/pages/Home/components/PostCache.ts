import { cache } from "@fider/services"
import { feasibilityOptions } from "./VideoSubmission"

export const CACHE_KEYS = {
  TITLE: "PostInput-Title",
  DESCRIPTION: "PostInput-Description",
  ATTACHMENT: "PostInput-Attachment",
  TAGS: "PostInput-Tags",
  VIDEO_MODE: "PostInput-VideoMode",
  VIDEO_URL: "PostInput-VideoUrl",
  VIDEO_AUDIENCE: "PostInput-VideoAudience",
  VIDEO_FEASIBILITY: "PostInput-VideoFeasibility",
  POST_PENDING: "PostInput-PostPending",
} as const

export const getCachedTitle = (): string => {
  return getCachedValue(CACHE_KEYS.TITLE)
}

export const setCachedTitle = (title: string): void => {
  cache.local.set(CACHE_KEYS.TITLE, title)
}

export const getCachedDescription = (): string => {
  return getCachedValue(CACHE_KEYS.DESCRIPTION)
}

export const setCachedDescription = (description: string): void => {
  cache.local.set(CACHE_KEYS.DESCRIPTION, description)
}

export const clearCachedDescription = (): void => {
  cache.local.remove(CACHE_KEYS.DESCRIPTION)
}

const getCachedValue = (key: string): string => {
  return cache.local.get(key) || ""
}

export const getCachedVideo = () => {
  const feasibility = getCachedValue(CACHE_KEYS.VIDEO_FEASIBILITY)
  return {
    url: getCachedValue(CACHE_KEYS.VIDEO_URL),
    audience: getCachedValue(CACHE_KEYS.VIDEO_AUDIENCE),
    feasibility: feasibilityOptions.includes(feasibility) ? feasibility : feasibilityOptions[0],
  }
}

export const setCachedVideo = (video: ReturnType<typeof getCachedVideo>): void => {
  cache.local.set(CACHE_KEYS.VIDEO_URL, video.url)
  cache.local.set(CACHE_KEYS.VIDEO_AUDIENCE, video.audience)
  cache.local.set(CACHE_KEYS.VIDEO_FEASIBILITY, video.feasibility)
}

export const getCachedVideoMode = () => getCachedValue(CACHE_KEYS.VIDEO_MODE) === "true"

export const setCachedVideoMode = (enabled: boolean) => cache.local.set(CACHE_KEYS.VIDEO_MODE, enabled.toString())

export const getCachedTags = (): string[] => {
  const cacheValue = getCachedValue(CACHE_KEYS.TAGS)
  return cacheValue.split(",")
}

export const setCachedTags = (tags: string[]): void => {
  cache.local.set(CACHE_KEYS.TAGS, tags.join(","))
}

export const setPostPending = (value: boolean): void => {
  cache.local.set(CACHE_KEYS.POST_PENDING, value.toString())
}

export const isPostPending = (): boolean => {
  return getCachedValue(CACHE_KEYS.POST_PENDING) === "true"
}

export const clearCache = () => {
  cache.local.remove(...Object.values(CACHE_KEYS))
}

export const setPostCreated = () => {
  cache.session.set("POST_CREATED_SUCCESS", "true")
}
