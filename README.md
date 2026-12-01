# dsh-qwenplan-usage

DeepSeek Harness (DSH) 插件：在侧边栏和输入框显示**千问 Token Plan** 的剩余额度，用官方 CLI 的 device-code 流程授权 —— 不需要 Cookie、不需要浏览器、也不用安装 CLI。

A DSH plugin that shows the remaining **Qwen Token Plan** credit in the sidebar and beside the composer. Authorization uses the official CLI's device-code flow: no cookie, no browser, no CLI install.

## 功能 / Features

- **侧边栏面板**：套餐、剩余天数、月用量条、剩余/总量、重置时间、加油包列表。
- **输入框跑道环**：剩余额度一眼可见；点开是浮窗（套餐、剩余、重置、加油包、刷新），点击切到完整用量页。
- **手机/任意浏览器授权**：宿主只打印一条 `account.qianwenai.com` 链接，授权完成后页面 2 秒内自动刷新。
- **模型门控**：只有 Qwen 路由的会话才显示跑道环，Grok 会话显示 Grok 自己的环。
- **`/qwenplan-usage` 命令**：在聊天里查看额度，未连接时直接给出授权链接。

## 安装 / Install

```bash
dsh plugin add dsh-qwenplan-usage
```

或在 `plugin_manager` 里 `install_bundle target=github:yangecool/dsh-qwenplan-usage`，或本地目录。

## 授权 / Authorization

1. 点侧边栏的 Qwen 图标，或输入框旁的跑道环。
2. 点“连接”，复制弹出的链接，在**任意浏览器**打开并登录千问账号。
3. 确认后回到 DSH，页面自动显示额度。

授权令牌只保存在本机 DSH 凭据库（`qwenplan-usage/session`），只用于向 `*.qianwenai.com` 发请求；不会下发到浏览器，也不会写日志。

## 数据来源 / Data source

额度来自千问 Token Plan 自己的网关（与官方 CLI 相同）：

```
device flow      https://t.qianwenai.com/cli/device/{code,token}
派生访问令牌      POST https://cli.qianwenai.com/data/v2/api.json  (GenerateCLIAccessToken)
额度/套餐/配额     POST https://cs-data.qianwenai.com/cli/api.json  (BroadScopeAspnGateway)
加油包           POST https://cli.qianwenai.com/data/v2/api.json  (DescribeFrInstances)
```

协议逻辑移植自 [`@qianwenai/qianwen-cli`](https://github.com/QianWen-AI/qianwen-cli) v1.12.0（Apache-2.0），详见 [`NOTICE`](./NOTICE)。

## 配置 / Configuration

全部可选，在插件配置或 `cordis.patch.yml` 里覆盖：

| 键 | 默认 | 说明 |
|---|---|---|
| `authUrl` | `https://t.qianwenai.com` | device flow 基址 |
| `apiUrl` | `https://cli.qianwenai.com` | 派生令牌 / 加油包基址 |
| `csDataUrl` | `https://cs-data.qianwenai.com` | 额度网关基址 |
| `commodityCode` | `sfm_tokenplansolo_public_cn` | 个人版套餐 |
| `addonCode` | `sfm_tokenplanteamsaddon_dp_cn` | 加油包 |
| `cacheMs` | `60000` | 额度缓存 |
| `pollMs` | `15000` | 就绪态轮询间隔 |
| `timeoutMs` | `20000` | 单次上游超时 |
| `userAgent` | `qwen-cli/1.12.0` | 与移植基线对齐 |

## 开发 / Development

```bash
node --test          # 41 个单元/集成测试，全部打在本地假上游上，不碰真网络
node --check lib/client.js
```

- `lib/auth.js`：device flow + PKCE + 派生令牌
- `lib/api.js`：flat / cs-data 两条网关调用
- `lib/parse.js`：纯解析层
- `lib/session.js`：授权状态机与缓存
- `lib/index.js`：宿主路由与命令
- `lib/client.js`：侧边栏图标、用量页、输入框跑道环（模块加载器格式，无需构建）

## 许可 / License

MIT。`assets/qwen-logo.svg`：Qwen logo，Mr. Ibrahem，CC0，via Wikimedia Commons；协议逻辑来自 Apache-2.0 的官方 CLI，见 [`NOTICE`](./NOTICE)。