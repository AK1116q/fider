package handlers

import (
	"crypto/sha256"
	"fmt"
	"net/http"
	"strings"
	"unicode/utf8"

	"github.com/getfider/fider/app"
	"github.com/getfider/fider/app/models/cmd"
	"github.com/getfider/fider/app/models/entity"
	"github.com/getfider/fider/app/models/enum"
	"github.com/getfider/fider/app/models/query"
	"github.com/getfider/fider/app/pkg/bus"
	"github.com/getfider/fider/app/pkg/errors"
	"github.com/getfider/fider/app/pkg/validate"
	"github.com/getfider/fider/app/pkg/web"
	"github.com/getfider/fider/app/tasks"
)

// A decision applies to the submitted content and existing staff reply the
// reviewer saw. New votes and comments do not invalidate an open review.
func reviewRevision(p *entity.Post) string {
	h := sha256.New()
	fmt.Fprintf(h, "%d:%d:%d:%q:%q", p.ID, p.User.ID, p.Status, p.Title, p.Description)
	if p.Response != nil {
		fmt.Fprintf(h, ":%d:%q", p.Response.RespondedAt.UnixMicro(), p.Response.Text)
	}
	return fmt.Sprintf("%x", h.Sum(nil))
}

// ReviewPage is a staff-only queue, separate from Fider's moderation inbox.
func ReviewPage() web.HandlerFunc {
	return func(c *web.Context) error {
		posts := &query.SearchPosts{
			ModerationFilter: "approved", View: "recent", Limit: "all",
			Statuses: []enum.PostStatus{enum.PostOpen, enum.PostPlanned, enum.PostStarted, enum.PostCompleted, enum.PostDeclined, enum.PostDuplicate},
		}
		tags := &query.GetAllTags{}
		if err := bus.Dispatch(c, posts, tags); err != nil {
			return c.Failure(err)
		}

		ideas := make([]web.Map, 0, len(posts.Result))
		for _, p := range posts.Result {
			response, reviewer := "", ""
			if p.Response != nil {
				response = p.Response.Text
				if p.Response.User != nil {
					reviewer = p.Response.User.Name
				}
			}
			ideas = append(ideas, web.Map{
				"number": p.Number, "title": p.Title, "slug": p.Slug, "description": p.Description,
				"author": p.User.Name, "createdAt": p.CreatedAt, "tags": p.Tags, "status": p.Status,
				"votes": p.VotesCount, "comments": p.CommentsCount, "revision": reviewRevision(p),
				"response": response, "reviewer": reviewer,
			})
		}
		c.Response.Header().Set("Cache-Control", "private, no-store")
		return c.Page(http.StatusOK, web.Props{Title: "评审工作台", Page: "Review/Review.page", Data: web.Map{"ideas": ideas, "tags": tags.Result}})
	}
}

// ReviewIdea only handles the initial decision. Later transitions and edits
// remain available through the existing post detail page.
func ReviewIdea() web.HandlerFunc {
	return func(c *web.Context) error {
		var input struct {
			Number   int             `route:"number" json:"-"`
			Status   enum.PostStatus `json:"status"`
			Text     string          `json:"text"`
			Revision string          `json:"revision"`
		}
		if err := c.Bind(&input); err != nil || input.Number <= 0 || input.Revision == "" {
			return c.HandleValidation(validate.Failed("评审信息不完整，请刷新后重试。"))
		}
		if input.Status != enum.PostPlanned && input.Status != enum.PostDeclined {
			return c.HandleValidation(validate.Failed("请选择征用或未采纳。"))
		}
		if input.Status == enum.PostDeclined && input.Text == "" {
			return c.HandleValidation(validate.Failed("请填写未采纳的理由。"))
		}
		if !utf8.ValidString(input.Text) || strings.ContainsRune(input.Text, 0) || utf8.RuneCountInString(input.Text) > 500 {
			return c.HandleValidation(validate.Failed("请填写 500 字以内的有效回复。"))
		}

		// Check the revision under a row lock in the same transaction as the
		// update. Only one concurrent reviewer can send a status change.
		post := &query.GetPostByNumber{Number: input.Number, ForUpdate: true}
		if err := bus.Dispatch(c, post); err != nil && errors.Cause(err) != app.ErrNotFound {
			return c.Failure(err)
		}
		p := post.Result
		if p == nil || !p.IsApproved || p.Status != enum.PostOpen || input.Revision != reviewRevision(p) {
			return c.JSON(http.StatusConflict, web.Map{"errors": validate.Failed("投稿内容或状态已变化，请刷新后重新核对。").Errors})
		}
		if err := bus.Dispatch(c, &cmd.SetPostResponse{Post: p, Status: input.Status, Text: input.Text}); err != nil {
			return c.Failure(err)
		}
		c.Enqueue(tasks.NotifyAboutStatusChange(p, enum.PostOpen))
		return c.Ok(web.Map{"status": p.Status, "response": input.Text, "reviewer": c.User().Name})
	}
}
