package handlers

import (
	"context"
	"fmt"
	"net/http"
	"testing"

	"github.com/getfider/fider/app/models/entity"
	"github.com/getfider/fider/app/models/enum"
	"github.com/getfider/fider/app/models/query"
	"github.com/getfider/fider/app/pkg/assert"
	"github.com/getfider/fider/app/pkg/bus"
	"github.com/getfider/fider/app/pkg/mock"
)

func TestReviewRevision(t *testing.T) {
	p := entity.Post{ID: 8, User: mock.AryaStark, Title: "One", Description: "Two"}
	version := reviewRevision(&p)
	p.VotesCount++
	p.CommentsCount++
	if reviewRevision(&p) != version {
		t.Fatal("engagement changed the review version")
	}
	p.Response = &entity.PostResponse{Text: "New staff reply"}
	if reviewRevision(&p) == version {
		t.Fatal("review would overwrite a new reply")
	}
}

func TestReviewRejectsIneligiblePostsEvenWithCurrentRevision(t *testing.T) {
	assert.RegisterT(t)
	for _, post := range []*entity.Post{
		{Number: 8, User: mock.AryaStark, Status: enum.PostOpen, IsApproved: false},
		{Number: 8, User: mock.AryaStark, Status: enum.PostStarted, IsApproved: true},
	} {
		bus.AddHandler(func(_ context.Context, q *query.GetPostByNumber) error {
			if !q.ForUpdate || q.Number != post.Number {
				t.Fatal("expected a lock on the post in the route")
			}
			q.Result = post
			return nil
		})
		body := fmt.Sprintf(`{"number":99,"status":"planned","revision":%q}`, reviewRevision(post))
		code, _ := mock.NewServer().OnTenant(mock.DemoTenant).AsUser(mock.JonSnow).
			AddParam("number", post.Number).ExecutePost(ReviewIdea(), body)
		if code != http.StatusConflict {
			t.Fatalf("expected conflict for ineligible post, got %d", code)
		}
	}
}
