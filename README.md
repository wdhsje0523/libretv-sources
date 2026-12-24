# LibreTV 合规订阅源（GitHub 版）

用于托管**本人拥有或已获得内容授权**的点播接口（Apple CMS）与直播列表（M3U），通过 GitHub Actions 定时校验并生成 LibreTV 可订阅的 `sources.json`。

> 本仓库不包含、也不采集任何第三方未授权影视采集站地址。请只登记自有媒体库、自建 IPTV 或已获授权的公开接口。

## 文件结构

```text
.
├── .github/workflows/update-sources.yml  # GitHub Actions 定时/推送流水线
├── sources.config.json                   # 你维护的合规源清单（唯一需要编辑的文件）
├── scripts/build_sources.js              # 校验公网地址、去重、生成订阅文件（可选探活）
├── sources.json                          # 自动生成的 LibreTV 订阅地址目标文件
└── health.json                           # 自动生成的时间戳与探活报告
```

## 本地生成与调试

需要 Node.js 18+（无需安装任何依赖）：

```bash
node scripts/build_sources.js
CHECK_ALIVE=1 node scripts/build_sources.js
```

脚本会过滤内网/回环地址、按 URL 去重、限制点播源 ≤100、直播源 ≤50，输出 LibreTV-SourceList JSON（version 2）。

## 订阅地址

仓库公开后，LibreTV「设置 → 源管理 → 数据源订阅」填入：

```text
https://raw.githubusercontent.com/wdhsje0523/libretv-sources/main/sources.json
```

## 定时任务

`.github/workflows/update-sources.yml` 默认在**每天北京时间 07:00**（UTC 23:00）运行，也可在仓库 Actions 页面点「Run workflow」手动触发；推送 `sources.config.json` 变更同样会触发。

- 若希望 GitHub 侧产物自动同步到 Gitee：在仓库 Settings → Secrets and variables → Actions 新增 secret `GITEE_PUSH_URL` = `https://<Gitee用户名>:<Gitee令牌>@gitee.com/<Gitee用户名>/<仓库名>.git`。未配置时该步骤自动跳过，不影响主流程。

## 维护源

编辑 `sources.config.json`，把自有或已授权源的 `enabled` 改为 `true` 并填好 `url`（点播源为 `https://.../api.php/provide/vod`，直播源为 `https://.../list.m3u`），提交推送即可。后续改远端列表后在 LibreTV 点订阅条目上的 ⟳ 同步。
