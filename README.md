
# Idea’s Hub · 点子征用、积分账本与赛季榜

**离线互动 Demo**　[生成单文件演示，按六步走完投稿和评审](docs/idea-hub-demo.md)。构建后用浏览器打开即可。仅使用虚构数据，重置或刷新可重新演示。

Fider 负责收集点子、评审征用和记录制作状态。独立的积分服务按月汇总每个人的提交分、征用分和发布分。在站内打开“我的积分”即可核对自己的每笔奖励和扣回原因。

**本机常驻站**　[启动、备份与恢复](docs/idea-hub-local.md) · 独立的本机版本使用两个持久化数据卷，自动备份投稿和积分。旧测试环境不会同步更新。

**站内排行榜**　[站内使用与源码联调](docs/idea-hub-site.md) · 登录后从主页打开排行榜，查看本站排名和自己的积分流水。本机版本已接通回调，正式部署仍需配置。

**视频投稿**　从首页粘贴分享文案，补一句推荐理由。列表和详情直接显示视频来源、适用对象与复刻难度。[查看操作和验收步骤](docs/idea-hub-site.md#视频投稿)

**评审工作台**　管理员和协作者从顶部导航进入，筛选视频、查看原帖并确认征用或填写未采纳理由。[评审流程、权限与复测](docs/idea-hub-site.md#评审工作台)

**选择分类**　成员可在投稿时多选公开分类，私有标签留给评审。[五个分类和管理员配置方法](docs/idea-hub-site.md#分类和权限)

**我的点子**　[个人投稿列表](docs/idea-hub-site.md#我的点子)可按状态、获赞和评论找回自己的点子，收到的赞会扣除本人投票。

**积分商城预览**　[六件样品、心愿单与兑换试算](docs/idea-hub-site.md#积分商城预览)。奖品和分值均为示例，暂不开放兑换，试算不会扣分。

下面是[独立积分演示](points-service/README.md)的截图。它使用三个月的虚构记录，与站内榜单分开。

![演示赛季榜，点击成员可核对每笔积分](docs/idea-hub-leaderboard.png)

### 从一个例子看懂流程

一位同事发帖，两位成员留言认领，评审选中第二条评论并将帖子改为制作中。测试从评论作者识别执行人，并保留原提议人和评审人的独立身份。如果后来只编辑评审回复，Fider 不会再推送状态变更。积分服务需要保存确认记录，并在信息冲突时暂停分账。

| 阶段 | 已经验证的结果 | 复测与证据 |
| --- | --- | --- |
| P0-1 · 私有站点 | 受邀成员可提交。管理员可见私有评审标签。筛选状态需显式指定 `view=recent` | [权限矩阵与 API 示例](docs/idea-hub-api.md) |
| P0-2 · 事件通知 | 发帖、评论、改状态、删帖都能触发通知。模拟接收故障后，通过接口找回两条漏收评论 | [故障恢复记录](docs/idea-hub-webhooks.md) · [四类请求样例](docs/idea-hub-webhooks.json) |
| P0-3 · 评审和认领 | 三种身份可以区分。重复投稿合并到制作中的原帖时按人去重，已完成的原帖不增加票数 | [认领与合并验证](docs/idea-hub-workflow.md) · [实测数据](docs/idea-hub-workflow.json) |
| P1-1 · 积分账本 | PostgreSQL 持久化、每日上限、并发去重、分账和跨月冲正 | [运行方法、规则和接口](points-service/README.md) |
| P1-2 · 赛季榜 | 按月切换、并列排名、搜索成员、分类查看流水和冲正原因 | [页面验收步骤](points-service/README.md#体验赛季榜) · [真实回调联调](scripts/idea-webhooks/ledger.mjs) |
| P1-3 · 征用对账 | 按帖号预览漏收，核对当日证据，重复补记不多发 | [复测、操作与限制](docs/idea-hub-reconciliation.md) |

下一步需确认常驻环境的投递地址和上线配置。完整范围见[功能清单、待定规则和开发顺序](docs/idea-hub.md)。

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
