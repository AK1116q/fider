package handlers

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/getfider/fider/app/models/query"
	"github.com/getfider/fider/app/pkg/bus"
	"github.com/getfider/fider/app/pkg/env"
	"github.com/getfider/fider/app/pkg/web"
)

// Use a strict projection. Never forward receipt bodies or a second member's entries.
type boardEntry struct {
	ID       string `json:"id"`
	Day      string `json:"day"`
	Post     int    `json:"postNumber"`
	Kind     string `json:"kind"`
	Points   int    `json:"points"`
	Reverses string `json:"reverses,omitempty"`
	Reason   string `json:"reason,omitempty"`
}

type boardMember struct {
	ID        int          `json:"userId"`
	Name      string       `json:"name"`
	Rank      int          `json:"rank"`
	Total     int          `json:"total"`
	Submit    int          `json:"submit"`
	Adopted   int          `json:"adopted"`
	Published int          `json:"published"`
	Entries   []boardEntry `json:"entries,omitempty"`
}

type seasonBoard struct {
	Mode    string        `json:"mode"`
	Board   string        `json:"board"`
	Season  string        `json:"season"`
	Seasons []string      `json:"seasons"`
	Members []boardMember `json:"members"`
}

func readBoard(ctx context.Context, season, expected string) *seasonBoard {
	endpoint := strings.TrimRight(env.Config.PointsURL, "/") + "/api/leaderboard?mode=live"
	if season != "" {
		endpoint += "&season=" + url.QueryEscape(season)
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return nil
	}
	req.Header.Set("Authorization", "Bearer "+env.Config.PointsViewToken)
	client := http.Client{Timeout: 4 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	res, err := client.Do(req)
	if err != nil {
		return nil
	}
	defer res.Body.Close()
	var data seasonBoard
	if res.StatusCode != http.StatusOK || json.NewDecoder(io.LimitReader(res.Body, 8<<20)).Decode(&data) != nil ||
		data.Mode != "live" || data.Board != expected || data.Members == nil || (season != "" && season != data.Season) {
		return nil
	}
	return &data
}

// Leaderboard is available only through the authenticated site, including JSON navigation.
func Leaderboard() web.HandlerFunc {
	return func(c *web.Context) error {
		tenant := c.Tenant()
		if !env.HasLeaderboard(tenant.ID) {
			return c.NotFound()
		}
		c.Response.Header().Set("Cache-Control", "private, no-store")
		props := web.Props{Title: "赛季排行榜", Page: "Leaderboard/Leaderboard.page", Data: web.Map{"unavailable": true}}
		board := readBoard(c, c.QueryParam("season"), fmt.Sprintf("%s:%d", env.Config.PointsSource, tenant.ID))
		if board == nil {
			return c.Page(http.StatusOK, props)
		}
		users := &query.GetAllUsers{}
		if err := bus.Dispatch(c, users); err != nil {
			return c.Failure(err)
		}
		names := make(map[int]string)
		for _, u := range users.Result {
			names[u.ID] = u.Name
		}
		for i := range board.Members {
			m := &board.Members[i]
			m.Name = names[m.ID]
			if m.Name == "" {
				m.Name = fmt.Sprintf("成员 #%d", m.ID)
			}
			if m.ID != c.User().ID {
				m.Entries = nil
			}
		}
		props.Data = web.Map{"members": board.Members, "season": board.Season, "seasons": board.Seasons}
		return c.Page(http.StatusOK, props)
	}
}

// Rewards is a read-only preview. A season score is not a spendable balance.
func Rewards() web.HandlerFunc {
	return func(c *web.Context) error {
		tenantID := c.Tenant().ID
		if !env.HasLeaderboard(tenantID) {
			return c.NotFound()
		}
		c.Response.Header().Set("Cache-Control", "private, no-store")
		season := time.Now().In(time.FixedZone("UTC+8", 8*60*60)).Format("2006-01")
		data := web.Map{"season": season, "score": nil}
		board := readBoard(c, season, fmt.Sprintf("%s:%d", env.Config.PointsSource, tenantID))
		if board != nil {
			data["score"] = 0
			for _, m := range board.Members {
				if m.ID == c.User().ID {
					data["score"] = m.Total
					break
				}
			}
		}
		return c.Page(http.StatusOK, web.Props{Title: "积分商城", Page: "Rewards/Rewards.page", Data: data})
	}
}
