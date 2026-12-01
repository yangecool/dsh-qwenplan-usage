# dsh-qwenplan-usage 设计

[English](qwenplan-usage.md) | 中文（当前）

> 状态：设计评审中（未开工）。目标读者：作者 + 一位评审者。
> 决策前提：**不安装 `qianwen` CLI、不吃任何外部依赖**——把官方 CLI 里用得到的源码移植进插件。
> 移植基线：`QianWen-AI/qianwen-cli` tag **v1.12.0**（Apache-2.0）。

## 1. 背景与问题

[`dsh-qwen-plan-usage`](https://github.com/jasocheung/dsh-qwen-plan-usage) 已经证明了侧边栏额度 widget 的形态，但它的认证前提是**DSH 与浏览器同机**：宿主运行 `scripts/extract-cookie.mjs`，复制本机 Edge/Chrome 的 profile，用无头浏览器 CDP 解出 `qianwenai.com` 的 httpOnly Cookie。

在 minipc 当服务器、人从远端浏览器使用的部署下，这个前提不成立：

| 现象 | 原因 |
|---|---|
| 自动取 Cookie 必失败 | minipc 没有已登录的浏览器 profile |
| 只能手工粘贴 Cookie | 没有别的入口 |
| 换设备/换浏览器要重来 | Cookie 是浏览器 + 会话级的 |
| Cookie 是长期凭据 | 一旦泄漏等于控制台会话泄漏 |

额度确实在控制台会话里，但控制台不是唯一入口。官方 CLI 用的是 **device-code 授权 → 派生 CLI 访问令牌 → 调 cs-data 网关**，全程不需要浏览器，也不把凭据从任何地方搬过来。

## 2. 目标与非目标

**目标**

- **G1** 侧边栏面板入口 + 独立用量页（与 Grok 用量同型）：计划名、剩余天数、用量条（百分比 + 剩余/总量）、重置倒计时、加油包列表。
- **G2** 未授权时一键发起授权，widget 展示授权链接；用户在**任意设备**（手机 / 另一台电脑）完成授权后自动变为可用。
- **G3** 零外部依赖：不装 CLI、不读 Cookie、不启动浏览器；`npm` 依赖只有 `@deepseek-ai/schemastery`（Config）。
- **G4** 多设备一致：凭据、状态、缓存都在宿主。
- **G5** 安全：账号 token 只进 DSH 凭据库，绝不下发浏览器；日志与响应脱敏；所有路由走连接访问闸门。

**非目标**

- **N1** 不做模型路由 / web search（属于 `dsh-plugin-qwenai-cloud-cn`）。
- **N2** 不做账单、订单、明细、调用日志。
- **N3** 不 vendor 整个 CLI 包、不引入它的构建链：只移植用得到的协议逻辑，并保留出处注释。
- **N4** 不支持 Cookie 模式；旧插件保持原样，两者不共存。
- **N5** 本期不做团队版专用 UI，但数据结构与渲染允许 `seatTiers` 透出（见 §12）。

## 3. 方案选择：移植协议，不装 CLI

| 路径 | 做法 | 结论 |
|---|---|---|
| A. 适配官方 CLI | 宿主 `spawn("qianwen", …)`，解析 JSON | **否**：要求 minipc 装并维护一个 npm 全局包；多一层进程与 PATH 问题；用户明确不要 |
| **B. 内嵌协议**（采用） | 移植 v1.12.0 的 device flow、派生令牌与 cs-data 网关调用 | 无依赖、无进程、无浏览器；代价是协议无公开文档，需要把契约固定在代码与测试里 |
| C. 继续用 Cookie | 现状 | 否：见 §1，无解于远端部署 |

**B 的风险与缓解**

| 风险 | 缓解 |
|---|---|
| 协议是移植来的，上游改版会坏 | 契约写进本文与单测；失败时给出明确错误码（`UPSTREAM_*`），不静默 |
| 上游对 UA / client_id 有限制 | 直接用官方 UA `qianwen-cli/<version>`（与移植基线对齐），不自造标识 |
| 授权端点被限流 | 端点返回的 `interval` 是准绳；`slow_down` 时退避 +5s |
| 法律/合规 | 逻辑取自 Apache-2.0 源码：仓库放 `NOTICE`，README 注明来源与许可；插件自身仍为 MIT |

## 4. 架构

```
远端浏览器 (192.168.88.89:3080)
└─ sidebar.footer.action widget (client.js)
   ├─ GET  /qwenplan-usage/status
   ├─ POST /qwenplan-usage/connect
   ├─ POST /qwenplan-usage/cancel
   └─ POST /qwenplan-usage/sign-out
            │ 同源 fetch + 连接闸门
宿主插件 (lib/index.js)
   ├─ auth      device flow + 派生令牌（§5）
   ├─ usage     3 个 zelda 调用 + BSS 加油包（§6）
   ├─ cache     60s + 单飞
   └─ credentials  ← DSH 凭据库（accessToken 唯一落点）
            │
   https://t.qianwenai.com     /cli/device/*
   https://cli.qianwenai.com   /data/v2/api.json   （换派生令牌 / BSS）
   https://cs-data.qianwenai.com /cli/api.json     （额度）
```

- 宿主 `inject`: `["webServer", "connection", "commands", "credentials"]`。**不需要** `settings`、`systemPrompt`、`subprocess`。
- 客户端 `inject`: `["slots", "locale"]`；三处注册：`sidebar.panellist` 面板图标（id `qwenplan-usage`，order 30，和 Grok 用量同一位置）、`main` 里 keyed 的用量页、以及 `conversation.input.right` 的输入框圆环（order 30，在 Grok 圆环之后，弧长表示剩余额度，点击用 `ctx.layout.selectPanel` 打开用量页）。
- 不做自定义设置卡：配置项都是可选 `Config`，走 DSH 通用插件配置面。
- 不做模型引导：删掉旧插件的 `guidance.js` 与 `systemPrompt` 注入。

## 5. 认证：device flow + 派生令牌

### 5.1 协议（对齐 v1.12.0 源码）

```
1. client_id = UUID v4（官方即 ~/.qianwen/device；我们存进 DSH 凭据库）
2. POST {authUrl}/cli/device/code?client_id={id}
   → { Success:true, Data:{ Token, VerificationUrl, ExpiresIn, Interval } }
   官方只在交互式 TTY 下带 PKCE；无头场景不带，我们照做
3. 轮询 POST {authUrl}/cli/device/token?client_id={id}&token={Token}
   → { Data:{ Status, Credentials?:{ AccessToken, RefreshToken?, ExpireTime, User } } }
   Status ∈ complete | authorization_pending | slow_down | access_denied | expired_token
   注：RefreshToken 字段存在，但 CLI 没有刷新流程；到期仍走重新授权
4. 换派生令牌（flat 路由）：
   POST {apiUrl}/data/v2/api.json
   Authorization: Bearer {AccessToken}
   { product:"ModelStudioRegional", action:"GenerateCLIAccessToken",
     version:"2026-02-10", region:"cn-beijing", params:{} }
   → { code:"200", data:{ cliAccessToken:"…" } }
5. 查额度（cs-data 网关，Bearer 派生令牌）：
   POST {csDataUrl}/cli/api.json?action=BroadScopeAspnGateway&product=sfm_bailian&api={Api}
   Authorization: Bearer {cliAccessToken}
   Content-Type: application/x-www-form-urlencoded
   params = JSON.stringify({
     Api, V:"1.0",
     Data:{ …业务参数, cornerstoneParam:{ protocol:"V2", console:"ONE_CONSOLE",
            productCode:"p_efm", switchUserType:3, consoleSite:"QIANWENAI" } }
   })
   region = cn-beijing
   → { code:"200", successResponse:true,
       data:{ success:true, errorCode:"",
              DataV2:{ ret:["SUCCESS::…"],
                      data:{ code:"SUCCESS", success:true, data:{…} } } } }
6. 加油包（flat 路由，Bearer 访问令牌即可）：
   { product:"BssOpenApi", action:"QueryAvailableInstances", region:"cn-beijing", params:{…} }
   → { code:"200", data:{ Success, Code,
         Data:{ InstanceList:[{ InitCapacityBaseValue, CurrCapacityBaseValue,
                                EndTime, CommodityName… }] } } }
   筛选条件与官方 CLI 对齐（实现时按返回字段过滤）；这条失败只隐藏加油包
```

鉴权失败有两种表现，都要映射到 `unauthorized`：外层 `code !== "200"`，或 `data.success === false && data.errorCode === "BailianGateway.Login.NotLogined"`。派生令牌失效（401）时**重签一次**再重试，仍失败才降级。

请求统一带**官方 UA** `user-agent: qianwen-cli/<version>`（默认 `qianwen-cli/1.12.0`，可经 Config 改）。既然协议与来源就是官方客户端，UA 也保持同一身份，避免上游按 UA/客户端特征做灰度或拦截；这是本项目的明确决策，见 §12。

**与旧插件的差别**：Cookie + `sec_token` 换成 Bearer（先换派生令牌）；cs-data 路径从 `/data/api.json` 变为 `/cli/api.json`；`cornerstoneParam` 进了 `params.Data` 且多了 `switchUserType`。响应信封 `DataV2.data.data` 不变，旧插件的 `unwrapZelda` / `assembleUsage` 可以整体迁入。

### 5.2 状态机

```
unknown ──probe(读凭据库)──┬─ 无记录 / 已过期 ────────→ unauthorized
                           └─ 有 token ──GET usage────┬ ok → ready
                                                      └ 401/NotLogined → unauthorized
                                                             ▲
connect ──device/code──→ authorizing ──complete──→ ready ────┘
              │                │
              │                ├─ access_denied / expired_token / 取消 → unauthorized
              │                └─ 网络/5xx ─────────────────────────────→ error
              └─ 已有在途流程 → 复用同一 VerificationUrl（不重新 init）
```

规则：

1. **一次只允许一个流程**：`connect` 幂等，重入返回当前 `{verificationUrl, expiresAt}`。
2. 轮询在宿主内存里跑（`setTimeout` 链），不占进程、不阻塞请求；`cancel` 或超时即停。
3. `slow_down` → 下次间隔 +5s；`authorization_pending` → 继续；其余 → 终止并回对应状态。
4. 成功后写凭据、清 usage 缓存，立即拉一次额度。
5. 无 refresh token：token 过期只能重新授权。widget 显示“重新授权”，一次点击即重来。
6. 派生令牌（`cliAccessToken`）只放内存，401 即丢弃重签；不持久化。
7. DSH 重启：内存流程丢失 → 重新 probe；未完成的授权需要用户再点一次（可接受）。

### 5.3 凭据记录

单条记录 `qwenplan-usage/session`：

```
kind: "grant"
payload: {
  clientId,                    // UUID v4，首次生成，登出后保留
  accessToken?,                // 有值 = 已授权
  expireAt?,                   // 来自 ExpireTime（ISO 字符串或时间戳，两者都容忍）
  user?: { aliyunId?, email? } // 只用于展示“已连接为 xxx”
}
```

`sign-out` 删除 token 字段但保留 `clientId`。`probe` 的判定：有 `accessToken` 且（`expireAt` 缺失或大于当前时间）→ 先用；随后任何一次 401 / `Login.NotLogined` 把它降级为 `unauthorized`（不依赖本地时钟准确）。

## 6. 数据获取与视图模型

一次刷新 = 三个 zelda 调用（并行）+ BSS 加油包：

| Api | 用途 |
|---|---|
| `zeldaHttp.apikeyMgr./tokenplan/personal/api/v2/usage` | 月（或周/5h）用量百分比与重置时间 |
| `…/subscription`（`data:{commodityCode}`） | 套餐名、`specCode`、`remainingDays`、`endTime` |
| `…/quota-config` | 按 `specCode` 取 `{monthly, weekly, five_hour}` 总量 |
| BSS `QueryAvailableInstances` | 加油包（`Data.InstanceList` 的 `InitCapacityBaseValue` / `CurrCapacityBaseValue` / `EndTime`） |

归一化沿用旧插件：`quota.monthly × (1 − per1MonthPercentage)` 算剩余，`assembleUsage` 产出：

```
plan, remainingDays, specCode
month|week|fiveHour: { percent, used, total, remaining, resetAt }
addons: [{ name, remaining, total, expireAt }]
fetchedAt
```

- 超时 20 s；缓存 `cacheMs`（默认 60 000）；并发刷新单飞。
- `?refresh=1` 跳过缓存。
- 任一子调用失败但主口径可用时，返回“部分数据”而不是报错。

**渲染**

- 侧边栏图标：六边形 + Q，选中态用 brand 色。
- 页面：头部（账号、刷新、断开）+ 套餐卡 + 用量卡（百分比 / 剩余 / 总量 / 重置）+ 加油包列表。
- `autoRenew === false` 时把 `endTime` 标注为“到期”而不是“重置”。
- 团队版：`seatTiers` 非空时在展开面板追加席位列表；当前无订阅，个人账号看不到任何团队 UI。

## 7. 接口与配置

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/qwenplan-usage/status` | `{auth:{state,user?,expireAt?}, usage?, error?}` |
| POST | `/qwenplan-usage/connect` | `{state:"authorizing", verificationUrl, expiresIn}` / `{state:"already_connected"}` |
| POST | `/qwenplan-usage/cancel` | 结束在途授权，回 `unauthorized` |
| POST | `/qwenplan-usage/sign-out` | 清 token（保留 clientId） |
| — | `/qwenplan-usage` 命令 | 文本摘要；未授权时附授权链接 |

所有路由：同源校验（`origin.host === host`）+ `ctx.connection.requestRejection` 访问闸门 + `cache-control: no-store`。

客户端行为：

- 图标与页面共享一个轮询器：模块级 store 订阅 `/status`，按 `pollMs`（15 s）轮询；`authorizing` 期间 2 s。
- 初次挂载立即拉一次，授权成功后页面自动从“等待授权”切到额度视图 —— 这是“5 s 内可见”的保证。
- 页面提供“刷新”“重新授权（连接）”“断开连接”，以及授权链接的复制按钮。

`Config`（全部可选、有默认）：

| 键 | 默认 | 说明 |
|---|---|---|
| `authUrl` | `https://t.qianwenai.com` | device flow 基址 |
| `apiUrl` | `https://cli.qianwenai.com` | 派生令牌 / BSS 基址 |
| `csDataUrl` | `https://cs-data.qianwenai.com` | 额度网关基址 |
| `region` | `cn-beijing` | |
| `commodityCode` | `sfm_tokenplansolo_public_cn` | 个人版主套餐 |
| `cacheMs` | `60000` | 额度缓存 |
| `pollMs` | `15000` | 就绪态轮询（授权中固定 2 s） |
| `timeoutMs` | `20000` | 单次上游请求超时 |
| `userAgent` | `qianwen-cli/1.12.0` | 与移植基线对齐；上游改版时可覆盖 |

可配置基址同时是测试注入点：单测把三个 URL 指向本地 `node:http` 假服务，不打真网络。

## 8. 安全

- 插件只持久化 `accessToken`（DSH 凭据库）；派生令牌只在内存，401 即弃。
- 所有 CLI 输出与错误在出站/落日志前经 `safeMessage()` 脱敏（`sk-*`、`access_token`、`cliAccessToken`、`Bearer …`、device `Token`）。
- `verificationUrl` 只出现在本机 HTTP 响应与 UI，不进日志。
- 访问闸门沿用旧插件：远端未认证 401，跨站 403。
- 明文 HTTP 下 token 不穿网络（授权与改动都在宿主 ↔ 千问之间）；`/qwenplan-usage/*` 本身仍建议在 HTTPS 或隧道后。
- 不信任 `X-Forwarded-Host`；反代改 Host 时在部署文档里给正确转发头，而不是放宽校验。

## 9. 失败模式

| 场景 | 表现 | 处理 |
|---|---|---|
| 从未授权 | `unauthorized` | 显示“连接” |
| `device/code` 5xx | `error` + 脱敏信息 | 可重试 |
| 用户拒绝 / 超时 | `unauthorized` | 可重试 |
| 网络中断 | `error` | 可重试，不缓存 |
| token 过期 / `Login.NotLogined` | `unauthorized` | “重新授权” |
| 派生令牌 401 | 重签一次 | 仍失败回 `unauthorized` |
| 网关 `success:false` | `UPSTREAM_<errorCode>` | 人话 + 日志 |
| BSS 加油包失败 | 隐藏加油包 | 其余照常 |
| 并发 `connect` | 返回同一链接 | 不重复 init |
| DSH 重启 | `unknown` → probe | 无需用户动作 |
| 团队版字段缺失 | 个人版视图 | 不报错 |

## 10. 测试计划

**单元**（`node --test`）

- 解析：device/code、device/token 各种 `Status`、flat 路由信封（`{code:"200",data:{cliAccessToken}}`）、cs-data 三层信封（成功 / `success:false` / `ret` 非 SUCCESS / 非 JSON）。
- 状态机：注入假 `fetch`，覆盖 probe、connect、slow_down 退避、过期、取消、并发 connect、派生令牌 401 重签。
- 请求：`user-agent`、`authorization`、`content-type` 与 body 形状断言（假上游侧校验）。
- 脱敏：伪造 token 出现在 stdout/stderr，断言不出现在日志或响应对象里。
- 视图：旧插件 `assembleUsage` 迁入后的样本快照。

**集成**：本地 `node:http` 假上游（`/cli/device/{code,token}`、`/data/v2/api.json`、`/cli/api.json` 三个 zelda Api 与 BSS），把三个基址指过去，跑完整 HTTP 流程与凭据库读写。

**手工 E2E**：minipc + 手机 —— 从零授权一次，确认 widget 在授权完成后自动出现额度；重启 DSH 仍为 `ready`；删 token 模拟过期，确认回到“重新授权”。

## 11. 验收标准

1. 无桌面、无浏览器的 minipc 上，从零到显示额度只需：点“连接” → 手机打开链接授权。
2. 不安装任何外部 CLI，不读写 Cookie 文件，不启动浏览器。
3. 授权完成后 widget 在 5 s 内自动变为额度态（无需刷新页面）。
4. 未连接时 `/qwenplan-usage` 给出可点击的授权链接。
5. 远端浏览器可用；未通过闸门的请求得到 401/403。
6. 任何日志、HTTP 响应、错误文案都不含 token。
7. DSH 重启、授权中途取消、重复点击都回到确定状态。
8. 个人版数据与控制台一致（百分比、总量、重置时间、加油包）。

## 12. 开放问题

1. 团队版 `seatTiers` / `specType` 的真实形状——暂无团队订阅，等有账号再补 UI。
2. `access_token` 的实际有效期（决定“重新授权”提醒的频率）。
3. 派生 `cliAccessToken` 的有效期与是否可重复换发（当前按“内存缓存 + 401 重签”实现）。
4. UA 跟随：官方 CLI 升级后 `userAgent` 默认值是否跟着升（当前钉 `1.12.0`，可用 Config 覆盖）；若上游开始校验非官方来源（如请求签名），再评估回退方案。
5. 协议合规文本：`NOTICE` 内容，以及 README 的 Source/License 段落——需同时披露“请求使用官方 UA `qianwen-cli/<version>`”这一决定及理由。

## 13. 被否方案

- **适配官方 CLI**：用户明确不装依赖；且 minipc 上多一个 npm 全局包与 PATH 维护面。
- **浏览器内直接 fetch 控制台**：跨源 + CORS + SameSite + httpOnly，读不到。
- **书签/用户脚本**：读不到 httpOnly Cookie。
- **浏览器扩展**：可用，但每台设备装、要维护，且仍在搬运长期控制台会话。
- **DSH 反代控制台截 Cookie**：SPA + SSO + CSP 下过于脆弱，本质是 MITM。
- **宿主无头 Chromium 扫码登录**：+300 MB 依赖、选择器脆弱。
- **`ctx.authorization` 注册登录流**：方法没有 `@Remote` 暴露，widget 无法 `begin()`。

## 14. 交付物与里程碑

仓库布局（新仓库，独立于旧插件）：

```
dsh-qwenplan-usage/
  package.json            # dsh.bundle.patch + dsh.client + dsh.catalog
  cordis.patch.yml
  lib/index.js            # 宿主
  lib/auth.js             # device flow + 派生令牌（§5）
  lib/api.js              # cs-data / flat 调用（§6）
  lib/parse.js            # 从旧插件迁入
  src/client/index.js     # 客户端源码
  lib/client.js           # esbuild 产物（提交，profile 直接加载）
  scripts/build-client.mjs
  locale/{zh,en}.json
  test/*.test.mjs
  NOTICE                  # 注明协议逻辑来自 @qianwenai/qianwen-cli v1.12.0 (Apache-2.0)
  docs/design/…
```

- **M1** 设计评审（本文）。
- **M2** 协议层：`lib/auth.js` + `lib/api.js` + 假上游单测（先跑通 code → token → 派生令牌 → usage）。
- **M3** 宿主：凭据读写、状态机、`/status` `/connect` `/cancel` `/sign-out`。
- **M4** 客户端：widget 三态（未连接 / 授权中 / 额度）+ 命令 + locale。
- **M5** 真机 E2E（minipc + 手机）、README（zh/en）、NOTICE、发布 npm。