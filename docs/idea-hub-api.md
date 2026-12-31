# P0-1 · 私有站点与 REST API 验收

2026-12-31 在本地 Fider v0.43.0 通过。范围为邀请、权限、帖子字段、标签可见性和状态筛选。尚未验证 Webhook 投递和积分。

## 访问结果

站点已设为私有，关闭自助注册及公开订阅，保留邮箱登录。未经邀请的测试邮箱收到 `signUpAllowed=false`，尝试注册返回 403。另一名受邀测试员通过本机 Mailpit 收到邀请，完成资料并发帖。随后用邮箱验证码再次登录成功。

下表为不自动跟随重定向时的 HTTP 状态码。每列分别使用独立会话或单独的 Bearer 凭据。

| GET 路径 | 匿名 | 无效密钥 | 受邀成员 | 管理员密钥 |
| --- | ---: | ---: | ---: | ---: |
| /api/v1/posts | 307 | 400 | 200 | 200 |
| /api/v1/posts/1 | 307 | 400 | 200 | 200 |
| /api/v1/tags | 307 | 400 | 200 | 200 |
| /api/v1/users | 307 | 400 | 403 | 200 |

匿名请求跳转到 `/signin`。客户端应检查状态码和 JSON 类型，避免把登录页当成空列表。成员的标签目录、帖子列表和详情只包含公开的“视频选题”。管理员还可读取私有的“有效”。标签数组保存的是 slug，可从标签目录取名称。

## 状态过滤的复现与修正

同一帖子从 open 变更为 planned，发帖人保持不变。表格记录列表是否包含该帖。

| 查询参数 | 征用前 | 征用后 |
| --- | --- | --- |
| statuses=completed | 是，误匹配 | 是，误匹配 |
| view=recent&statuses=open | 是 | 否 |
| view=recent&statuses=planned | 否 | 是 |
| view=recent&statuses=open,planned | 是 | 是 |
| view=recent&statuses=completed | 否 | 否 |

[SearchPosts](../app/handlers/apiv1/post.go) 在省略 view 时选择 all。[getViewData](../app/services/sqlstore/postgres/common.go) 的 all 分支会覆盖显式状态。因此对账请求应明确使用 `view=recent` 并校验每条记录的 status。此次没有改动 Fider 本身。单独加“有效”不会自动把帖子改成 planned。

## 管理员读取的脱敏样例

以下保留了两次详情响应中与计分有关的字段，替换评审者名称，省略头像、时间等无关信息。示例编号仅用于本地演示。

```json
[
  {
    "id": 1, "number": 1, "status": "open", "votesCount": 1, "commentsCount": 0,
    "user": { "id": 2, "name": "点子测试员", "role": "visitor" },
    "tags": ["shi-pin-xuan-ti", "you-xiao"], "isApproved": true
  },
  {
    "id": 1, "number": 1, "status": "planned", "votesCount": 1, "commentsCount": 0,
    "user": { "id": 2, "name": "点子测试员", "role": "visitor" },
    "tags": ["shi-pin-xuan-ti", "you-xiao"], "isApproved": true,
    "response": {
      "text": "本地联调：已进入选题池，用于验证状态筛选和提议人归属。",
      "user": { "id": 1, "name": "评审测试员", "role": "administrator" }
    }
  }
]
```

使用 `number` 请求详情，按 `user.id` 归属原提议人。`response.user.id` 是处理状态的评审者，执行人要另行登记。审批标志 `isApproved` 和业务初审标签分别处理。

## 只读复测

此项用于检查已有的本机私有测试站点。没有站点时可直接运行 [README 中的隔离测试](../README.md#从零复测)。临时站点会在测试后清理。

1. 确认本机 3000 端口运行的是你自己的 Fider v0.43.0 私有测试站点，关闭自助注册。准备一条虚构测试帖，同时加一个公开分类标签和一个名为“有效”的私有标签。
2. 在仓库根目录创建本地 `.env`，使用 `FIDER_API_KEY` 保存该测试站点的管理员 API 密钥。若已有独立的本地环境文件，可在下一步替换文件路径。不要覆盖已有配置或提交密钥。
3. 使用 Node.js 22 或更高版本执行下方命令。末尾的 `1` 替换为测试帖的实际编号。脚本仅向 `http://localhost:3000` 发送 GET 请求，不打印凭据或响应正文。

```powershell
node --env-file=.env scripts/check-idea-api.mjs 1
```

出现三条 `PASS` 表示匿名与错误凭据、管理员读取、标签及筛选检查通过。脚本不会重复邀请、创建帖子或修改状态。成员权限和征用前后两次观察由本次实际操作记录。
