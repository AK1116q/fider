
# Idea’s Hub · Fider 接入验证

这个分支记录了如何用 Fider 收集点子、评审征用、确认执行人和处理重复投稿。目标是让后续的积分服务能回答三个问题——谁提出了点子、谁确认征用、谁负责执行。

**P0 三项本地验证已通过。** 本分支提供可重复运行的测试、数据样例和验收记录。Fider 的产品界面和服务端业务代码保持原样。认领按钮、积分账本、排行榜、兑换和企微登录尚未实现。

### 从一个例子看懂流程

一位同事发帖，两位成员留言认领，评审选中第二条评论并将帖子改为制作中。测试从评论作者识别执行人，并保留原提议人和评审人的独立身份。如果后来只编辑评审回复，Fider 不会再推送状态变更。积分服务需要保存确认记录，并在信息冲突时暂停分账。

| 阶段 | 已经验证的结果 | 复测与证据 |
| --- | --- | --- |
| P0-1 · 私有站点 | 受邀成员可提交。管理员可见私有评审标签。筛选状态需显式指定 `view=recent` | [权限矩阵与 API 示例](docs/idea-hub-api.md) |
| P0-2 · 事件通知 | 发帖、评论、改状态、删帖都能触发通知。模拟接收故障后，通过接口找回两条漏收评论 | [故障恢复记录](docs/idea-hub-webhooks.md) · [四类请求样例](docs/idea-hub-webhooks.json) |
| P0-3 · 评审和认领 | 三种身份可以区分。重复投稿合并到制作中的原帖时按人去重，已完成的原帖不增加票数 | [认领与合并验证](docs/idea-hub-workflow.md) · [实测数据](docs/idea-hub-workflow.json) |

下一项是 **P1-1 积分账本**。首先用测试明确何时发分、重复通知如何避免重复计分、合并后怎样撤销已发分。完整范围见[功能清单、待定规则和开发顺序](docs/idea-hub.md)。

### 从零复测

准备 Git、Node.js 22 或更高版本、已启动的 Docker Linux 容器引擎和支持 `docker compose up --wait` 的 Compose。下面的测试只使用 Node.js 标准库，无需安装项目依赖或提供管理员密钥。

```sh
git clone --branch docs/idea-hub-baseline --single-branch https://github.com/AK1116q/fider.git idea-hub
cd idea-hub
node --test scripts/idea-webhooks/claim.test.mjs
node scripts/idea-webhooks/run.mjs
node scripts/idea-webhooks/run.mjs --workflow
```

第一条 Node 命令检查认领判定。后两条命令分别运行事件联调和三人协作演示。成功时会看到 `PASS` 和 JSON 结果，进程退出码为 0。首次运行可能需要下载镜像。

两项联调使用固定的 **Fider v0.43.0** 镜像，独立创建临时站点、数据库、测试邮箱和回调接收器。它们不发布端口，结束后清理测试环境。无需启动仓库根目录的 Compose。测试覆盖该版本的接口行为，未从当前 Fork 源码构建镜像。

已有本机私有测试站点时，可以另外运行 [P0-1 只读检查](docs/idea-hub-api.md#只读复测)。真实密钥只放在受 Git 忽略的本地 `.env`。公开样例只含虚构测试数据。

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
