// Lab convention only. Use authenticated events plus REST snapshots of this post and its comments.
// Return null for unresolved cases so a reviewer can check them before any allocation.
export function resolveClaim({ review, post, proposals, comments }) {
  if (review.event !== "change_status" || review.previous !== "planned" || review.status !== "started") return null
  const match = /^确认认领 #([1-9]\d*)$/.exec(review.responseText)
  if (!match || post.status !== "started" || review.postNumber !== post.number ||
      review.authorId !== post.user.id || review.actorId !== post.response?.user?.id ||
      review.responseText !== post.response?.text) return null

  const commentId = Number(match[1])
  const item = comments.find((entry) => entry.id === commentId)
  if (!Number.isSafeInteger(commentId) || !item?.isApproved || item.editedAt || item.content !== "认领") return null
  const executorId = item.user?.id
  if (!Number.isSafeInteger(executorId) || executorId < 1) return null
  const confirmed = proposals.some((e) =>
    e.event === "new_comment" && e.postNumber === post.number && e.tenantId === review.tenantId &&
    e.authorId === post.user.id && e.commentId === commentId &&
    e.comment === item.content && e.actorId === executorId)
  if (!confirmed) return null
  return { postNumber: post.number, authorId: post.user.id, reviewerId: review.actorId, executorId, commentId }
}
