# 核对漏收的征用通知

适用于已知帖号、已配置 Fider 回调和积分服务的单站试点。按帖号读取当前 Fider 状态与账本，默认只报告。只允许补记当天新发、当天征用且证据齐全的帖子。没有定时扫描或自动处理历史记录。

## 先运行隔离演示

在仓库根目录执行以下命令。需要 Node.js 22.18+ 和 Docker Compose，不需要常驻站点的密钥。

```sh
cd points-service
npm ci --ignore-scripts
npm run check
npm test
npm run test:integration
```

[联调脚本](../scripts/idea-webhooks/ledger.mjs)在临时 Fider 停用状态回调，保留发帖回调，发帖后再由评审征用。对比 REST 和账本时应报告 `missing-adoption`。预览和模拟作者冲突均没有新增接收记录。补记后产生 10 分提交和 50 分征用，再次对账无新增接收记录。恢复回调并重放迟到通知后仍然合计 60 分。

## 按帖核对

在核对机被 Git 忽略的 `.env` 中单独配置下面几项。先确认 Fider 和积分服务确实属于同一站点，避免混用数据库。升级积分服务代码并重启后再执行。

| 变量 | 用途 |
| --- | --- |
| FIDER_BASE_URL、FIDER_API_KEY | 可信的 Fider 站点根地址和有权读取帖子的 API Key |
| FIDER_SOURCE、FIDER_TENANT_ID | 与积分服务完全一致的来源和租户 |
| POINTS_BASE_URL | 受信任的积分服务根地址，默认 `http://127.0.0.1:3010` |
| POINTS_REVIEW_TOKEN | 读取按帖账本，仅供受信任的评审端使用 |
| POINTS_WEBHOOK_TOKEN | 指定 `--apply` 时才需要，用于投递经核对的征用事件 |

返回仓库根目录，分别执行预览和补记。命令中的 12、15 是示例帖号。只有第二条命令可以写入。非回环地址要求 HTTPS，拒绝重定向。

```sh
node --env-file=.env scripts/idea-webhooks/reconcile.mjs 12 15
node --env-file=.env scripts/idea-webhooks/reconcile.mjs --apply 12
```

[核对脚本](../scripts/idea-webhooks/reconcile.mjs)逐条输出帖号、状态、新增流水行数，补记成功时附接收编号。退出码 0 表示已入账或本次已补，2 表示发现缺失或待核验，1 表示读取或写入失败。中途失败时先重新预览，某些帖子可能已成功。

| 结果 | 应如何处理 |
| --- | --- |
| missing-adoption | 账本缺征用记录。复核实际评审决定，再对该帖执行补记 |
| recovered、already-recorded | 已补记或之前已记。通过站内榜单复核，提交分仍受每日上限约束 |
| identity-conflict、author-conflict | 来源、租户、帖号或作者不一致，检查接入配置 |
| missing-receipt、missing-evidence、check-date | 缺发帖回调、评审身份、日期证据或跨天，交给评审核实 |
| needs-review、unsupported-status、changed | 标题变更、暂停、关闭、状态变化或已有发布证据等，停止自动补记 |
| check-source | 请求失败、权限异常或并发冲突。核对站点和账本，重新预览 |

## 如何防止多记

比对原始发帖标题的摘要、作者 ID、当前帖号、可见状态、评审回复人和时间。只有当前状态为 `planned`、创建和回复都在北京时间当天的帖子才可能通过。写入前重读帖子，复查状态及回复。积分服务在站点事务锁内再次检查赛季日期、暂停及既有记录，沿用原奖励唯一约束。接收记录中的 `reconciledBoard` 和 `respondedAt` 标明此次补记的依据。

两个系统之间没有分布式事务。现有接口只能看到最新回复，无法证明所有中间状态或首次征用时刻。对账不推断执行人，不补发布奖励，不把 404 当作删帖，也不回填历史日期。并发修改后应重新核对。
