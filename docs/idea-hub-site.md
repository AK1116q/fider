# 在 Fider 站内看积分

登录后，点击顶部“排行榜”进入本站的 `/leaderboard`。用“所有反馈”或站点名称返回首页。这里使用 Fider 的会话和当前站点成员名称。点击“我的积分”可按提交、征用、发布或冲正查看本人的流水。可切换月份、刷新或搜索成员。

## 接入边界

- 仅在单站部署且已配置对应租户时显示入口。Fider 服务端从独立积分服务读取实时榜单，校验返回的来源、租户和模式，再按会话用户 ID 过滤掉其他人的流水。管理员也只看到自己的详细记录。其他成员可见姓名、名次、各类合计和总分。
- Fider 容器需要 `POINTS_URL`（积分服务的内部根地址）、`POINTS_VIEW_TOKEN`、`FIDER_SOURCE` 和 `FIDER_TENANT_ID`。后三项必须和积分服务一致。只读令牌只通过服务端环境注入，保存在被 Git 忽略的 `.env` 中。站点和账本须一一对应。
- 空榜说明本月没有积分流水。读取失败或来源不符显示不可用提示。站内不回退到虚构榜单。独立的 3010 页面仍可用于演示和本机核对。积分写入后重新打开榜单或点击刷新。
- 本轮只在隔离环境接通四类回调。常驻站仍需部署 Fork 产物、配置受控投递地址并验证权限。不要将测试站的私网放行设置移到常驻站。试点使用整月结果，读取超时 4 秒，最多 8 MiB，大站需分页。

## 从源码复测

切到本分支，在仓库根目录执行下列命令。示例使用 Linux、Go 1.27、C++ 编译工具、Node.js 24 和 Docker Compose。Go 服务端依赖 V8 和 CGO。请按 Docker 引擎的目标架构构建 Linux 可执行文件。

```sh
npm ci --ignore-scripts
npm ci --prefix points-service --ignore-scripts
mkdir -p tmp/idea-preview
go build -o tmp/idea-preview/fider .
npx lingui compile
NODE_ENV=production node esbuild.config.js
NODE_ENV=production npx webpack-cli
node scripts/idea-webhooks/run.mjs --site
```

[测试配置](../scripts/idea-webhooks/site.yaml)将当前源码编译出的可执行文件、前端资源、SSR 和迁移文件挂载到临时容器。每次修改后重新构建。[站内测试](../scripts/idea-webhooks/site.mjs)创建私有站点、邀请成员并配置回调。用真实 Fider 发帖、征用、删除，核对空榜、读取失败、匿名访问限制、他人流水隔离和作者 0 → 60 → 0 的变化。测试项目不开放宿主机端口，结束后清理。

另在独立测试站使用 1250 和 375 像素宽度验证了导航、展开个人流水和返回首页。两笔征用合计 120 分，页面展示四条记录。此结果仅代表测试站。

## 投稿弹窗

首页打开投稿弹窗，光标进入上方的标题栏。可以先粘贴视频链接，也可以直接描述想法。正文不会写入标题，标题只参与校验和相似帖查询。两栏分别保留草稿，提交成功后清理。旧版已写入草稿的标题会原样保留，以免删除用户手写的内容。

在仓库根目录执行 `npx jest --runInBand public/pages/Home/components/ShareFeedback.spec.tsx`。已通过 10 项测试，覆盖空标题、中文长度校验、未登录时的提交限制和两栏独立编辑。

在 Fork 测试站通过以下浏览器复测。

1. 在富文本框粘贴 `https://example.com/video?id=5`，标题保持为空，提交按钮禁用。
2. 手填标题后清空正文，标题保持原值。切到 Markdown，填入链接与推荐理由。清空标题，确认正文不变。
3. 补回标题，切回富文本。关窗重开、刷新页面后分别核对两栏，再提交并通过帖子接口核对保存内容。

## 分类和权限

| 在哪里 | 谁可以使用 | 操作 |
| --- | --- | --- |
| 投稿弹窗的“选择分类” | 普通成员、协作者、管理员 | 公开分类可选多个，可不选。再次点击取消，刷新后保留所选项 |
| 详情页的“编辑标签” | 协作者、管理员 | 给帖子加减现有标签，包括私有评审标签。没有已选标签时显示添加入口 |
| 后台 `/admin/tags` | 管理员维护，协作者可查看 | 创建、改名、设置可见性或删除标签 |

管理员在 Fider 容器配置 `POST_CREATION_WITH_TAGS_ENABLED=true` 并重新创建应用容器。开关默认关闭，本分支只在隔离联调配置中开启。投稿组件仅展示公开标签，评审标签在详情页维护，未改变原有后端角色权限。

管理员可手工添加，或在本机被 Git 忽略的 `.env` 中设置 `FIDER_BASE_URL` 和管理员的 `FIDER_API_KEY`。先在仓库根目录预览，再按需应用。

```sh
node --env-file=.env scripts/idea-webhooks/categories.mjs
node --env-file=.env scripts/idea-webhooks/categories.mjs --apply
```

[分类脚本](../scripts/idea-webhooks/categories.mjs)只补缺少的公开分类，保留原颜色与现有标签。目标为视频选题、对标素材、产品业务点子、流程提效、客户洞察。同名私有标签会让脚本在写入前停下，不会改变可见性。

`--site` 联调覆盖三种角色，验证普通成员能带公开分类投稿、不能提交私有标签或修改已发帖标签，协作者能加私有标签，管理员能移除，两个非管理员角色均不能创建或删除标签。角色变化后重新登录。重复执行分类配置没有新增记录。另在桌面和手机宽度核对选择、草稿恢复和提交结果。
