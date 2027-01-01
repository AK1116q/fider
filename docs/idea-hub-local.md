# 本机常驻站和双库恢复

使用 [本机 Compose](../scripts/idea-local/compose.yaml) 启动 `idea-hub-local`。打开 [Idea Hub](http://127.0.0.1:3200/) 和[测试收件箱](http://127.0.0.1:8225/)。只绑定本机，邮件由 Mailpit 拦截。在网页上使用 127.0.0.1，入口会验证主机名。旧测试站、独立排行榜和集成测试项目都与这里隔离。迁移后请使用新地址，旧站的后续写入不会同步。

| 内容 | 保存位置 |
| --- | --- |
| 用户、帖子、评论、标签、SQL 附件和 Webhook | Docker 外部卷 `idea_hub_site_v1` |
| 积分、事件回执和赛季 | Docker 外部卷 `idea_hub_points_v1` |
| 成对备份 | `IDEA_BACKUP_DIR` 指向的本机私有目录 |
| 密钥、备份目录和构建版本 | 仓库外的私有 `.env` |

浏览器草稿、心愿单、测试收件箱、站点构建产物和密钥不在数据库备份里。数据库中也有敏感的回调设置。请将备份和配置限制为本人可读，单独妥善保管。不要提交、分享或挂进公开站点。要应对磁盘损坏还需另存一份受保护的异机备份。

## 已有环境的日常操作

以下 PowerShell 命令从仓库根目录运行。启动 Docker Desktop 后，服务按 `unless-stopped` 重启。请保留当前签出的代码、积分依赖以及 `tmp/idea-preview/<IDEA_RELEASE>` 下的构建产物。

```powershell
$config = Join-Path $env:LOCALAPPDATA 'IdeaHub\.env'
$stack = @('compose','--env-file',$config,'-f','scripts/idea-local/compose.yaml')
docker @stack ps
docker @stack up -d --wait
docker @stack run --rm --no-deps backup once
docker @stack logs --tail 12 backup
```

[备份脚本](../scripts/idea-local/backup.sh)在容器运行期间每 15 分钟检查一次。如果过去 24 小时没有完整备份，就分别执行两次 `pg_dump -Fc`。两份文件都通过校验和全量解码后，才将临时目录改名为 `pair-日期时间-随机后缀`，时间为 UTC。最近 25 小时没有完成标记时健康检查会失败。任务不自动清除历史文件，请定期检查空间和备份日志。失败时检查目录权限、磁盘和数据库状态，修复后手动执行一次备份。

日常热备保证各库内部一致，两库快照有短暂时间差。重要演示或迁移前应暂停投稿和评审，等待回调完成，手动备份后核对帖子与积分流水。当前版本沿用来源 `lab`、租户 1 和内部地址 `http://ledger:3010/webhooks/fider`。这是单站本机试点配置，测试邮箱与私网回调设置不适用于公网。

## 恢复演练

将下面的目录名替换为上一步成功输出的名称。演练创建随机命名、与常驻站无网络连接的临时项目，备份目录只读挂载。两库恢复后只显示汇总数，最后撤下临时项目。演练库使用临时内存，适合小规模试点。

```powershell
$pair = 'pair-YYYYMMDDTHHMMSSZ-XXXXXX'
docker @stack run --rm --no-deps backup verify $pair
node scripts/idea-local/drill.mjs $config $pair
```

真实恢复应使用空的新卷，保留原卷作为回退。先完成演练，再在维护窗口操作。设置 `IDEA_SITE_VOLUME` 和 `IDEA_POINTS_VOLUME` 指向两只新建且已确认空白的外部卷。只启动数据库，运行 `docker @stack up -d --wait db pointsdb` 后执行 `docker @stack run --rm --no-deps backup restore-empty $pair`。它先检查两个库，任一已有业务表就拒绝写入。恢复按库分别提交，一旦中途失败，请另建空卷重新演练。确认数据后再启动完整站点，核对登录、评审、积分和附件。

## 在其他电脑准备环境

1. 按[源码构建说明](idea-hub-site.md#从源码复测)准备 Linux 可执行文件和前端资源，包括积分服务的依赖。将 `fider`、`dist` 和 `ssr.js` 放入同一版本目录 `tmp/idea-preview/<版本名>/`。
2. 在仓库外建受限目录和独立的备份子目录。将 `IDEA_RELEASE` 设为版本目录名，`IDEA_BACKUP_DIR` 设为备份目录的绝对路径。Windows 上可用正斜杠。私有 `.env` 另需 `LAB_DB_PASSWORD`、`LAB_JWT_SECRET`、`POINTS_DB_PASSWORD`、`POINTS_WEBHOOK_TOKEN`、`POINTS_REVIEW_TOKEN`、`POINTS_VIEW_TOKEN`。新建环境使用独立随机值，数据库密码使用可直接放进连接字符串的字符。迁移时保留原配置和令牌，尤其要与已保存的回调一致。
3. 确认两个默认卷名尚未使用后，执行 `docker volume create idea_hub_site_v1` 和 `docker volume create idea_hub_points_v1`。需要还原数据时按上面的恢复流程先只启动数据库。新建空站可直接启动全部服务，再配置[分类和回调](idea-hub-site.md)。
4. 请勿把此配置叠加在临时联调项目上。不要运行清卷命令。原生集成测试继续使用自己的临时数据库。
