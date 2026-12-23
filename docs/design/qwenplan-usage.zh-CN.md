# dsh-qwenplan-usage 设计

[English](qwenplan-usage.md) | 中文（当前）

> 状态：已实现。0.2.0 版本把千问 AI 云（国内）Token Plan 供应商（`dsh-plugin-qwenai-cloud-cn`）合入本插件，面向 DSH 0.3.0 RC。
> 决策前提：**宿主不安装 `qianwen` CLI、不读 Cookie、不启动浏览器**——把官方 CLI 里用得到的源码移植进插件。
> 移植基线：`QianWen-AI/qianwen-cli` tag **v1.12.0** 和 **v1.15.0**（历史消耗，Apache-2.0）。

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
- **G3** 不装 CLI、不读 Cookie、不启动浏览器；运行时依赖为 DSH 自带包加上 `@deepseek-ai/schemastery`（Config）。
- **G4** 多设备一致：凭据、状态、缓存都在宿主。
- **G5** 安全：账号 token 只进 DSH 凭据库，绝不下发浏览器；日志与响应脱敏；所有路由走连接访问闸门。

**非目标**

- **N1** 除千问 AI 云（国内）Token Plan 外不接其他供应商；不做千问 Code OAuth 登录。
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
└─ sidebar.panellist 图标 + 用量页 + 输入框额度环 + 设置标签页 (lib/client.js)
   ├─ GET  /qwenplan-usage/status
   ├─ GET  /qwenplan-usage/history
   ├─ POST /qwenplan-usage/connect
   ├─ POST /qwenplan-usage/cancel
   └─ POST /qwenplan-usage/sign-out
   ├─ GET  /qwenplan-usage/provider/settings
   ├─ GET  /qwenplan-usage/provider/models[?refresh=1]
   └─ POST /qwenplan-usage/provider/review-check
            │ 同源 fetch + 连接闸门
宿主插件 (lib/index.js)
   ├─ host/auth.js、api.js、parse.js、session.js   device flow + 额度（§5、§6）
   ├─ host/routes.js                               同源路由 + owner 闸门
   ├─ host/llm/                                    qwenai-cloud-cn 适配器、配置、发现
   ├─ host/websearch.js                            订阅联网搜索
   └─ credentials  ← DSH 凭据库（accessToken 唯一落点）
            │
   https://t.qianwenai.com     /cli/device/*
   https://cli.qianwenai.com   /data/v2/api.json   （换派生令牌 / BSS）
   https://cs-data.qianwenai.com /cli/api.json     （额度）
   https://token-plan.maas.qianwenaiapi.com   （官方域名模型主机）
   https://token-plan.cn-beijing.maas.aliyuncs.com （北京模型主机）
```

- 宿主 `inject`: `["webServer", "credentials"]`；可选的 `settings`、`llm`、`web` 服务通过 `ctx.inject` 接入。**不需要** `systemPrompt`、`subprocess`。
- 客户端 `inject`: `["slots", "locale", "layout", "remote", "remote.settings", "remote.credentials"]`；注册：`sidebar.panellist` 面板图标（id `qwenplan-usage`，order 30，和 Grok 用量同一位置）、`main` 里 keyed 的用量页、`conversation.input.right` 的输入框圆环（order 30，在 Grok 圆环之后，弧长表示剩余额度，点击用 `ctx.layout.selectPanel` 打开用量页）、`settings.models.provider-card` 里的 Qwen API 密钥卡片，以及侧栏设置标签页里的端点/模型选择器。
- 侧栏设置标签页通过 DSH 设置服务编辑供应商端点行（`official` / `bailian-cn`）与对话可见模型列表；高级 `Config` 键仍可在插件配置面编辑。
- 不做模型引导：删掉旧插件的 `guidance.js` 与 `systemPrompt` 注入。

### 4.1 合并供应商（0.2.0）

- 来自 `dsh-plugin-qwenai-cloud-cn` 的供应商部分保留路由 ID `qwenai-cloud-cn`、`llm` 适配器、模型发现、Auto review 检测与订阅联网搜索提供者（ID 仍为 `qwenai-cloud-cn`）。
- 供应商配置位于 `qwenplan-usage` 加载条目的 `providers.<route>` 和 `webSearch` 下；插件把该条目暴露为 `qwenplan-usage` 设置命名空间，供侧栏和 Settings → Models 编辑。
- `providers.<route>.tokenPlanEndpoint` 选择内置端点 `official`（`token-plan.maas.qianwenaiapi.com`）或 `bailian-cn`（`token-plan.cn-beijing.maas.aliyuncs.com`），两者共用同一个 `QWENCLOUD_TOKEN_PLAN_API_KEY`；不会自动跟随其他主机凭证。只影响模型列表、对话与订阅搜索流量，额度和设备授权仍走千问额度网关。显式配置的自定义 `baseURL` 或 `credentialSources` 保持固定，不会被侧栏覆盖。
- 侧栏与 DSH 设置 → 模型的供应商卡片通过设置事件同步；供应商卡片放 Qwen API 密钥，端点和模型选择位于侧栏设置标签页。端点以横向单选行呈现，显示名称与来源、完整地址和测速按钮（`POST /qwenplan-usage/provider/endpoint-test`，返回延时或失败原因）。模型行显示模型 ID、快照版本号和审查状态，便于区分 DeepSeek 日期快照与就绪状态。自定义端点的添加/移除界面暂时移除；配置中显式写出的 `customEndpoints` 仍可解析。
- 供应商路由位于 `/qwenplan-usage/provider/*`；所有路由共享 `host/routes.js` 的 owner Peer 与同源闸门。
- 迁移：先停用独立供应商插件，把自定义 `providers` / `webSearch` 设置移到 `qwenplan-usage` 条目下，密钥保存在 DSH 凭据库，并保留原有 `qwenplan-usage/session` 额度授权。
- 供应商实现与测试来自 MIT 许可的 `dsh-plugin-qwenai-cloud-cn`，已在 `NOTICE` 中注明。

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

请求统一带**官方 UA** `user-agent: qianwen-cli/<version>`（默认 `qianwen-cli/1.15.0`，可经 Config 改）。既然协议与来源就是官方客户端，UA 也保持同一身份，避免上游按 UA/客户端特征做灰度或拦截；这是本项目的明确决策，见 §12。

**与旧插件的差别**：Cookie + `sec_token` 换成 Bearer（先换派生令牌）；cs-data 路径从 `/data/api.json` 变为 `/cli/api.json`；`cornerstoneParam` 进了 `params.Data` 且多了 `switchUserType`。响应信封 `DataV2.data.data` 不变，旧插件的 `unwrapZelda` / `assembleUsage` 可以整体迁入。

### 5.2 状态机

```
unknown ──probe(读凭据库)──┬─ 无 token ───────────────→ unauthorized
                           └─ 有 token ──GET usage────┬ ok → ready
                                                      └ 401/NotLogined 且账号端点也拒绝 → unauthorized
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

`sign-out` 删除 token 字段但保留 `clientId`。`probe` 只要有 `accessToken` 就先信任：`expireAt` 仅供展示，因为账号 token 过了 `ExpireTime` 仍能换到 CLI token，DSH 重启不该因此要求重新授权。只有 `/api/account/info.json` 也返回 401/403 才清除授权；配额网关单次 `Login.NotLogined` 保留授权，下一次轮询重试。

## 6. 数据获取与视图模型

一次刷新 = 三个 zelda 调用（并行）+ BSS 加油包：

| Api | 用途 |
|---|---|
| `zeldaHttp.apikeyMgr./tokenplan/personal/api/v2/usage` | 月（或周/5h）用量百分比与重置时间 |
| `…/subscription`（`data:{commodityCode}`） | 套餐名、`specCode`、`remainingDays`、`endTime` |
| `…/quota-config` | 按 `specCode` 取 `{monthly, weekly, five_hour}` 总量 |
| BSS `QueryAvailableInstances` | 加油包（`Data.InstanceList` 的 `InitCapacityBaseValue` / `CurrCapacityBaseValue` / `EndTime`） |

优先使用账户返回的 `per1MonthTotalCredits` 和 `per1MonthUsedCredits`。若缺少实数，才使用额度比例及账户或档位上限。升档当期和下个完整周期分别取数。`spent` 保留小数，`used` 与 `remaining` 用于展示。

```
plan, remainingDays, specCode, periodStart, periodEnd
cycle, ratio, percent, spent, used, total, remaining, resetAt
addons: [{ name, remaining, total, expireAt }]
fetchedAt
```

- 超时 20 s；缓存 `cacheMs`（默认 60 000）；并发刷新单飞。
- `?refresh=1` 跳过缓存。
- 任一子调用失败但主口径可用时，返回“部分数据”而不是报错。

**渲染**

- 侧边栏图标：千问品牌 mark，选中态用 brand 色。
- 顶栏：品牌、用量/设置分段标签、连接状态、刷新与断开/连接。页面跟随 Harness 的浅色/深色主题（`body[data-ds-dark-theme]`），使用插件自己的配色；不复制预览里的主题切换按钮。
- 用量页并排显示剩余 Credits 与预估剩余 Token，各自列出本期已用量，下方显示套餐进度和加油包。近 7 天趋势可切换到今日、近 14 天和本期。点柱形查看小时或分钟分布，展开表格查看缓存输入。
- 设置页：横向端点单选行，显示可断行的完整地址和测速；保存端点与保存模型是两个独立动作。模型网格显示已选/总数、按原始 ID/推荐名/手动名/版本搜索、品牌与新发现筛选、仅看已选开关、勾选时保持行位置、新发现与已选项置前、圆点加文字的审查状态（待检测 / 检测中 / 可自动审查 / 未适配 / 检测失败，可重试）、单项与批量检测、刷新、全选/清空（筛选时标明作用范围）、只读的已保存对话预览及忙碌时的禁用态。
- 模型命名：命名弹窗展示只读原始 ID、按 ID 推荐并可手改的显示名称与版本号；清空版本号隐藏标签，支持恢复推荐，并实时更新对话胶囊预览。人工覆盖按原始 ID 只存与推荐不同的字段（`displayVersion: ""` 表示隐藏标签）。宿主适配器复用同一份命名工具，保存后对话选择器随之更新。本地品牌规则（前缀/名称/分隔符）只影响命名推荐与筛选，不会添加模型、改变选中状态或调用端点。发现逻辑按账号/套餐/端点范围对比原始 ID，新 ID 默认不勾选并单独标记；刷新失败时保留当前列表、草稿与上次成功快照；取消与保存失败也不覆盖已保存配置。
- `autoRenew === false` 时把 `endTime` 标注为“到期”而不是“重置”。
- 团队版：`seatTiers` 非空时在展开面板追加席位列表；当前无订阅，个人账号看不到任何团队 UI。

### 个人 Token Plan 历史

宿主用账号令牌调用 `/data/v2/api.json` 上的 `BroadScopeAspnGateway`，将 `TokenPlanPersonal` 与 `model_usage` 放在 `Data.reqDTO`。解析 `originData` 或仅从 HTTPS OSS 地址下载 JSON，不转发凭据、不跟随重定向。按北京时间将每个点的结束时间还原为区间起点。每次请求最多 14 天，月度套餐首日按生效分钟截取。各指标独立求和。用量页打开时才请求历史，宿主按授权和时间段在内存缓存 5 分钟，超过一天的历史区间缓存 1 小时。历史查询失败不影响额度环。

### Token 估算

历史查询和基础估算共用额度周期起点。月度订阅与额度周期一致时采用订阅生效时间，允许结束与重置时间相差 1 分钟。否则从额度重置时间按北京时间回推一个自然月、7 天或 5 小时，起点不早于本次生效时间。短月份取当月最后一天。缺少重置时间时，月度套餐可按生效日逐月推算，短周期仅在首次生效后尚未满一个周期时使用生效时间。无法确认周期时，卡片保留并说明原因。

基础值为本期账户 Token 总数除以已扣 Credits。预计剩余量等于每 Credit 可用 Token 数乘以未用套餐 Credits，预计本期总量等于已用量与预计剩余量之和。只有百分比时，用已上报的 Token 数乘以剩余比例，再除以已用比例。部分记录缺失时标注粗估，缺失时段不补零。推算的周期和不完整记录不参与本地校准。不重复累加缓存、图像、DSH 调用或加油包。

默认不采样。用户在「估算详情」开启后，宿主仅从已提交的 `assistant/message` 事件读取千问用量、模型与时间，按北京时间每 6 小时分组。事件监听器不访问网络或磁盘。用量页每 5 分钟或手动刷新时核对账户计数，采集时间相差不超过 2 分钟、距上次至少 1 小时且两项均增加才产生扣费区间。未单列用量的调用仍计入账户总量。

以月额度除以周期天数作为本期均值的初始权重。每段效率为新增 Token 除以扣费增量。近 7 天内按扣费量加权，每段上限为一天的额度，时间权重每 3 天减半。模型与时段的重叠度按 DSH 覆盖率折减，再与未缓存输入、输出、图像和搜索占比的相似度相乘。相似性系数在 0.5 至 1 之间。异常值权重乘以两倍较低效率除以两种效率之和。结果是经验估算，未取得供应商实际费率。

`qwenplan_forecast` 仅存当前授权与周期的摘要标识、计数、时间及模型分布。新样本写入时清理超过 7 天的记录，周期或额度变化时重建基准。关闭或退出账号时清除记录。存储不可用时仍可查看基础估算。

## 7. 接口与配置

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/qwenplan-usage/status` | `{auth:{state,user?,expireAt?}, usage?, error?}` |
| GET | `/qwenplan-usage/history` | `day=YYYY-MM-DD`, `hour=HH`, `cycle=1`, `refresh=1` |
| POST | `/qwenplan-usage/forecast` | `{enabled: boolean}` |
| POST | `/qwenplan-usage/connect` | `{state:"authorizing", verificationUrl, expiresIn}` / `{state:"already_connected"}` |
| POST | `/qwenplan-usage/cancel` | 结束在途授权，回 `unauthorized` |
| POST | `/qwenplan-usage/sign-out` | 清 token（保留 clientId） |

所有路由：WebServer 准入后检查 owner Peer，再做同源校验（`origin.host === host`），并返回 `cache-control: no-store`。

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
| `userAgent` | `qianwen-cli/1.15.0` | 与移植基线对齐；上游改版时可覆盖 |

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
| token 过了 `ExpireTime` | 继续使用（该字段仅供参考） | 仅当账号端点拒绝时重新授权 |
| 账号端点拒绝 token | `unauthorized` | “重新授权” |
| 仅配额网关 `Login.NotLogined` | 保留授权，`UPSTREAM_RETRY` | 下次轮询重试 |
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
4. 远端浏览器可用；未通过闸门的请求得到 401/403。
5. 任何日志、HTTP 响应、错误文案都不含 token。
6. DSH 重启、授权中途取消、重复点击都回到确定状态。
7. 个人版数据与控制台一致（百分比、总量、重置时间、加油包）。

## 12. 开放问题

1. 团队版 `seatTiers` / `specType` 的真实形状——暂无团队订阅，等有账号再补 UI。
2. `access_token` 的实际有效期（决定“重新授权”提醒的频率）。
3. 派生 `cliAccessToken` 的有效期与是否可重复换发（当前按“内存缓存 + 401 重签”实现）。
4. UA 跟随：官方 CLI 升级后 `userAgent` 默认值是否跟着升（当前钉 `1.15.0`，可用 Config 覆盖）；若上游开始校验非官方来源（如请求签名），再评估回退方案。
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
  lib/host/auth.js        # device flow + 派生令牌（§5）
  lib/host/api.js         # cs-data / flat 调用（§6）
  lib/host/parse.js       # 从旧插件迁入
  lib/host/session.js     # 授权状态机 + 缓存
  lib/host/routes.js      # 同源额度与供应商路由
  lib/host/http.js        # JSON / 同源 / 请求体工具
  lib/host/llm/           # qwenai-cloud-cn 供应商适配器/配置/发现；endpoints.js 端点选项
  lib/host/persist.js     # Auto review 结果持久化
  lib/host/websearch.js   # 订阅联网搜索
  src/client/index.js     # 客户端加载入口
  src/client/usage.js     # 侧边栏页、输入框额度环、设置标签页
  src/client/provider.js  # 端点行/测速、模型选择器、密钥卡片、输入框样式
  src/client/icons.js     # 共用描边图标集
  lib/shared/qwen-model-names.js # 按 ID 的命名推荐与覆盖辅助函数
  lib/client.js           # esbuild 产物（提交，profile 直接加载）
  scripts/build-client.mjs
  locale/{zh,en}.json
  icon.svg
  tests/host/*.test.mjs
  tests/host/llm/*.test.mjs
  NOTICE                  # 注明 @qianwenai/qianwen-cli v1.12.0 (Apache-2.0) 与 dsh-plugin-qwenai-cloud-cn (MIT)
  docs/design/…
```

- **M1** 设计评审（本文）。
- **M2** 协议层：`lib/host/auth.js` + `lib/host/api.js` + 假上游单测（先跑通 code → token → 派生令牌 → usage）。
- **M3** 宿主：凭据读写、状态机、`/status` `/connect` `/cancel` `/sign-out`。
- **M4** 客户端：widget 三态（未连接 / 授权中 / 额度）+ locale。
- **M5** 真机 E2E（minipc + 手机）、README（zh/en）、NOTICE、发布 npm。
