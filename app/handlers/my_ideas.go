package handlers

import (
	"net/http"
	"time"

	"github.com/getfider/fider/app/models/enum"
	"github.com/getfider/fider/app/models/query"
	"github.com/getfider/fider/app/pkg/bus"
	"github.com/getfider/fider/app/pkg/web"
)

// MyIdeas uses the authenticated author and tenant, never a caller-provided identity.
func MyIdeas() web.HandlerFunc {
	return func(c *web.Context) error {
		posts := &query.SearchPosts{
			MyPostsOnly: true, View: "recent", Limit: "all",
			Statuses: []enum.PostStatus{enum.PostOpen, enum.PostPlanned, enum.PostStarted, enum.PostCompleted, enum.PostDeclined, enum.PostDuplicate},
		}
		tags := &query.GetAllTags{}
		if err := bus.Dispatch(c, posts, tags); err != nil {
			return c.Failure(err)
		}
		// Send only list fields. Counts are for all the author's submissions, including older seasons.
		ideas := make([]web.Map, 0, len(posts.Result))
		zone := time.FixedZone("UTC+8", 8*60*60)
		for _, p := range posts.Result {
			if p.User.ID != c.User().ID {
				continue
			}
			likes := p.VotesCount
			if p.HasVoted && likes > 0 {
				likes--
			}
			ideas = append(ideas, web.Map{
				"number": p.Number, "title": p.Title, "slug": p.Slug, "day": p.CreatedAt.In(zone).Format("2006-01-02"),
				"status": p.Status, "isApproved": p.IsApproved, "tags": p.Tags,
				"likes": likes, "votes": p.VotesCount, "comments": p.CommentsCount,
			})
		}
		c.Response.Header().Set("Cache-Control", "private, no-store")
		return c.Page(http.StatusOK, web.Props{Title: "我的点子", Page: "MyIdeas/MyIdeas.page", Data: web.Map{"ideas": ideas, "tags": tags.Result}})
	}
}
