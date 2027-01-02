# Idea Hub · 从视频灵感到团队选题

成员可以分享视频链接或文字点子，同事投票、评论，评审决定是否征用。投稿人能看到处理结果，也能查到每笔奖励。

**当前进度**　投稿、评审、积分和站内排行榜已在本机跑通。离线互动 Demo 可直接演示，商城仅供试算，尚未正式上线。

## 体验一次投稿

按[离线 Demo 说明](docs/idea-hub-demo.md)生成单个 HTML 文件。打开后点击「开始演示」，跟随向导切换虚构身份。演示无需联网，刷新即可重来，不会写入站点数据库。

1. **投稿与互动**　陈晨提交「用一盏台灯拍出三种产品光影」，苏晴投票并留言。
2. **评审与反馈**　林晓确认征用。陈晨在「我的点子」看到「计划中」和评审回复。若选择不采纳，评审需说明原因。
3. **积分与试算**　按示例规则，征用后陈晨获得提交分 10 分和征用分 50 分，从 60 分升至 120 分。试算两份曲奇后，排行榜仍显示 120 分。

**试点前需要确认**　哪些成员先试用、谁负责评审及多久回复、积分规则与奖品预算如何定、使用什么服务器和登录方式。视频制作和发布流程暂缓开发。

![离线互动 Demo 的灵感广场和演示向导，使用虚构数据](docs/idea-hub-demo.png)

## 本机站与功能进度

[本机常驻站](docs/idea-hub-local.md)使用独立的主站库和积分库，已接通四类事件通知，支持自动备份，已完成恢复演练。测试邮箱和回调配置仅供本机使用。

| 使用者 | 已可使用的功能 |
| --- | --- |
| 投稿人 | [视频投稿](docs/idea-hub-site.md#视频投稿)、文字点子和[五个公开分类](docs/idea-hub-site.md#分类和权限)。在[我的点子](docs/idea-hub-site.md#我的点子)查看进度、获赞和评论 |
| 评审 | 管理员和协作者可在[评审工作台](docs/idea-hub-site.md#评审工作台)筛选投稿，确认征用或说明未采纳理由 |
| 全体成员 | 查看[站内月榜与本人积分明细](docs/idea-hub-site.md)，在[积分商城](docs/idea-hub-site.md#积分商城预览)收藏样品、试算数量。暂不下单或扣分 |

## 早期技术验证

下表保留接口与积分服务的验证记录。认领和发布分账仅在隔离环境验证过，未纳入当前产品演示。另有[独立积分演示](points-service/README.md)及[示例榜单截图](docs/idea-hub-leaderboard.png)，使用单独的虚构记录。

| 阶段 | 已经验证的结果 | 复测与证据 |
| --- | --- | --- |
| P0-1 · 私有站点 | 受邀成员可提交。管理员可见私有评审标签。筛选状态需显式指定 `view=recent` | [权限矩阵与 API 示例](docs/idea-hub-api.md) |
| P0-2 · 事件通知 | 发帖、评论、改状态、删帖都能触发通知。模拟接收故障后，通过接口找回两条漏收评论 | [故障恢复记录](docs/idea-hub-webhooks.md) · [四类请求样例](docs/idea-hub-webhooks.json) |
| P0-3 · 评审和认领 | 三种身份可以区分。重复投稿合并到制作中的原帖时按人去重，已完成的原帖不增加票数 | [认领与合并验证](docs/idea-hub-workflow.md) · [实测数据](docs/idea-hub-workflow.json) |
| P1-1 · 积分账本 | PostgreSQL 持久化、每日上限、并发去重、分账和跨月冲正 | [运行方法、规则和接口](points-service/README.md) |
| P1-2 · 赛季榜 | 按月切换、并列排名、搜索成员、分类查看流水和冲正原因 | [页面验收步骤](points-service/README.md#体验赛季榜) · [真实回调联调](scripts/idea-webhooks/ledger.mjs) |
| P1-3 · 征用对账 | 按帖号预览漏收，核对当日证据，重复补记不多发 | [复测、操作与限制](docs/idea-hub-reconciliation.md) |

详见[功能清单、验收记录和待定规则](docs/idea-hub.md)。

### 从零复测

准备 Git、Node.js 22 或更高版本、已启动的 Docker Linux 容器引擎和支持 `docker compose up --wait` 的 Compose。下面的测试只使用 Node.js 标准库，无需安装项目依赖或提供管理员密钥。

```sh
git clone --branch idea-hub https://github.com/AK1116q/fider.git idea-hub
cd idea-hub
node --test scripts/idea-webhooks/claim.test.mjs
node scripts/idea-webhooks/run.mjs
node scripts/idea-webhooks/run.mjs --workflow
```

第一条 Node 命令检查认领判定。后两条命令分别运行事件联调和三人协作演示。成功时会看到 `PASS` 和 JSON 结果，进程退出码为 0。首次运行可能需要下载镜像。

两项联调使用固定的 **Fider v0.43.0** 镜像，独立创建临时站点、数据库、测试邮箱和回调接收器。它们不发布端口，结束后清理测试环境。无需启动仓库根目录的 Compose。测试覆盖该版本的接口行为，未从当前 Fork 源码构建镜像。

已有本机私有测试站点时，可以另外运行 [P0-1 只读检查](docs/idea-hub-api.md#只读复测)。真实密钥只放在受 Git 忽略的本地 `.env`。公开样例只含虚构测试数据。

复测 **P1-1 和 P1-2** 还需要 Node.js 22.18+ 和 npm。在上述仓库根目录继续执行以下命令。

```sh
cd points-service
npm ci --ignore-scripts
npm run check
npm test
npm run test:integration
```

---

## 上游 Fider 项目说明

下方保留上游的产品介绍、安装方式和贡献指南。上游的构建徽章仅反映 Fider 项目自身的构建状态。

<p align="center">
  <a href="https://fider.io/" target="_blank">
    <img src="etc/fiderlogo.png" width="300" alt="Fider">
  </a>
</p>

<p align="center">
    <a href="https://fider.io/">Fider.io</a> •
    <a href="https://feedback.fider.io">Fider Feedback</a> •
    <a href="https://demo.fider.io">Fider Demo</a> •
    <a href="https://docs.fider.io">Docs</a> •
    <a href="https://github.com/getfider/fider/blob/main/CONTRIBUTING.md">Contributing</a>
</p>

<br/>
<br/>

<img src="etc/fidergithub.png">

<br/>
<br/>

[![build](https://github.com/getfider/fider/actions/workflows/build.yml/badge.svg)](https://github.com/getfider/fider/actions/workflows/build.yml)

# Fider is a feedback portal for feature requests and suggestions.

__Give your customers a voice and let them tell you what they need. Spend less time guessing and more time building the right product.__

# Getting Started

## ☁️ **Fider Cloud**

The easiest and quickest way to get started. A fully managed services by the creators of Fider to help you get started in minutes. Forget about managing software updates and patches, we do it all for you! [Sign up now](https://fider.io/#get-started)

## 🏢 **Self-Hosted**

Install Fider on your own servers, in your own infrastructure. It's totally free, but of course you're responsible for everything. [Learn how](https://docs.fider.io/self-hosted/)

If you do self-host and enjoy Fider, please [let us know where you're using it](https://github.com/getfider/fider/issues/899) - we really appreciate it 🙏

# 💰 Donations and Sponsors

Support the development of Fider to help us make it the best feedback tool! You can set up donations as small or large as you want to help us keep Fider going. [Donate](https://opencollective.com/fider)

If your organization uses Fider, consider becoming a sponsor - set up a monthly donation and get your logo and link on the README. [Become a sponsor](https://opencollective.com/fider)

<br/>
<br/>

# Contributors

This project exists thanks to all the amazing people who contribute!

<a href="https://github.com/getfider/fider/graphs/contributors"><img src="https://opencollective.com/fider/contributors.svg?width=890&button=false" /></a>

Read our [CONTRIBUTING](CONTRIBUTING.md) guide to learn how you can contribute to Fider.

<br/>
<br/>
