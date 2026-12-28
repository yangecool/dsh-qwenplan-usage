/**
 * Usage page, composer credit ring, sidebar settings, and locale dictionaries
 * for dsh-qwenplan-usage.
 *
 * Everything it reads comes from the host's same-origin /qwenplan-usage/*
 * routes, so the account token never enters the browser.
 */
import { createIcon } from "./icons.js";
import { beijingTime } from "./analytics.js";
import { quotaStart } from "../../lib/shared/usage-metrics.js";
import { createDashboard } from "./dashboard.js";
import dashboardCss from "./dashboard.css";

export function createUsageModule({ react, reactDom, attachProviderUi, ProviderSettings, ProviderKeyCard }) {

	const NS = "dsh-qwenplan-usage";
	const PANEL_ID = "qwenplan-usage";
	const CONSOLE_URL = "https://platform.qianwenai.com/home";
	let ctxRef = null;
	const BASE = "/qwenplan-usage";
	const E = react.createElement;
	const Icon = createIcon(react);
	const Dashboard = createDashboard({ react, Icon, getJson, fill, usageRatio, formatPlanLevel });

	const zh = {
		"nav": "千问 Token Plan",
		"brand.name": "千问",
		"brand.product": "Token Plan",
		"tab.usage": "用量",
		"tab.settings": "设置",
		"settings.unavailable": "当前宿主的设置服务不可用。",
		"page.title": "千问 Token Plan",
		"page.subtitle": "千问 AI 平台用量、剩余 Credits 与加油包",
		"page.connected": "已连接",
		"page.signedOut": "未连接",
		"page.refresh": "刷新",
		"page.refreshing": "刷新中…",
		"page.updatedAt": "更新于 {{time}}",
		"page.connect": "连接",
		"page.connecting": "连接中…",
		"page.signOut": "断开连接",
		"page.waiting": "等待授权。请在任意浏览器打开下面的链接并确认：",
		"page.copy": "复制链接",
		"page.copied": "已复制",
		"page.cancel": "取消",
		"page.notConnected": "还没有连接千问账号。点击下方按钮获取授权链接，在任意浏览器打开并确认即可。",
		"page.noSubscription": "当前账号没有有效的 Token Plan 订阅。",
		"page.expired": "授权已失效，请重新连接。",
		"page.denied": "上次授权被拒绝，可以重新发起。",
		"page.error": "读取失败：{{message}}",
		"page.retry": "重试",
		"page.loading": "读取中…",
		"page.loadingTitle": "正在读取千问 Token Plan",
		"page.loadingShort": "读取中…",
		"page.connectTitle": "连接千问账号",
		"page.authorizingTitle": "等待授权",
		"page.authorizing": "授权中…",
		"page.errorTitle": "读取用量失败",
		"page.statusFailed": "请求失败",
		"page.noSubscriptionTitle": "没有有效的 Token Plan 订阅",
		"section.plan": "套餐",
		"section.usage": "用量",
		"section.boosters": "加油包",
		"section.about": "统计说明",
		"plan.daysLeft": "剩余 {{days}} 天",
		"plan.autoRenew": "自动续费",
		"plan.manualRenew": "手动续费",
		"usage.monthly": "本月用量",
		"usage.weekly": "本周用量",
		"usage.fiveHour": "近 5 小时用量",
		"usage.remaining": "剩余 {{left}}",
		"usage.total": "共 {{total}}",
		"usage.resetAt": "{{time}}重置",
		"usage.expireAt": "{{time}}到期",
		"usage.noWindow": "上游没有返回用量窗口，请稍后刷新。",
		"usage.used": "已用额度",
		"plan.used": "本期已用",
		"credit.title": "Credits",
		"credit.balance": "剩余 Credits",
		"credit.elapsed": "周期已过",
		"token.title": "Token",
		"token.balance": "本期剩余 Token（估算）",
		"token.explain": "估算详情",
		"token.heading": "剩余 Token 估算",
		"token.close": "关闭",
		"token.basic": "预计剩余 Token",
		"token.capacity": "预计本期总 Token",
		"token.partial": "剩余 Token（粗估）",
		"token.partialHint": "部分时段缺少记录，仅按已上报的 Token 粗估，结果可能偏低。",
		"token.inferred": "按额度周期推算，从 {{time}}（北京时间）开始统计。",
		"token.byRatio": "按已用额度比例估算",
		"token.ratioFormula": "{{used}} Token × {{left}}（剩余）÷ {{ratio}}（已用）≈ {{remaining}} Token。",
		"token.noWindow": "暂时无法确定额度周期",
		"token.noHistory": "等待本期 Token 数据",
		"token.noSpend": "本期尚无扣费记录",
		"token.noQuota": "等待额度使用数据",
		"token.basicOnly": "本地校准仅在月度账期、Token 记录和实际扣费齐全时生效。加油包不计入估算。",
		"token.baseline": "基础估算",
		"token.adjusted": "校准后剩余 Token",
		"token.change": "较基础估算 {{change}} · 预计套餐总量 {{total}} Token",
		"token.average": "算出本期平均值",
		"token.formula": "{{used}} Token ÷ {{spent}} Credits ≈ 每 Credit {{rate}} Token。",
		"token.averageHint": "用本期已用 Token 除以实际扣除的 Credits。",
		"token.compare": "对照实际扣费",
		"token.matched": "对比近 7 天每个区间的实际扣费与新增 Token。优先参考时间近、模型和使用时段相似、缓存命中率接近的区间。",
		"token.compareHint": "开启后，对比近 7 天每段时间新增的 Token 和扣掉的 Credits。两边更新不同步时跳过。",
		"token.weight": "按近期用法调整",
		"token.weightHint": "模型、时段、缓存命中率和输入输出比例越接近近期用法，权重越高。用调整后的平均值乘以剩余 Credits。",
		"token.dynamic": "结合 {{samples}} 个有效区间，按每 Credit 约 {{rate}} Token 折算剩余额度。上次采样 {{time}}（北京时间）。",
		"token.allow": "允许收集信息以提升剩余Token估算准确度",
		"token.privacy": "仅在本机保存账户用量、扣费和 DSH 各模型分时段的 Token 统计。不收集对话内容或密钥。关闭或退出账号会清除样本。",
		"token.off": "当前按本期平均值 × 剩余 Credits 估算，不含加油包。",
		"token.waiting": "已开启。用量页打开时每 5 分钟检查，至少间隔 1 小时且有新增用量才能校准。",
		"token.on": "用量页打开时每 5 分钟检查，最多每小时记录一次。估算不含加油包。",
		"token.saving": "正在保存…",
		"token.noStorage": "本机存储不可用，暂时只能按本期平均值估算。",
		"token.saveFailed": "无法确认设置已保存。请刷新后重试。",
		"token.unavailable": "当前数据不足以估算",
		"history.locale": "zh",
		"history.title": "用量趋势",
		"history.choose": "选择图表指标",
		"history.period": "统计范围",
		"history.time": "时间",
		"history.range1": "今日",
		"history.range7": "近 7 天",
		"history.range14": "近 14 天",
		"history.back": "返回",
		"history.total": "总 Token",
		"history.input": "输入 Token",
		"history.partial": "≥ 表示仅部分时段有记录，显示已上报的合计。",
		"history.cached": "已缓存输入",
		"history.output": "输出 Token",
		"history.peak": "峰值",
		"history.days": "每日明细",
		"history.hours": "每小时明细",
		"history.drill": "点击柱形查看小时分布",
		"history.failed": "暂时无法读取个人 Token Plan 消耗记录。",
		"history.stale": "更新失败，保留上次的消耗记录。",
		"history.empty": "这个时段还没有 Token 消耗记录。",
		"history.rangecycle": "本期",
		"history.minutes": "分钟明细",
		"history.drillMinute": "点击柱形查看分钟分布",
		"history.average": "日均",
		"history.hourAvg": "每小时平均",
		"history.minuteAvg": "每分钟平均",
		"history.activeHours": "活跃小时数",
		"history.activeMinutes": "活跃分钟数",
		"history.today": "今日",
		"history.image_tokens": "图片 Token",
		"history.video_tokens": "视频 Token",
		"history.audio_tokens": "音频 Token",
		"history.duration": "时长（秒）",
		"history.characters": "字符数",
		"history.output_image_count": "生成图片",
		"history.image_count": "图片数",
		"history.audio_count": "音频数",
		"history.video_count": "视频数",
		"history.web_search_count": "联网搜索",
		"history.tool_count": "工具调用",
		"history.reasoning_tokens": "推理 Token",
		"history.cache_creation_input_tokens": "缓存写入",
		"about.text": "Token 按北京时间统计，当前时段的数据可能延迟。本期按额度周期统计，起点精确到分钟。Credits 按套餐额度计算。",
		"boosters.empty": "没有有效的加油包。",
		"boosters.one": "{{name}}：剩余 {{left}} / {{total}}，{{time}}到期",
		"boosters.plain": "剩余 {{left}} / {{total}}{{expiry}}",
		"boosters.expiry": "{{time}}到期",
		"soon": "{{n}} 分钟后",
		"hours": "{{n}} 小时后",
		"days": "{{n}} 天后",
		"now": "即将",
		"unknown": "未知",
		"icon.title": "千问 Token Plan 用量",
		"ring.aria": "查看千问 Token Plan 剩余额度",
		"ring.tooltip": "{{plan}} 剩余 {{percent}}% · {{reset}}重置",
		"ring.tooltipExpire": "{{plan}} 剩余 {{percent}}% · {{reset}}到期",
		"ring.tooltipNoReset": "{{plan}} 剩余 {{percent}}%",
		"ring.unavailable": "暂时无法读取千问额度",
		"ring.login": "千问 Token Plan 未连接，点击查看",
		"pop.open": "查看完整用量",
		"pop.updated": "更新于 {{time}}"
	};
	const en = {
		"nav": "Qwen Token Plan",
		"brand.name": "Qwen",
		"brand.product": "Token Plan",
		"tab.usage": "Usage",
		"tab.settings": "Settings",
		"settings.unavailable": "The host settings service is unavailable.",
		"page.title": "Qwen Token Plan",
		"page.subtitle": "Qwen AI Platform usage, remaining Credits, and boosters",
		"page.connected": "Connected",
		"page.signedOut": "Not connected",
		"page.refresh": "Refresh",
		"page.refreshing": "Refreshing…",
		"page.updatedAt": "Updated {{time}}",
		"page.connect": "Connect",
		"page.connecting": "Connecting…",
		"page.signOut": "Disconnect",
		"page.waiting": "Waiting for approval. Open this link in any browser and approve:",
		"page.copy": "Copy link",
		"page.copied": "Copied",
		"page.cancel": "Cancel",
		"page.notConnected": "No Qwen account is connected yet. Press Connect, then open the link in any browser and approve.",
		"page.noSubscription": "This account has no active Token Plan subscription.",
		"page.expired": "This authorization expired. Connect again.",
		"page.denied": "The last authorization was denied. You can start again.",
		"page.error": "Failed to read usage: {{message}}",
		"page.retry": "Retry",
		"page.loading": "Loading…",
		"page.loadingTitle": "Reading Qwen Token Plan",
		"page.loadingShort": "Loading…",
		"page.connectTitle": "Connect a Qwen account",
		"page.authorizingTitle": "Waiting for approval",
		"page.authorizing": "Authorizing…",
		"page.errorTitle": "Could not read usage",
		"page.statusFailed": "Request failed",
		"page.noSubscriptionTitle": "No active Token Plan subscription",
		"section.plan": "Plan",
		"section.usage": "Usage",
		"section.boosters": "Boosters",
		"section.about": "About these numbers",
		"plan.daysLeft": "{{days}} days left",
		"plan.autoRenew": "Auto-renew",
		"plan.manualRenew": "Manual renewal",
		"usage.monthly": "This month",
		"usage.weekly": "This week",
		"usage.fiveHour": "Last 5 hours",
		"usage.remaining": "{{left}} left",
		"usage.total": "of {{total}}",
		"usage.resetAt": "resets {{time}}",
		"usage.expireAt": "expires {{time}}",
		"usage.noWindow": "The upstream returned no usage window; refresh later.",
		"usage.used": "Used",
		"plan.used": "Used this period",
		"credit.title": "Credits",
		"credit.balance": "Credits left",
		"credit.elapsed": "Time elapsed",
		"token.title": "Tokens",
		"token.balance": "Estimated tokens left",
		"token.explain": "Estimate details",
		"token.heading": "Remaining token estimate",
		"token.close": "Close",
		"token.basic": "Estimated tokens left",
		"token.capacity": "Estimated cycle total",
		"token.partial": "Rough estimate of tokens left",
		"token.partialHint": "Some intervals are missing. This estimate uses reported tokens only and may be low.",
		"token.inferred": "Estimated quota window starting {{time}} (UTC+8).",
		"token.byRatio": "Use the share of quota spent",
		"token.ratioFormula": "{{used}} tokens × {{left}} remaining ÷ {{ratio}} used ≈ {{remaining}} tokens.",
		"token.noWindow": "Quota period unknown",
		"token.noHistory": "Waiting for this period’s tokens",
		"token.noSpend": "No Credits spent yet",
		"token.noQuota": "Waiting for quota usage",
		"token.basicOnly": "Local calibration needs a confirmed monthly period, complete token history and actual debits. Boosters are excluded.",
		"token.baseline": "Basic estimate",
		"token.adjusted": "Adjusted tokens left",
		"token.change": "{{change}} vs. basic estimate · {{total}} tokens for the cycle",
		"token.average": "Calculate the cycle average",
		"token.formula": "{{used}} tokens ÷ {{spent}} Credits ≈ {{rate}} tokens per Credit.",
		"token.averageHint": "Divide tokens used by Credits spent this cycle.",
		"token.compare": "Match actual spending",
		"token.matched": "Compare token and Credit changes over 7 days. Favor recent intervals with similar models, times of use and cache hits.",
		"token.compareHint": "When enabled, compare token and Credit changes over the past 7 days. Skip mismatched readings.",
		"token.weight": "Adjust for recent usage",
		"token.weightHint": "Favor intervals with similar models, times, cache hits and input/output mix. Multiply the adjusted rate by Credits left.",
		"token.dynamic": "{{samples}} intervals in 7 days. Similar usage gets more weight, giving {{rate}} tokens per Credit. Last sample {{time}} (UTC+8).",
		"token.allow": "Allow data collection to improve remaining token estimates",
		"token.privacy": "Only aggregate usage, Credits spent and DSH tokens by model and time are saved locally. No messages or keys. Turning this off or signing out clears samples.",
		"token.off": "Using the cycle average only. Boosters are excluded.",
		"token.waiting": "Enabled. The open dashboard checks every 5 minutes. Calibration requires new usage at least an hour apart.",
		"token.on": "The open dashboard checks every 5 minutes and records at most hourly. Boosters are excluded.",
		"token.saving": "Saving…",
		"token.noStorage": "Storage unavailable. Using the cycle average.",
		"token.saveFailed": "Could not confirm the change. Refresh and try again.",
		"token.unavailable": "Insufficient data for an estimate",
		"history.locale": "en",
		"history.title": "Usage trends",
		"history.choose": "Chart metric",
		"history.period": "Time range",
		"history.time": "Time",
		"history.range1": "Today",
		"history.range7": "7 days",
		"history.range14": "14 days",
		"history.back": "Back",
		"history.total": "Total tokens",
		"history.input": "Input tokens",
		"history.partial": "≥ indicates a subtotal for intervals with reported data.",
		"history.cached": "Cached input",
		"history.output": "Output tokens",
		"history.peak": "Peak",
		"history.days": "Daily details",
		"history.hours": "Hourly details",
		"history.drill": "Select a bar to explore by hour",
		"history.failed": "Personal Token Plan history is unavailable.",
		"history.stale": "Refresh failed. Showing the last available history.",
		"history.empty": "No token history for this period.",
		"history.rangecycle": "This plan",
		"history.minutes": "Minute details",
		"history.drillMinute": "Select a bar for minutes",
		"history.average": "Daily average",
		"history.hourAvg": "Hourly average",
		"history.minuteAvg": "Minute average",
		"history.activeHours": "Active hours",
		"history.activeMinutes": "Active minutes",
		"history.today": "Today so far",
		"history.image_tokens": "Image tokens",
		"history.video_tokens": "Video tokens",
		"history.audio_tokens": "Audio tokens",
		"history.duration": "Duration (s)",
		"history.characters": "Characters",
		"history.output_image_count": "Images generated",
		"history.image_count": "Images",
		"history.audio_count": "Audio clips",
		"history.video_count": "Videos",
		"history.web_search_count": "Web searches",
		"history.tool_count": "Tool calls",
		"history.reasoning_tokens": "Reasoning tokens",
		"history.cache_creation_input_tokens": "Cache writes",
		"about.text": "Usage uses UTC+8 and may lag. The current period starts at the first minute of the quota window. Credits come from the plan quota.",
		"boosters.empty": "No valid booster packs.",
		"boosters.one": "{{name}}: {{left}} / {{total}} left, expires {{time}}",
		"boosters.plain": "{{left}} / {{total}} left{{expiry}}",
		"boosters.expiry": "expires {{time}}",
		"soon": "in {{n}}m",
		"hours": "in {{n}}h",
		"days": "in {{n}}d",
		"now": "now",
		"unknown": "unknown",
		"icon.title": "Qwen Token Plan usage",
		"ring.aria": "Show remaining Qwen Token Plan credit",
		"ring.tooltip": "{{plan}}: {{percent}}% left · resets {{reset}}",
		"ring.tooltipExpire": "{{plan}}: {{percent}}% left · expires {{reset}}",
		"ring.tooltipNoReset": "{{plan}}: {{percent}}% left",
		"ring.unavailable": "Qwen credit is temporarily unavailable",
		"ring.login": "Qwen Token Plan is not connected. Click to open.",
		"pop.open": "Open full usage",
		"pop.updated": "Updated {{time}}"
	};

	const CSS_ID = "dsh-qwenplan-usage/page.css";
	const PAGE_CSS = `
.qpu-page,.qpu-key-card,.qpu-pop{
  color-scheme:light;
  --qpu-bg:#f7f8fc;--qpu-surface:#fff;--qpu-bar:#fff;--qpu-ink:#191c32;--qpu-text:#393e58;--qpu-muted:#697089;
  --qpu-border:#e2e5f0;--qpu-hair:#ebedf5;--qpu-accent:#514cdd;--qpu-accent-ink:#4843d3;
  --qpu-plan:#eeeeff;--qpu-plan-edge:#d5d5ff;--qpu-chosen:#f5f5ff;--qpu-chosen-edge:#c8c9fd;
  --qpu-edge-hover:#9b9eef;--qpu-accent-hover:#403bc1;--qpu-subtle:#f3f5fa;--qpu-tag:#ededff;
  --qpu-brand:#564de6;--qpu-brand2:#736cf7;--qpu-meter:#6660ee;
  --qpu-positive:#147960;--qpu-green:#20a67c;--qpu-low:#747b92;--qpu-neutral:#a4aaba;
  --qpu-stamp:#fff;
  --qpu-faint:#f0f1f8;--qpu-disabled:#797f97;--qpu-focus:#685ef0;
  --qpu-warning:#b45309;--qpu-error:#c14a50;
  --qpu-outer:0 2px 5px #22276103,0 1px 1px #23256302;
  --qpu-r:18px;--qpu-speed:150ms ease-out;
}
body[data-ds-dark-theme] .qpu-page,body[data-ds-dark-theme] .qpu-key-card,body[data-ds-dark-theme] .qpu-pop{
  color-scheme:dark;
  --qpu-bg:#12131b;--qpu-surface:#1b1d29;--qpu-bar:#191a25;--qpu-ink:#f1f2ff;--qpu-text:#d0d2e6;--qpu-muted:#a6abc4;
  --qpu-border:#33364b;--qpu-hair:#2b2f42;--qpu-accent:#a8a3ff;--qpu-accent-ink:#bbb7ff;
  --qpu-plan:#2b2c56;--qpu-plan-edge:#464778;--qpu-chosen:#272946;--qpu-chosen-edge:#515687;
  --qpu-edge-hover:#8e8bda;--qpu-accent-hover:#dbdaff;--qpu-subtle:#272a3a;--qpu-tag:#34365c;
  --qpu-brand:#9992ff;--qpu-brand2:#c0bcff;--qpu-meter:#9d97ff;
  --qpu-positive:#78d6b7;--qpu-green:#4dc99f;--qpu-low:#a2a7be;--qpu-neutral:#797f9c;
  --qpu-stamp:#42437e;
  --qpu-faint:#282b3b;--qpu-disabled:#9296ad;--qpu-focus:#b6affe;
  --qpu-warning:#f0b35c;--qpu-error:#ff8a93;
  --qpu-outer:none;
}
.qpu-page{display:block;height:100%;min-height:0;overflow-x:hidden;overflow-y:auto;background:var(--qpu-bg);color:var(--qpu-ink);font:14px/1.5 "Inter","Segoe UI Variable Text","Segoe UI","Noto Sans SC","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased;box-sizing:border-box}
.qpu-page{container:qpu-page / inline-size}
.qpu-page *,.qpu-key-card,.qpu-key-card *{box-sizing:border-box}
.qpu-page h1,.qpu-page h2,.qpu-page p,.qpu-page dl,.qpu-page dd,.qpu-page dt,.qpu-key-card h2,.qpu-key-card p{margin:0}
.qpu-page :where(button,input),.qpu-key-card :where(button,input){font:inherit;color:inherit;letter-spacing:inherit}
.qpu-page :where(button),.qpu-key-card :where(button){background:transparent;cursor:pointer;border:0;padding:0;white-space:nowrap}
.qpu-page :where(button:disabled),.qpu-key-card :where(button:disabled){cursor:default}
.qpu-page :where(a){color:inherit;text-decoration:none}
.qpu-page button,.qpu-page input,.qpu-option,.qpu-model,.qpu-search,.qpu-tab{transition:color var(--qpu-speed),border-color var(--qpu-speed),outline-color var(--qpu-speed)}
.qpu-page :is(button,input,a):focus-visible,.qpu-key-card :is(button,input):focus-visible,.qpu-pop :is(button,a):focus-visible{outline:2px solid var(--qpu-focus,var(--dsw-alias-brand-primary,#635cf6));outline-offset:3px}
.qpu-icon{width:17px;height:17px;flex:0 0 auto;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round;vertical-align:middle}
.qpu-icon-small{width:15px;height:15px}
.qpu-wrap{width:min(1072px,calc(100% - 96px));margin-inline:auto}
.qpu-mast{background:var(--qpu-bar);border-bottom:1px solid var(--qpu-border)}
.qpu-mast-inner{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;min-height:82px;gap:20px}
.qpu-brand{display:flex;align-items:center;gap:10px;font-size:21px;line-height:1.2;font-weight:650;letter-spacing:-.5px;white-space:nowrap;color:var(--qpu-ink)}
.qpu-brand svg{width:36px;height:36px;margin-left:-1px;flex:none}
.qpu-brand b{font-weight:680;letter-spacing:.1px}
.qpu-tabs{display:flex;justify-content:center;padding:4px;gap:2px;border-radius:999px;border:1px solid var(--qpu-hair);background:var(--qpu-subtle)}
.qpu-tab{display:flex;align-items:center;justify-content:center;height:33px;gap:8px;color:var(--qpu-muted);padding:0 22px;border:1px solid transparent;font-size:14px;font-weight:500;border-radius:999px}
.qpu-tab[aria-pressed=true]{background:var(--qpu-surface);color:var(--qpu-accent-ink);border-color:var(--qpu-border);font-weight:600;box-shadow:var(--qpu-outer)}
.qpu-tab:hover{color:var(--qpu-accent-ink)}
.qpu-tab[aria-pressed=true]:hover{border-color:var(--qpu-edge-hover)}
.qpu-tools{display:flex;align-items:center;justify-content:flex-end;gap:19px;font-size:13px;color:var(--qpu-text)}
.qpu-status{display:flex;align-items:center;gap:9px;white-space:nowrap;font-weight:500;color:var(--qpu-text)}
.qpu-status:before{content:"";width:7px;height:7px;border-radius:50%;background:var(--qpu-green);box-shadow:0 0 0 3px color-mix(in srgb,var(--qpu-green) 11%,transparent)}
.qpu-status.is-off:before{background:var(--qpu-neutral);box-shadow:none}
.qpu-vr{height:16px;width:1px;flex:none;background:var(--qpu-border)}
.qpu-control{display:flex;align-items:center;justify-content:center;gap:6px;min-height:32px;color:var(--qpu-muted);font-weight:450}
.qpu-control:hover:not(:disabled){color:var(--qpu-accent-ink)}
.qpu-control:disabled{opacity:.55}
.qpu-main{padding:32px 0 42px}
.qpu-card{background:var(--qpu-surface);box-shadow:var(--qpu-outer);border:1px solid var(--qpu-border);border-radius:var(--qpu-r)}
.qpu-card+.qpu-card{margin-top:20px}
.qpu-row{display:flex;align-items:center;justify-content:space-between;gap:16px}
.qpu-title{display:flex;align-items:center;gap:10px}
.qpu-title .qpu-icon:first-child{width:20px;height:20px;color:var(--qpu-accent)}
.qpu-section-name{font-size:18px;line-height:26px;font-weight:620;letter-spacing:-.25px}
.qpu-about{display:flex;align-items:flex-start;gap:12px;margin:28px 4px 0;color:var(--qpu-muted);font-size:13px;line-height:1.85}
.qpu-about .qpu-icon{margin-top:2px;width:19px;height:19px}
.qpu-about h2{font-size:14px;font-weight:550;color:var(--qpu-text);line-height:23px;letter-spacing:0;margin-bottom:3px}
.qpu-about p{margin:0}
.qpu-section{padding:25px 28px}
.qpu-section-head{min-height:36px}
.qpu-section-intro{display:flex;flex-direction:column;gap:0;min-width:0}
.qpu-subtitle{font-size:13px;color:var(--qpu-muted);margin-top:5px;line-height:1.65}
.qpu-actions{display:flex;align-items:center;gap:12px;font-size:13px;flex-wrap:wrap}
.qpu-action{display:flex;align-items:center;justify-content:center;height:35px;padding:0 14px;border-radius:10px;gap:6px;font-size:13px;font-weight:500;border:1px solid var(--qpu-border);color:var(--qpu-text);background:var(--qpu-surface)}
.qpu-action:hover:not(:disabled){border-color:var(--qpu-edge-hover);color:var(--qpu-accent-ink)}
.qpu-action:disabled{cursor:default;opacity:.55}
.qpu-action.qpu-link{padding:0 6px;background:transparent;color:var(--qpu-accent-ink);border:none}
.qpu-action.qpu-link:hover:not(:disabled){border-color:transparent;outline:none}
.qpu-action.qpu-link:disabled{opacity:.45}
.qpu-action.qpu-primary{background:var(--qpu-accent);color:var(--qpu-surface);border-color:transparent;padding:0 18px;font-weight:550}
.qpu-action.qpu-primary:hover:not(:disabled){border-color:var(--qpu-accent-hover);color:var(--qpu-surface);outline:1px solid var(--qpu-accent-hover)}
.qpu-action.qpu-primary:disabled{opacity:1;color:var(--qpu-disabled);background:var(--qpu-faint);outline:none}
.qpu-option-wrap{margin-top:19px;display:grid;gap:9px}
.qpu-option-wrap[aria-busy=true]{opacity:.6;pointer-events:none}
.qpu-option{display:flex;align-items:center;min-height:62px;border:1px solid var(--qpu-border);border-radius:12px;padding:9px 16px;gap:14px;background:var(--qpu-surface)}
.qpu-option.is-selected{border-color:var(--qpu-chosen-edge);background:var(--qpu-chosen)}
.qpu-option.is-selected .qpu-endpoint-name{color:var(--qpu-accent-ink)}
.qpu-option:hover,.qpu-option:focus-within{border-color:var(--qpu-edge-hover)}
.qpu-option.is-locked{opacity:.72}
.qpu-option-main{flex:1;min-width:0;display:grid;grid-template-columns:17px minmax(166px,21%) 1fr;align-items:center;cursor:pointer;column-gap:13px}
.qpu-endpoint-name{font-size:14px;font-weight:600;overflow-wrap:anywhere;min-width:0}
.qpu-endpoint-source{font-size:12px;line-height:18px;margin-top:1px;color:var(--qpu-muted);display:block;font-weight:400}
.qpu-page :where(code){font:12.5px/1.4 "Cascadia Mono","Consolas","SFMono-Regular",monospace;color:var(--qpu-muted);font-variant-ligatures:none;overflow-wrap:anywhere}
.qpu-endpoint-address{color:var(--qpu-text);font-size:13px}
.qpu-option-side{display:flex;align-items:center;gap:8px;flex:none}
.qpu-test{display:flex;align-items:center;justify-content:center;gap:5px;min-height:30px;padding:0 4px;font-size:13px;color:var(--qpu-muted);border:1px solid transparent;border-radius:8px;flex:none}
.qpu-test:hover:not(:disabled){color:var(--qpu-accent-ink)}
.qpu-test:disabled{opacity:.55}
.qpu-test .qpu-icon{width:15px;height:15px}
.qpu-option.is-selected .qpu-test{color:var(--qpu-accent-ink)}
.qpu-latency{font-size:11px;line-height:15px;font-variant-numeric:tabular-nums;max-width:130px;text-align:right;overflow-wrap:anywhere;color:var(--qpu-muted)}
.qpu-latency.is-ok{color:var(--qpu-positive)}
.qpu-latency.is-fail{color:var(--qpu-error)}
.qpu-option-delete{display:flex;align-items:center;justify-content:center;padding:4px;color:var(--qpu-muted);border-radius:6px}
.qpu-option-delete:hover{color:var(--qpu-error)}
.qpu-option-delete .qpu-icon{width:16px;height:16px}
.qpu-check{position:relative;width:17px;height:17px;display:grid;place-items:center;flex:none}
.qpu-check input{width:17px;height:17px;padding:0;margin:0;appearance:none;-webkit-appearance:none;background:var(--qpu-surface);border:1.4px solid color-mix(in srgb,var(--qpu-low) 55%,var(--qpu-surface));border-radius:5px;display:block;flex:none}
.qpu-check input[type=radio]{border-radius:50%}
.qpu-check input:checked{background:var(--qpu-accent);border-color:var(--qpu-accent)}
.qpu-check input[type=radio]:checked{background:var(--qpu-surface);border:1.75px solid var(--qpu-accent)}
.qpu-check input:disabled{opacity:.55}
.qpu-check-mark{position:absolute;inset:0;display:none;pointer-events:none}
.qpu-check input:checked+.qpu-check-mark{display:block}
.qpu-check-dot:after{content:"";position:absolute;inset:4px;border-radius:50%;background:var(--qpu-accent)}
.qpu-check-mark .qpu-icon{position:absolute;inset:0;width:100%;height:100%;padding:1px;color:var(--qpu-surface);stroke-width:3}
.qpu-models{padding:25px 28px 0}
.qpu-models-top{padding-bottom:16px}
.qpu-fold{display:flex;align-items:center;gap:10px;border-radius:6px;color:inherit}
.qpu-fold:hover{color:var(--qpu-accent-ink)}
.qpu-fold .qpu-arrow{width:16px;height:16px;color:var(--qpu-muted);transition:transform var(--qpu-speed)}
.qpu-fold[aria-expanded=false] .qpu-arrow{transform:rotate(-90deg)}
.qpu-count{display:inline-flex;align-items:center;gap:6px;border-radius:999px;font-size:12.5px;line-height:24px;color:var(--qpu-accent-ink);background:var(--qpu-plan);font-weight:550;padding:0 10px;white-space:nowrap}
.qpu-choice-tools{display:flex;align-items:center;gap:18px}
.qpu-search{height:35px;display:flex;align-items:center;gap:8px;min-width:110px;width:204px;padding:0 11px;border-radius:10px;border:1px solid var(--qpu-border);color:var(--qpu-muted);background:var(--qpu-surface)}
.qpu-search:focus-within,.qpu-search:hover{border-color:var(--qpu-edge-hover)}
.qpu-search input{padding:0;border:0;background:none;outline:none;min-width:0;width:100%;font-size:13px;color:var(--qpu-text)}
.qpu-search input::placeholder{color:var(--qpu-low)}
.qpu-switch{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--qpu-text);white-space:nowrap;cursor:pointer}
.qpu-switch-box{position:relative;display:inline-flex;flex:none}
.qpu-switch input{appearance:none;-webkit-appearance:none;margin:0;border:0;position:relative;width:30px;height:18px;background:color-mix(in srgb,var(--qpu-muted) 34%,var(--qpu-surface));border-radius:999px;display:block;flex:none}
.qpu-switch-knob{position:absolute;left:3px;top:3px;width:12px;height:12px;border-radius:50%;background:#fff;pointer-events:none;transition:transform var(--qpu-speed)}
.qpu-switch input:checked{background:var(--qpu-accent)}
.qpu-switch input:checked+.qpu-switch-knob{transform:translateX(12px)}
.qpu-switch input:disabled{opacity:.55}
.qpu-scroll{--qpu-list-height:482px;max-height:var(--qpu-list-height);overflow:auto;overscroll-behavior:auto;border-radius:4px}
.qpu-scroll.is-loading{height:var(--qpu-list-height);overflow:hidden}
.qpu-model-placeholder{display:flex;align-items:center;gap:12px;min-height:62px;padding:0 14px}
.qpu-model-placeholder:before,.qpu-model-placeholder:after{content:"";background:var(--qpu-faint);border-radius:5px}
.qpu-model-placeholder:before{width:17px;height:17px}
.qpu-model-placeholder:after{height:10px;width:32%;margin-bottom:18px;box-shadow:0 18px 0 var(--qpu-subtle)}
.qpu-model-placeholder:nth-child(3n):after{width:41%}
.qpu-model-placeholder:nth-child(3n+1):after{width:24%}
.qpu-scroll::-webkit-scrollbar{width:5px}
.qpu-scroll::-webkit-scrollbar-thumb{border-radius:6px;background:var(--qpu-border)}
.qpu-scroll::-webkit-scrollbar-track{background:transparent}
.qpu-model-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;gap:7px 16px;margin:1px 0;padding-right:4px}
.qpu-model{display:flex;align-items:center;min-width:0;gap:14px;min-height:62px;padding:8px 11px 8px 13px;border-radius:11px;border:1px solid transparent;background:var(--qpu-surface);position:relative}
.qpu-model.is-checked{background:var(--qpu-chosen);border-color:var(--qpu-chosen-edge)}
.qpu-model:hover,.qpu-model:focus-within{border-color:var(--qpu-edge-hover)}
.qpu-model-main{display:flex;align-items:center;cursor:pointer;gap:13px;min-width:0;flex:1}
.qpu-identity{min-width:0;display:flex;flex-direction:column}
.qpu-model-name{font-size:14.5px;display:flex;align-items:center;flex-wrap:wrap;gap:6px;font-weight:600;letter-spacing:-.08px;line-height:20px;overflow-wrap:anywhere}
.qpu-version{background:var(--qpu-tag);color:var(--qpu-accent-ink);font-size:11.5px;line-height:18px;border-radius:999px;letter-spacing:.2px;font-weight:550;padding:0 7px;white-space:nowrap}
.qpu-model.is-checked .qpu-version{background:var(--qpu-stamp)}
.qpu-model-id{display:block;font-size:12px;line-height:17px;margin-top:2px;color:var(--qpu-muted);overflow-wrap:anywhere}
.qpu-review{display:flex;align-items:center;gap:7px;white-space:nowrap;color:var(--qpu-muted);font-size:12px;line-height:18px;flex:none}
.qpu-review:before{content:"";border-radius:50%;height:5px;width:5px;background:var(--qpu-neutral);flex:none}
.qpu-review.is-ok{color:var(--qpu-positive)}
.qpu-review.is-ok:before{background:var(--qpu-green)}
.qpu-review.is-error{color:var(--qpu-error)}
.qpu-review.is-error:before{background:var(--qpu-error)}
.qpu-model .qpu-test{font-size:12.5px;padding:0 5px;min-height:26px;color:color-mix(in srgb,var(--qpu-accent-ink) 68%,var(--qpu-muted))}
.qpu-model .qpu-test:hover:not(:disabled){border-color:var(--qpu-chosen-edge);color:var(--qpu-accent-ink)}
.qpu-model-empty{grid-column:1/-1;font-size:14px;color:var(--qpu-muted);padding:28px 0 40px;text-align:center;margin:0}
.qpu-footer{display:flex;align-items:center;justify-content:space-between;gap:16px;border-top:1px solid var(--qpu-hair);padding:17px 0 19px;margin-top:14px}
.qpu-footer>.qpu-actions{gap:20px}
.qpu-footer .qpu-control{color:var(--qpu-text);min-height:32px}
.qpu-footer .qpu-control:hover:not(:disabled){color:var(--qpu-accent-ink)}
.qpu-footer .qpu-control:disabled{opacity:.55}
.qpu-refresh-label{display:grid}
.qpu-refresh-label>span{grid-area:1/1}
.qpu-refresh-label>[aria-hidden=true]{visibility:hidden}
.qpu-footer .qpu-action{height:36px;min-width:94px}
.qpu-footer-end{display:flex;align-items:center;justify-content:flex-end;gap:12px;min-width:0;flex-wrap:wrap}
.qpu-picker-note{font-size:12px;color:var(--qpu-muted);overflow-wrap:anywhere}
.qpu-picker-state{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:14px;border:1px dashed var(--qpu-border);border-radius:12px;background:var(--qpu-surface);font-size:13px;line-height:20px}
.qpu-picker-state-copy{flex:1;display:flex;flex-direction:column;gap:3px;min-width:0}
.qpu-models>.qpu-picker-state{margin-bottom:25px}
.qpu-section>.qpu-picker-state{margin-top:19px}
.qpu-picker-state-title{font-size:13px;line-height:20px}
.qpu-picker-state-title.is-error{color:var(--qpu-error)}
.qpu-picker-state-detail{font-size:12px;line-height:18px;color:var(--qpu-muted)}
.qpu-picker-spinner{display:inline-block;width:14px;height:14px;border:2px solid var(--qpu-border);border-top-color:var(--qpu-accent);border-radius:50%;animation:qpu-spin .8s linear infinite;flex:none}
.qpu-state-card{padding:28px 30px}
.qpu-state-title{display:flex;align-items:center;gap:10px;font-size:18px;line-height:26px;font-weight:620;letter-spacing:-.25px}
.qpu-state-title .qpu-icon{width:20px;height:20px;color:var(--qpu-accent)}
.qpu-state-copy{margin-top:10px;font-size:13px;line-height:1.8;color:var(--qpu-muted);overflow-wrap:anywhere}
.qpu-state-actions{margin-top:18px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.qpu-loading-row{display:flex;align-items:center;gap:8px}
.qpu-url{display:block;margin-top:14px;font-size:12px;line-height:1.6;word-break:break-all;color:var(--qpu-ink);background:var(--qpu-bg);border:1px solid var(--qpu-border);border-radius:10px;padding:11px 13px;text-decoration:none;transition:border-color var(--qpu-speed),color var(--qpu-speed)}
.qpu-url:hover{border-color:var(--qpu-edge-hover);color:var(--qpu-accent-ink)}
.qpu-pinned-url{display:inline-block;margin-top:8px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;line-height:16px;padding:3px 8px;border-radius:6px;background:var(--qpu-subtle);color:var(--qpu-muted);word-break:break-all}
.qpu-custom-hint{font-size:12px;line-height:18px;color:var(--qpu-muted)}
.qpu-boosters{padding:25px 28px}
.qpu-booster-list{margin:14px 0 0;padding:0;list-style:none;display:flex;flex-direction:column}
.qpu-booster-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 0;border-top:1px solid var(--qpu-hair)}
.qpu-booster-row:first-child{border-top:none;padding-top:0}
.qpu-booster-row:last-child{padding-bottom:0}
.qpu-booster-copy{display:flex;flex-direction:column;gap:2px;min-width:0}
.qpu-booster-name{font-size:13px;font-weight:550;color:var(--qpu-text);overflow-wrap:anywhere}
.qpu-booster-expiry{font-size:12px;line-height:18px;color:var(--qpu-muted)}
.qpu-booster-value{font-size:15px;font-weight:590;color:var(--qpu-ink);white-space:nowrap;font-variant-numeric:tabular-nums}
.qpu-booster-value b{color:var(--qpu-accent-ink);font-weight:590}
.qpu-booster-value small{font-size:12px;font-weight:500;color:var(--qpu-muted);margin-left:4px}
.qpu-confirm{width:min(410px,calc(100% - 32px));border-radius:18px;border:1px solid var(--qpu-border);background:var(--qpu-surface);padding:24px;color:var(--qpu-ink);box-shadow:0 14px 60px #080b311c}
.qpu-confirm::backdrop{background:#16183640}
.qpu-confirm h2{font-size:18px;line-height:26px;font-weight:620;letter-spacing:-.25px}
.qpu-confirm p{margin-top:8px;color:var(--qpu-muted);font-size:13px;line-height:1.8}
.qpu-confirm .qpu-actions{justify-content:flex-end;margin-top:22px}
.qpu-field{display:grid;gap:6px;margin-top:14px;font-size:13px;color:var(--qpu-text)}
.qpu-field input{padding:10px 12px;border:1px solid var(--qpu-border);background:var(--qpu-bg);border-radius:10px;min-width:0;color:var(--qpu-ink)}
.qpu-field input:hover{border-color:var(--qpu-edge-hover)}
.qpu-field input:focus-visible{outline:2px solid var(--qpu-focus);outline-offset:2px;border-color:var(--qpu-edge-hover)}
.qpu-card-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px 16px;flex-wrap:wrap}
.qpu-card-heading{display:flex;flex-direction:column;gap:4px;min-width:0}
.qpu-card-title{margin:0;font-size:14px;line-height:20px;font-weight:600;color:var(--qpu-ink)}
.qpu-notice{margin:0;font-size:13px;line-height:20px;color:var(--qpu-muted);overflow-wrap:anywhere}
.qpu-notice-error{margin:0;font-size:13px;line-height:20px;color:var(--qpu-error);overflow-wrap:anywhere}
.qpu-field-row{display:flex;flex-direction:column;gap:6px;min-width:0}
.qpu-field-label{font-size:12px;line-height:18px;color:var(--qpu-muted)}
.qpu-input{width:100%;min-width:0;box-sizing:border-box;min-height:35px;padding:7px 11px;border:1px solid var(--qpu-border);border-radius:10px;background:var(--qpu-bg);color:var(--qpu-ink);font:inherit;font-size:13px;transition:border-color var(--qpu-speed),outline-color var(--qpu-speed)}
.qpu-input:hover{border-color:var(--qpu-edge-hover)}
.qpu-input:focus-visible{outline:2px solid var(--qpu-focus);outline-offset:2px;border-color:var(--qpu-edge-hover)}
.qpu-button{display:inline-flex;align-items:center;justify-content:center;min-height:35px;padding:0 18px;border:1px solid transparent;border-radius:10px;background:var(--qpu-accent,var(--dsw-alias-button-primary-fill,var(--dsw-alias-brand-primary)));color:var(--qpu-surface,#fff);font:inherit;font-size:13px;font-weight:550;cursor:pointer;transition:color var(--qpu-speed),border-color var(--qpu-speed),outline-color var(--qpu-speed),background-color var(--qpu-speed)}
.qpu-button:hover:not(:disabled){border-color:var(--qpu-accent-hover,var(--dsw-alias-brand-primary));outline:1px solid var(--qpu-accent-hover,var(--dsw-alias-brand-primary))}
.qpu-button:disabled{cursor:default;color:var(--qpu-disabled,var(--dsw-alias-label-secondary));background:var(--qpu-faint,var(--dsw-alias-bg-layer-1));opacity:.75}
.qpu-ghost{min-height:32px;padding:5px 12px;border:1px solid var(--qpu-border,var(--dsw-alias-border-l2));border-radius:8px;background:var(--qpu-surface,var(--dsw-alias-bg-base));color:var(--qpu-ink,var(--dsw-alias-label-primary));font:inherit;font-size:13px;cursor:pointer;transition:background-color 120ms ease,border-color 120ms ease,color 120ms ease}
.qpu-ghost:hover:not(:disabled){border-color:var(--qpu-edge-hover,var(--dsw-alias-brand-primary));color:var(--qpu-accent-ink,var(--dsw-alias-brand-primary))}
.qpu-ghost:disabled{opacity:.45;cursor:default}
.qpu-inline-status{font-size:12px;line-height:18px;overflow-wrap:anywhere}
.qpu-inline-status.is-ok{color:var(--qpu-positive,var(--dsw-alias-state-success-primary,#15803d))}
.qpu-inline-status.is-error{color:var(--qpu-error,var(--dsw-alias-state-error-primary))}
.qpu-key-card{display:flex;flex-direction:column;gap:12px;min-width:0;padding:14px 16px;border:1px solid var(--qpu-border);border-radius:12px;background:var(--qpu-surface);box-shadow:var(--qpu-outer)}
.qpu-key-status{display:inline-flex;align-items:center;gap:6px;font-size:12px;line-height:18px;color:var(--qpu-muted);white-space:nowrap}
.qpu-key-dot{width:7px;height:7px;flex:none;border-radius:50%;background:var(--qpu-border)}
.qpu-key-status.is-ok{color:var(--qpu-positive)}
.qpu-key-status.is-missing{color:var(--qpu-warning)}
.qpu-key-status.is-ok .qpu-key-dot,.qpu-key-status.is-missing .qpu-key-dot{background:currentColor}
.qpu-key-hint{margin-top:-2px;font-size:12px}
/* DSH provider rows render the provider-card seat even while collapsed; show
   the key form only inside an expanded row, like the DeepSeek API editor. */
li:not([class*="rowCardOpen"]) .qpu-key-card{display:none}
li:has(.qpu-key-card) > [class$="_editor"] > [class*="advancedHint"]{display:none}
.qpu-ring-root{display:inline-flex;align-items:center;gap:0}
.qpu-ring-button{display:inline-flex;align-items:center;justify-content:center;padding:0;border:none;background:none;border-radius:999px;cursor:pointer;color:var(--dsw-alias-label-secondary)}
.qpu-ring-button:hover{background:none}
.qpu-ring{display:block;width:34px;height:18px}
.qpu-ring-track{fill:none;stroke:#e8e9f8;stroke-width:1.4}
.qpu-ring-arc{fill:none;stroke:#6660ee;stroke-width:1.4;stroke-linecap:round;transition:stroke-dasharray .4s ease}
.qpu-ring.is-warning .qpu-ring-arc{stroke:var(--dsw-alias-state-warn-primary, #d97706)}
.qpu-ring.is-critical .qpu-ring-arc{stroke:var(--dsw-alias-state-error-primary)}
.qpu-ring.is-idle .qpu-ring-arc{stroke:var(--dsw-alias-label-secondary)}
.qpu-ring-wrap{position:relative;display:inline-flex;align-items:center;justify-content:center;width:34px;height:18px;flex:none}
.qpu-ring-label{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:10px;line-height:1;font-weight:600;font-variant-numeric:tabular-nums;color:#191c32;pointer-events:none}
body[data-ds-dark-theme] .qpu-ring-track{stroke:#36384f}
body[data-ds-dark-theme] .qpu-ring-arc{stroke:#9d97ff}
body[data-ds-dark-theme] .qpu-ring-label{color:#f1f2ff}
.qpu-spinner{display:inline-block;flex:none;border:2px solid color-mix(in srgb,var(--qpu-border,var(--dsw-alias-border-l1)) 70%,var(--qpu-surface,var(--dsw-alias-bg-layer-1)));border-top-color:var(--qpu-accent,#665CEE);border-radius:50%;animation:qpu-spin .8s linear infinite}
@keyframes qpu-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){
  .qpu-page *,.qpu-key-card *{transition:none!important}
  .qpu-spinner,.qpu-picker-spinner{animation-duration:2.4s}
  .qpu-ring-arc{transition:none}
}
.qpu-pop{position:fixed;z-index:2147483000;box-sizing:border-box;display:flex;flex-direction:column;gap:10px;inline-size:min(300px,calc(100dvw - 16px));max-block-size:min(65dvh,420px);overflow:auto;padding:10px 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);box-shadow:0 12px 32px rgba(0,0,0,.18)}
@media (max-width:560px),(pointer:coarse){
  .qpu-pop button{min-height:44px;min-width:44px}
}
.qpu-pop-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.qpu-pop-title{font-size:14px;font-weight:600}
.qpu-pop-close{border:none;background:none;padding:0 2px;font:inherit;font-size:16px;line-height:1;color:var(--dsw-alias-label-secondary);cursor:pointer}
.qpu-pop-plan{font-size:12px;color:var(--dsw-alias-label-secondary)}
.qpu-pop-value{font-size:21px;font-weight:600;line-height:1.15;font-variant-numeric:tabular-nums}
.qpu-pop-meta{font-size:12px;color:var(--dsw-alias-label-secondary)}
.qpu-pop-bar{height:6px;border-radius:4px;background:var(--dsw-alias-border-l2);overflow:hidden}
.qpu-pop-bar-fill{height:100%;border-radius:4px}
.qpu-pop-list{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.qpu-pop-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.qpu-pop-close{min-inline-size:32px;min-block-size:32px}
.qpu-page :is(.qpu-button,.qpu-ghost,.qpu-input,.qpu-test),.qpu-pop :is(.qpu-pop-close,.qpu-ghost,.qpu-button),.qpu-ring-button{transition:color var(--qpu-speed,150ms ease-out),border-color var(--qpu-speed,150ms ease-out),background-color var(--qpu-speed,150ms ease-out)}
@container qpu-page (max-width:1080px){
  .qpu-wrap{width:calc(100% - 56px)}
  .qpu-mast-inner{grid-template-columns:auto 1fr auto;gap:32px}
  .qpu-tabs{justify-self:start}
  .qpu-model{gap:8px}
  .qpu-model-grid{column-gap:8px}
  .qpu-model-main{gap:9px}
  .qpu-review{font-size:11.5px}
  .qpu-model .qpu-test{font-size:12px}
}
@container qpu-page (max-width:940px){
  .qpu-wrap{width:calc(100% - 40px)}
  .qpu-mast-inner{gap:18px}
  .qpu-tools{gap:14px}
  .qpu-tab{padding:0 15px}
  .qpu-section,.qpu-models,.qpu-boosters{padding-left:22px;padding-right:22px}
  .qpu-model-grid{grid-template-columns:1fr}
  .qpu-model{gap:16px}
  .qpu-model .qpu-review,.qpu-model .qpu-test{font-size:13px}
  .qpu-option-main{grid-template-columns:17px 120px 1fr}
  .qpu-endpoint-address{font-size:12px}
  .qpu-usage-card{padding:27px}
}
@container qpu-page (max-width:790px){
  .qpu-mast-inner{grid-template-columns:1fr auto;gap:16px;padding:18px 0}
  .qpu-brand{font-size:19px}
  .qpu-brand svg{width:30px;height:30px}
  .qpu-tabs{grid-area:2/1/3/3;justify-self:stretch}
  .qpu-tab{flex:1}
  .qpu-main{padding:20px 0 28px}
  .qpu-section-head{align-items:stretch;flex-direction:column;gap:13px}
  .qpu-section-head .qpu-actions{justify-content:flex-end}
  .qpu-choice-tools{justify-content:space-between}
  .qpu-option-main{grid-template-columns:17px 1fr;row-gap:3px}
  .qpu-endpoint-source{display:inline;margin-left:10px}
  .qpu-endpoint-address{grid-column:2/-1;font-size:12px}
  .qpu-option{padding-inline:12px}
  .qpu-search{flex:1}
  .qpu-footer .qpu-actions{gap:14px}
}
@container qpu-page (max-width:560px){
  .qpu-wrap{width:calc(100% - 28px)}
  .qpu-mast-inner{gap:14px 6px}
  .qpu-brand{font-size:17px;gap:6px}
  .qpu-brand svg{width:26px;height:26px}
  .qpu-tools{gap:10px;font-size:12px}
  .qpu-tools .qpu-control span,.qpu-tools .qpu-vr{display:none}
  .qpu-tools .qpu-control{width:26px}
  .qpu-status{gap:6px}
  .qpu-status:before{width:6px;height:6px}
  .qpu-card+.qpu-card{margin-top:16px}
  .qpu-boosters{padding:22px}
  .qpu-about{margin:20px 2px 0}
  .qpu-section,.qpu-models{padding:20px 16px}
  .qpu-models{padding-bottom:0}
  .qpu-section-head .qpu-actions{gap:8px}
  .qpu-action{padding:0 10px}
  .qpu-action.qpu-link{padding:0}
  .qpu-option{gap:8px;align-items:flex-start;flex-wrap:wrap}
  .qpu-option-main{flex:1 1 100%;grid-template-columns:17px 1fr;column-gap:9px}
  .qpu-endpoint-address{grid-column:2/-1;margin-top:4px}
  .qpu-endpoint-source{font-size:11px;margin-left:6px}
  .qpu-option-side{width:100%;justify-content:flex-end;padding-left:26px}
  .qpu-option .qpu-test{font-size:12px}
  .qpu-model{display:grid;grid-template-columns:1fr auto;gap:5px;padding:10px;min-height:83px}
  .qpu-model-main{grid-column:1/2}
  .qpu-model .qpu-review{grid-column:1/2;grid-row:2;justify-self:start;margin-left:26px;font-size:11.5px}
  .qpu-model .qpu-test{grid-column:2;grid-row:1/3}
  .qpu-model-grid{gap:5px}
  .qpu-scroll{--qpu-list-height:443px}
  .qpu-model-placeholder{min-height:83px}
  .qpu-models>.qpu-picker-state{margin-bottom:20px}
  .qpu-footer{flex-wrap:wrap;gap:14px}
  .qpu-footer>.qpu-actions{width:100%;justify-content:space-between;gap:8px}
  .qpu-footer .qpu-vr{display:none}
  .qpu-footer .qpu-action{width:100%}
  .qpu-footer .qpu-control{font-size:12px;gap:3px}
  .qpu-footer-end{width:100%;justify-content:space-between}
  .qpu-choice-tools{gap:10px}
  .qpu-title{gap:8px}
  .qpu-footer>.qpu-actions{flex-wrap:wrap}
  .qpu-state-card{padding:22px}
}
@container qpu-page (max-width:385px){
  .qpu-tools{gap:6px}
  .qpu-tools .qpu-control{width:22px}
  .qpu-brand{font-size:15px}
  .qpu-brand svg{width:22px;height:22px}
  .qpu-section,.qpu-models{padding-inline:12px}
  .qpu-endpoint-source{display:none}
  .qpu-count{font-size:11px;padding:0 7px}
  .qpu-title{gap:6px}
  .qpu-section-name,.qpu-state-title{font-size:16px}
  .qpu-boosters{padding:18px}
}
/* ── model discovery, naming, and brand rules ── */
.qpu-choice-tools{gap:13px}
.qpu-models-top .qpu-title{gap:8px;flex-wrap:wrap}
.qpu-brands{position:relative}
.qpu-brand-filter{display:flex;align-items:center;justify-content:space-between;gap:11px;min-width:111px;height:35px;padding:0 14px;border-radius:10px;border:1px solid var(--qpu-border);background:var(--qpu-surface);color:var(--qpu-text);font-size:13px;font-weight:450}
.qpu-brand-filter:hover,.qpu-brand-filter[aria-expanded=true]{border-color:var(--qpu-edge-hover);color:var(--qpu-accent-ink)}
.qpu-brand-filter>span{max-width:121px;overflow:hidden;text-overflow:ellipsis}
.qpu-brand-filter .qpu-icon{transition:transform var(--qpu-speed)}
.qpu-brand-filter[aria-expanded=true] .qpu-icon{transform:rotate(180deg)}
.qpu-brand-menu{width:215px;background:var(--qpu-surface);border:1px solid var(--qpu-border);border-radius:14px;box-shadow:0 9px 32px #16174414,0 3px 6px #17184407;padding:7px;position:absolute;top:calc(100% + 7px);left:0;z-index:4}
.qpu-brand-list{max-height:min(280px,40vh);overflow:auto}
.qpu-brand-entry{display:flex;gap:3px;align-items:center}
.qpu-brand-link{display:grid;align-items:center;grid-template-columns:16px minmax(0,1fr) auto;text-align:left;color:var(--qpu-text);flex:1;min-width:0;padding:8px;gap:7px;font-size:13px;line-height:20px;border-radius:8px}
.qpu-brand-link>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.qpu-brand-link small{font-size:12px;color:var(--qpu-muted)}
.qpu-brand-link[aria-pressed=true]{color:var(--qpu-accent-ink);background:var(--qpu-chosen);font-weight:600}
.qpu-brand-link[aria-pressed=false] .qpu-icon{visibility:hidden}
.qpu-brand-link:hover,.qpu-edit-name:hover,.qpu-x:hover,.qpu-restore:hover{color:var(--qpu-accent-ink)}
.qpu-add-brand{width:100%;display:flex;align-items:center;gap:6px;justify-content:flex-start;border-top:1px solid var(--qpu-hair);padding:10px 8px 6px;margin-top:5px;color:var(--qpu-accent-ink);font-size:13px;min-height:34px}
.qpu-fresh-filter,.qpu-new-label{display:inline-flex;gap:6px;align-items:center;color:var(--qpu-accent-ink);font-size:12px;line-height:22px;font-weight:500;border:1px solid var(--qpu-chosen-edge);padding:0 9px;border-radius:999px}
.qpu-fresh-filter:before{content:"";width:5px;height:5px;border-radius:50%;background:var(--qpu-accent)}
.qpu-fresh-filter:hover,.qpu-fresh-filter[aria-pressed=true]{border-color:var(--qpu-edge-hover)}
.qpu-fresh-filter[aria-pressed=true]{background:var(--qpu-plan)}
.qpu-new-label{font-size:11px;line-height:17px;padding:0 5px;background:var(--qpu-plan);border:0;border-radius:6px}
.qpu-model{gap:10px}
.qpu-model .qpu-row-main{display:flex;align-items:center;gap:12px;min-width:0;flex:1}
.qpu-model .qpu-identity{flex:1;min-width:0}
.qpu-model .qpu-row-main label{flex:initial}
.qpu-model .qpu-model-name{gap:5px;flex-wrap:nowrap;min-height:21px}
.qpu-model .qpu-model-name .qpu-name-part,.qpu-version,.qpu-chat-name,.qpu-chat-ver,.qpu-saved-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.qpu-model .qpu-model-name .qpu-name-part{font-weight:600;cursor:pointer;display:block;flex:0 1 auto;overflow-wrap:anywhere}
.qpu-model .qpu-model-name .qpu-name-part.is-unset{color:var(--qpu-muted);font-weight:450}
.qpu-model .qpu-version,.qpu-trial-result .qpu-version,.qpu-saved-row .qpu-version{flex:none;max-width:82px}
.qpu-model .qpu-model-id{margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.qpu-edit-name,.qpu-x,.qpu-mini-edit{display:inline-flex;align-items:center;gap:4px;justify-content:center;width:24px;height:24px;color:var(--qpu-low);border-radius:6px;flex:none}
.qpu-edit-name .qpu-icon,.qpu-mini-edit .qpu-icon{width:14px;height:14px}
.qpu-edit-name{height:21px;width:22px;color:var(--qpu-neutral)}
.qpu-model:hover .qpu-edit-name,.qpu-edit-name:focus-visible,.qpu-edit-name.is-new,.qpu-mini-edit:hover{color:var(--qpu-accent-ink)}
.qpu-edit-name.is-new{width:auto;font-size:12px;font-weight:500;padding:0 3px}
.qpu-edit-name.is-new .qpu-icon{width:13px;height:13px}
.qpu-model .qpu-test{min-width:39px}
.qpu-review.is-loading{color:var(--qpu-accent-ink)}
.qpu-review.is-loading:before{width:9px;height:9px;background:none;border:1.5px solid var(--qpu-plan-edge);border-top-color:var(--qpu-accent);animation:qpu-spin .7s linear infinite}
.qpu-review.is-error{color:var(--qpu-warning)}
.qpu-review.is-error:before{background:currentColor}
.qpu-save-group,.qpu-edit-footer,.qpu-dialog-title,.qpu-rule-hint,.qpu-rule-hint>span,.qpu-review-line,.qpu-add-choice,.qpu-trial-result,.qpu-format-choice{display:flex;align-items:center}
.qpu-save-group{gap:18px}
.qpu-changed{color:var(--qpu-muted);font-size:12px}
.qpu-changed:before{content:"";display:inline-block;border-radius:50%;background:var(--qpu-accent);height:6px;width:6px;margin-right:6px;vertical-align:2px}
.qpu-model.is-dirty .qpu-edit-name{color:var(--qpu-accent-ink)}
.qpu-footer .qpu-actions{gap:17px}
.qpu-models{position:relative}
.qpu-footer{position:relative;background:var(--qpu-surface);z-index:2;flex-wrap:wrap}
.qpu-review-line .qpu-check-title small{font-weight:400;color:var(--qpu-muted);font-size:12px;margin-left:5px}
.qpu-trial-result strong:empty{min-height:21px}
.qpu-trial-result strong:empty:after{content:"—";font-weight:400;color:var(--qpu-low)}
.qpu-trial-result>span:first-child{white-space:nowrap}
.qpu-confirm.qpu-model-dialog{color:var(--qpu-ink);width:min(486px,calc(100% - 28px));padding:25px 26px;max-height:calc(100dvh - 32px);overflow:auto}
.qpu-model-dialog::backdrop{background:rgb(18 20 50 / .26);backdrop-filter:blur(2px)}
.qpu-model-dialog p{font-size:13px;line-height:1.6}
.qpu-local-note{display:flex;align-items:flex-start;gap:9px;color:var(--qpu-text);background:var(--qpu-chosen);padding:12px 13px;border-radius:10px;margin-top:14px;font-size:12.5px;line-height:1.8}
.qpu-local-note .qpu-icon{margin-top:3px;color:var(--qpu-accent)}
.qpu-local-note strong{font-weight:600;color:var(--qpu-accent-ink);font-size:13px}
.qpu-dialog-title{justify-content:space-between;gap:16px}
.qpu-dialog-title .qpu-x{width:30px;height:30px;margin-right:-5px}
.qpu-dialog-title h2{font-size:19px;line-height:1.25}
.qpu-origin{color:var(--qpu-muted);display:flex;align-items:baseline;gap:10px;margin-top:7px;font-size:13px}
.qpu-origin code{color:var(--qpu-text);font-size:13px;min-width:0;flex:1;overflow-wrap:anywhere}
.qpu-capacities{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(155px,100%),1fr));gap:12px;margin-top:16px}
.qpu-name-fields,.qpu-brand-fields{display:grid;grid-template-columns:minmax(0,1fr) 112px;gap:12px;margin-top:21px}
.qpu-brand-fields{grid-template-columns:1fr 1fr}
.qpu-model-dialog .qpu-field{margin:0;font-size:13px;font-weight:550;min-width:0;gap:7px}
.qpu-model-dialog .qpu-field input{background:var(--qpu-surface);font-size:14px;font-weight:450;height:40px;color:var(--qpu-ink);width:100%;padding:0 11px;outline:none}
.qpu-model-dialog .qpu-field input:focus{border-color:var(--qpu-edge-hover);box-shadow:0 0 0 3px color-mix(in srgb,var(--qpu-accent) 10%,transparent)}
.qpu-model-dialog .qpu-field input::placeholder{color:var(--qpu-low)}
.qpu-rule-hint{font-size:12px;color:var(--qpu-muted);margin-top:10px;line-height:19px;gap:10px;justify-content:space-between}
.qpu-rule-hint>span{gap:6px;min-width:0}
.qpu-rule-hint .qpu-icon{color:var(--qpu-accent)}
.qpu-restore{color:var(--qpu-accent-ink);font-size:12px;flex:none}
.qpu-restore:disabled{color:var(--qpu-low)}
.qpu-alias-warning{font-size:12px;color:var(--qpu-muted);margin-top:6px;line-height:1.6}
.qpu-sample,.qpu-try-area{margin-top:19px;border:1px solid var(--qpu-hair);background:var(--qpu-bg);border-radius:12px;padding:14px 16px 20px}
.qpu-sample>span{color:var(--qpu-muted);font-size:12px}
.qpu-sample>div{display:flex;justify-content:center;min-width:0}
.qpu-live-chip{margin-top:13px}
.qpu-chat-chip{height:38px;display:inline-flex;align-items:center;max-width:100%;background:var(--qpu-plan);border:1px solid var(--qpu-plan-edge);color:var(--qpu-ink);border-radius:999px;padding:0 12px 0 7px;gap:0;white-space:nowrap;transition:border-color var(--qpu-speed)}
.qpu-chat-chip:hover{border-color:var(--qpu-edge-hover)}
.qpu-chat-meter{flex:none;display:grid;place-items:center;width:42px;height:22px;position:relative;font-size:12px;font-weight:600;color:var(--qpu-text)}
.qpu-chat-meter svg{position:absolute;inset:0;fill:none;stroke-width:1.8;stroke-linecap:round;width:100%;height:100%}
.qpu-chat-ver{background:var(--qpu-stamp);color:var(--qpu-accent-ink);font-size:13px;font-weight:600;padding:0 8px;height:22px;line-height:22px;border-radius:99px;margin-left:4px;max-width:26%;flex-shrink:0}
.qpu-chat-name{margin-left:10px;font-size:16px;font-weight:500;letter-spacing:-.2px}
.qpu-chat-effort{margin-left:9px;font-size:13px;color:var(--qpu-muted);font-weight:450}
.qpu-chat-chip .qpu-icon{margin-left:6px;color:var(--qpu-muted)}
.qpu-chat-chip:hover .qpu-icon{color:var(--qpu-accent-ink)}
.qpu-review-line{margin:13px 0 15px;gap:12px;min-height:39px}
.qpu-review-line .qpu-check-title{font-size:13px;font-weight:550}
.qpu-review-line .qpu-action{margin-left:auto;height:30px;padding:0 11px;font-size:12px}
.qpu-review-line .qpu-action:disabled{color:var(--qpu-muted)}
.qpu-edit-footer{border-top:1px solid var(--qpu-hair);padding-top:18px;justify-content:space-between;gap:10px}
.qpu-edit-footer .qpu-actions{margin:0;gap:9px}
.qpu-add-choice{gap:9px;font-size:13px;cursor:pointer;color:var(--qpu-text)}
.qpu-format-line{font-weight:500;font-size:13px;margin-top:19px;justify-content:space-between;gap:12px}
.qpu-format-choice{gap:15px}
.qpu-format-choice label{display:flex;align-items:center;gap:5px;cursor:pointer;font-weight:400}
.qpu-format-choice input{margin:0;width:15px;height:15px;accent-color:var(--qpu-accent)}
.qpu-try-area{padding:15px;margin-bottom:19px}
.qpu-try-area .qpu-field input{font:13px Consolas,monospace;height:36px}
.qpu-trial-result{gap:8px;font-size:12px;margin-top:14px;color:var(--qpu-muted)}
.qpu-trial-result strong{font-size:14px;font-weight:550;color:var(--qpu-ink);overflow-wrap:anywhere;min-width:0}
.qpu-trial-result>span:first-child{flex:none}
.qpu-trial-result .qpu-version,.qpu-saved-row .qpu-version{font-weight:550;border-radius:999px;background:var(--qpu-plan);color:var(--qpu-accent-ink);font-size:12px;padding:1px 7px}
.qpu-trial-note{font-size:12px;color:var(--qpu-muted);margin-top:7px;line-height:1.6}
.qpu-delete-brand{color:#b24249}
body[data-ds-dark-theme] .qpu-delete-brand{color:#ffa3a8}
.qpu-delete-brand[hidden]+.qpu-actions{margin-left:auto}
.qpu-saved-chip{display:flex;justify-content:center;padding:20px 12px}
.qpu-saved-list{margin-top:12px;max-height:min(40vh,340px);overflow:auto;padding:2px}
.qpu-saved-row{width:100%;display:flex;justify-content:space-between;align-items:center;padding:10px 12px;text-align:left;gap:9px;border-radius:10px;white-space:normal;border:1px solid transparent}
.qpu-saved-row:hover{border-color:var(--qpu-edge-hover)}
.qpu-saved-row[aria-pressed=true]{background:var(--qpu-chosen);color:var(--qpu-accent-ink);border-color:var(--qpu-chosen-edge)}
.qpu-saved-row .qpu-identity{flex:1}
.qpu-saved-row .qpu-identity code{white-space:normal}
.qpu-saved-row .qpu-saved-name{font-weight:550;display:flex;gap:8px;align-items:center;white-space:normal;overflow-wrap:anywhere}
.qpu-tip{position:fixed;z-index:2147483001;bottom:25px;left:50%;transform:translateX(-50%);max-width:90%;width:max-content;padding:12px 20px;font-size:13px;border-radius:12px;color:var(--qpu-surface);background:var(--qpu-ink);text-align:center;box-shadow:0 3px 16px #16183620;pointer-events:none}
@container qpu-page (max-width:1080px){
  .qpu-models-top{gap:10px}
  .qpu-choice-tools{gap:10px}
  .qpu-choice-tools .qpu-search{width:172px}
  .qpu-model .qpu-row-main{gap:8px}
  .qpu-model .qpu-model-name{font-size:14px;gap:4px}
  .qpu-model{gap:7px}
  .qpu-model .qpu-model-name .qpu-version{padding-inline:5px}
}
@container qpu-page (max-width:940px){
  .qpu-choice-tools .qpu-search{width:163px}
  .qpu-models-top .qpu-subtitle{max-width:322px}
  .qpu-model .qpu-model-name{font-size:14.5px}
  .qpu-model{gap:13px}
  .qpu-model .qpu-row-main{gap:12px}
  .qpu-model .qpu-model-name{gap:6px}
  .qpu-footer .qpu-actions{gap:13px}
}
@container qpu-page (max-width:820px){
  .qpu-models-top{align-items:stretch;flex-direction:column;gap:13px}
  .qpu-models-top .qpu-subtitle{max-width:none}
  .qpu-choice-tools .qpu-search{width:auto;flex:1}
  .qpu-footer{gap:11px}
  .qpu-save-group{margin-left:auto}
  .qpu-footer .qpu-actions{gap:12px}
  .qpu-save-group{gap:14px}
}
@container qpu-page (max-width:700px){
  .qpu-footer .qpu-actions{width:100%;justify-content:space-between}
  .qpu-save-group{width:100%;justify-content:space-between}
  .qpu-save-group .qpu-action{margin-left:auto}
  .qpu-footer{padding:12px 0 14px;gap:9px}
  .qpu-choice-tools{flex-wrap:wrap}
}
@container qpu-page (max-width:560px){
  .qpu-brand-entry .qpu-brand-link{padding-block:10px}
  .qpu-brand-menu{top:calc(100% + 6px)}
  .qpu-choice-tools{display:grid;grid-template-columns:1fr auto;gap:10px}
  .qpu-choice-tools .qpu-search{grid-area:1/1/2/3}
  .qpu-brand-filter{height:32px}
  .qpu-model{gap:3px 7px}
  .qpu-model .qpu-row-main{grid-column:1/2;gap:9px}
  .qpu-model .qpu-identity{min-width:0}
  .qpu-model .qpu-model-name{gap:4px;flex-wrap:wrap;font-size:14px}
  .qpu-model .qpu-model-name .qpu-version{padding-inline:5px}
  .qpu-model .qpu-model-name .qpu-name-part{max-width:100%}
  .qpu-model .qpu-model-id{white-space:normal}
  .qpu-edit-name{width:24px;color:var(--qpu-muted)}
  .qpu-save-group .qpu-action{width:auto}
  .qpu-footer .qpu-actions{gap:8px}
  .qpu-save-group{gap:9px;flex-wrap:wrap}
  .qpu-models-top .qpu-title{gap:7px}
  .qpu-models-top .qpu-fold{gap:7px}
  .qpu-models-top .qpu-subtitle{font-size:12px}
}
@media(max-width:560px){
  .qpu-confirm.qpu-model-dialog{padding:19px}
  .qpu-sample{padding:12px 9px 16px}
  .qpu-sample>span{margin-left:3px}
  .qpu-chat-name{font-size:14px;margin-left:7px}
  .qpu-chat-effort{font-size:12px;margin-left:6px}
  .qpu-chat-chip{padding-right:7px}
  .qpu-chat-ver{font-size:12px;padding-inline:6px}
  .qpu-name-fields{grid-template-columns:minmax(0,1fr) 80px;gap:9px}
  .qpu-edit-footer{flex-wrap:wrap}
  .qpu-edit-footer .qpu-actions{margin-left:auto;gap:7px}
  .qpu-model-dialog .qpu-field input{padding-inline:8px;height:44px;font-size:16px}
  .qpu-model-dialog .qpu-action{padding-inline:12px}
  .qpu-brand-fields{gap:9px}
  .qpu-review-line{gap:8px}
  .qpu-changed{font-size:11px}
}
@container qpu-page (max-width:440px){
  .qpu-model .qpu-model-name{font-size:13.5px;gap:4px}
  .qpu-model .qpu-new-label,.qpu-edit-name.is-new .qpu-icon{display:none}
  .qpu-edit-name.is-new{padding:0 1px}
  .qpu-scroll{--qpu-list-height:440px}
}
@media(max-width:380px){
  .qpu-edit-footer .qpu-actions{width:100%;justify-content:end}
  .qpu-confirm.qpu-model-dialog{padding:16px}
  .qpu-dialog-title h2{font-size:17px}
  .qpu-review-line{flex-wrap:wrap}
  .qpu-chat-meter{font-size:11px;width:36px}
  .qpu-chat-meter svg{top:1.5px}
  .qpu-name-fields{grid-template-columns:minmax(0,1fr) 74px}
  .qpu-models-top .qpu-title{gap:4px}
  .qpu-model .qpu-model-name .qpu-name-part{white-space:normal}
  .qpu-model .qpu-model-name{row-gap:2px}
}
`;

	function installPageStyles() {
		if (typeof document === "undefined") return () => {};
		let tag = document.querySelector('style[data-plugin-css="' + CSS_ID + '"]');
		if (tag === null) {
			tag = document.createElement("style");
			tag.dataset.plugin = NS;
			tag.dataset.pluginCss = CSS_ID;
			document.head.appendChild(tag);
		}
		tag.textContent = PAGE_CSS + dashboardCss;
		return () => {
			tag.remove();
		};
	}

	/** Replace {{name}} placeholders. */
	function fill(template, params) {
		return String(template).replace(/\{\{(\w+)\}\}/g, (_, key) => (params && params[key] !== undefined ? String(params[key]) : ""));
	}

	async function readJson(response) {
		const body = await response.json().catch(() => null);
		if (!response.ok || body === null || body.ok === false) {
			throw new Error((body && (body.message || body.error)) || "HTTP " + response.status);
		}
		return body;
	}

	function getJson(path) {
		return fetch(path, { credentials: "same-origin", headers: { accept: "application/json" }, cache: "no-store" }).then(readJson);
	}

	function postJson(path, body = {}) {
		return fetch(path, {
			method: "POST",
			credentials: "same-origin",
			headers: { accept: "application/json", "content-type": "application/json" },
			body: JSON.stringify(body)
		}).then(readJson);
	}

	function formatCount(value) {
		if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
		return value >= 10000 ? String(Math.round(value / 100) / 10) + "k" : String(Math.round(value));
	}

	function until(iso, t) {
		if (typeof iso !== "string") return undefined;
		const at = Date.parse(iso);
		if (!Number.isFinite(at)) return undefined;
		const minutes = Math.round((at - Date.now()) / 60000);
		if (minutes <= 0) return t("now");
		if (minutes < 60) return fill(t("soon"), { n: minutes });
		const hours = Math.round(minutes / 60);
		if (hours < 24) return fill(t("hours"), { n: hours });
		return fill(t("days"), { n: Math.round(hours / 24) });
	}

	function tone(percent) {
		if (typeof percent !== "number") return "var(--dsw-alias-label-secondary)";
		if (percent >= 90) return "var(--dsw-alias-state-error-primary)";
		if (percent >= 70) return "var(--dsw-alias-state-warn-primary, #d97706)";
		return "var(--dsw-alias-state-success-primary)";
	}

	function usageRatio(usage) {
		if (!usage) return null;
		if (typeof usage.ratio === "number" && Number.isFinite(usage.ratio)) {
			return Math.max(0, Math.min(1, usage.ratio));
		}
		if (typeof usage.used === "number" && typeof usage.total === "number" && usage.total > 0) {
			return Math.max(0, Math.min(1, usage.used / usage.total));
		}
		if (typeof usage.percent === "number" && Number.isFinite(usage.percent)) {
			return Math.max(0, Math.min(1, usage.percent / 100));
		}
		return null;
	}

	function formatPlanLevel(value) {
		if (typeof value !== "string") return "";
		const text = value.trim();
		return text === "" ? "" : text.charAt(0).toUpperCase() + text.slice(1);
	}

	function planTitleOf(usage, fallback) {
		if (!usage || typeof usage.plan !== "string" || usage.plan.trim() === "") return fallback;
		const text = usage.plan.trim();
		const separator = text.lastIndexOf(" · ");
		if (separator < 0) return text;
		return text.slice(0, separator + 3) + formatPlanLevel(text.slice(separator + 3));
	}

	// ── shared status store: one poller for the icon and the page ──
	const listeners = new Set();
	let snapshot = null;
	let failure = null;
	let pollMs = 15000;
	let timer = null;
	let inflight = null;

	function notify() {
		for (const listener of listeners) listener();
	}

	function schedule() {
		if (timer !== null) window.clearTimeout(timer);
		const authorizing = snapshot && snapshot.auth && snapshot.auth.state === "authorizing";
		timer = window.setTimeout(() => { void load(false); }, authorizing ? 2000 : pollMs);
	}

	async function load(force) {
		if (inflight !== null) return inflight;
		inflight = (async () => {
			try {
				const body = await getJson(BASE + "/status" + (force ? "?refresh=1" : ""));
				snapshot = body;
				failure = null;
				if (typeof body.pollMs === "number" && body.pollMs > 0) pollMs = body.pollMs;
			} catch (error) {
				failure = String(error.message || error);
			} finally {
				inflight = null;
				notify();
				schedule();
			}
		})();
		return inflight;
	}

	function subscribe(listener) {
		listeners.add(listener);
		if (listeners.size === 1) void load(false);
		return () => {
			listeners.delete(listener);
			if (listeners.size === 0 && timer !== null) {
				window.clearTimeout(timer);
				timer = null;
			}
		};
	}

	function useStatus() {
		const [, bump] = react.useState(0);
		react.useEffect(() => subscribe(() => bump((value) => value + 1)), []);
		return { snapshot, failure };
	}

	async function act(path, force = true) {
		try {
			const body = await postJson(BASE + path);
			if (body && body.auth) snapshot = { ...(snapshot || {}), ...body, usage: body.usage === undefined ? (snapshot && snapshot.usage) : body.usage };
			failure = null;
		} catch (error) {
			failure = String(error.message || error);
		}
		notify();
		if (force) await load(true);
	}

	// ── sidebar icon: the Qwen mark (Mr. Ibrahem, CC0, via Wikimedia Commons) ──
	const QWEN_MARK = "M174.82 108.75L155.38 75L165.64 57.75C166.46 56.31 166.46 54.53 165.64 53.09L155.38 35.84C154.86 34.91 153.87 34.33 152.78 34.33H114.88L106.14 19.03C105.62 18.1 104.63 17.52 103.54 17.52H83.3C82.21 17.52 81.22 18.1 80.7 19.03L61.26 52.77H41.02C39.93 52.77 38.94 53.35 38.42 54.28L28.16 71.53C27.34 72.97 27.34 74.75 28.16 76.19L45.52 107.5L36.78 122.8C35.96 124.24 35.96 126.02 36.78 127.46L47.04 144.71C47.56 145.64 48.55 146.22 49.64 146.22H87.54L96.28 161.52C96.8 162.45 97.79 163.03 98.88 163.03H119.12C120.21 163.03 121.2 162.45 121.72 161.52L141.16 127.78H158.52C159.61 127.78 160.6 127.2 161.12 126.27L171.38 109.02C172.2 107.58 172.2 105.8 171.38 104.36L174.82 108.75Z";
	const QWEN_INNER = "M119.12 163.03H98.88L87.54 144.71H49.64L61.26 126.39H80.7L38.42 55.29H61.26L83.3 19.03L93.56 37.35L83.3 55.29H161.58L151.32 72.54L170.76 106.28H151.32L141.16 88.34L101.18 163.03H119.12Z";
	const QWEN_TRIANGLE = "M127.86 79.83H76.14L101.18 122.11L127.86 79.83Z";

	let markSeq = 0;

	function QwenMark(props) {
		const pixels = Math.max(12, Math.min(48, Number(props && props.size) || 16));
		const seed = react.useRef(null);
		if (seed.current === null) seed.current = "qpu-qwen-" + (++markSeq);
		const gradient = seed.current;
		return react.createElement("svg", {
			width: pixels,
			height: pixels,
			viewBox: "0 0 200 200",
			fill: "none",
			xmlns: "http://www.w3.org/2000/svg",
			"aria-hidden": "true",
			focusable: "false"
		},
			react.createElement("defs", null,
				react.createElement("radialGradient", {
					id: gradient + "-a", cx: 0, cy: 0, r: 1, gradientUnits: "userSpaceOnUse",
					gradientTransform: "translate(100 100) rotate(90) scale(100)"
				},
					react.createElement("stop", { stopColor: "#665CEE" }),
					react.createElement("stop", { offset: 1, stopColor: "#332E91" })),
				react.createElement("radialGradient", {
					id: gradient + "-b", cx: 0, cy: 0, r: 1, gradientUnits: "userSpaceOnUse",
					gradientTransform: "translate(100 100) rotate(90) scale(100)"
				},
					react.createElement("stop", { stopColor: "#665CEE" }),
					react.createElement("stop", { offset: 1, stopColor: "#332E91" }))),
			react.createElement("path", { d: QWEN_MARK, fill: "url(#" + gradient + "-a)" }),
			react.createElement("path", { d: QWEN_INNER, fill: "#FFFFFF" }),
			react.createElement("path", { d: QWEN_TRIANGLE, fill: "url(#" + gradient + "-b)" }));
	}

	function PanelIcon(props) {
		const { size = 16, active = false } = props || {};
		return react.createElement("span", {
			className: "qpu-icon" + (active === true ? " is-active" : ""),
			style: { opacity: active === true ? 1 : 0.9, display: "inline-flex" }
		}, react.createElement(QwenMark, { size }));
	}

	// ── composer ring: remaining credit at a glance ──
	/** Whether a provider id belongs to the Qwen family this account serves. */
	function isQwenProvider(provider) {
		return typeof provider === "string" && /qwen/i.test(provider);
	}

	/**
	 * Track the session's provider through the model directory service.
	 * An unavailable service must not hide the ring, so it renders in that case.
	 */
	function useProviderGate(sessionId) {
		// `pending` must not render: on boot both this ring and Grok's would
		// otherwise flash until the session's provider arrives.
		const [gate, setGate] = react.useState({ status: "pending", provider: null });
		react.useEffect(() => {
			let active = true;
			let unsubscribe = null;
			let store = null;
			try {
				const ctx = ctxRef;
				const models = ctx && typeof ctx.get === "function" ? ctx.get("modelDirectories") : undefined;
				const directory = models && typeof models.directoryFor === "function" && sessionId !== undefined
					? models.directoryFor(sessionId)
					: null;
				store = directory && directory.store ? directory.store : null;
			} catch {
				store = null;
			}
			if (store && typeof store.getSnapshot === "function") {
				const read = () => {
					if (!active) return;
					let provider = null;
					try {
						const state = store.getSnapshot();
						if (state && state.current && typeof state.current.provider === "string") {
							provider = state.current.provider;
						}
					} catch {
						provider = null;
					}
					setGate({ status: "known", provider });
				};
				try {
					read();
					if (typeof store.subscribe === "function") {
						const result = store.subscribe(read);
						unsubscribe = typeof result === "function" ? result : null;
					}
				} catch {
					setGate({ status: "unavailable", provider: null });
				}
			}
			return () => {
				active = false;
				if (unsubscribe === null) return;
				try {
					unsubscribe();
				} catch {
					/* the per-session directory is already disposed */
				}
			};
		}, [sessionId]);
		return gate;
	}

	/** The ring belongs to Qwen sessions only; an unresolved gate renders nothing. */
	function providerAllowed(gate) {
		if (!gate) return false;
		if (gate.status === "pending") return false;
		// A missing directory service must not hide a working plugin; with the
		// service present only a resolved Qwen provider may draw the ring. The
		// directory keeps `current` null until the shared catalog is ready, so
		// treating that window as visible would flash the ring in every session.
		if (gate.status === "unavailable") return true;
		return isQwenProvider(gate.provider);
	}

	/** Rotating loader for the first credit read; the ring replaces it once data lands. */
	function Spinner(props) {
		const size = Math.max(8, Math.min(48, Number(props && props.size) || 12));
		return react.createElement("span", {
			className: "qpu-spinner",
			style: { width: size + "px", height: size + "px" },
			"aria-hidden": "true"
		});
	}

	/** mBack-style stadium: outline arc = remaining share, label centered. */
	function RingGlyph(props) {
		const remaining = props.remaining;
		const fraction = remaining === null ? 0 : remaining / 100;
		const tone = remaining === null ? " is-idle"
			: remaining < 5 ? " is-critical"
			: remaining < 20 ? " is-warning"
			: "";
		const outline = "M21 0.875H31A10.125 10.125 0 0 1 31 21.125H11A10.125 10.125 0 0 1 11 0.875H21";
		return react.createElement("span", { className: "qpu-ring-wrap" },
			react.createElement("svg", {
				className: "qpu-ring" + tone,
				viewBox: "0 0 42 22",
				"aria-hidden": "true",
				focusable: "false"
			},
				react.createElement("path", { d: outline, className: "qpu-ring-track" }),
				react.createElement("path", {
					d: outline,
					className: "qpu-ring-arc",
					pathLength: 100,
					strokeDasharray: (fraction * 100).toFixed(2) + " 100"
				})),
			react.createElement("span", { className: "qpu-ring-label" },
				remaining === null ? "—" : String(Math.round(remaining))));
	}

	/** Mouse/touch fire on pointerdown; keyboard activation arrives as a click. */
	function actionHandlers(run) {
		return {
			onPointerDown: (event) => {
				event.preventDefault();
				event.stopPropagation();
				run();
			},
			onClick: (event) => {
				if (event.detail === 0) run();
			}
		};
	}

	function ComposerPopover(props) {
		const t = props.t;
		const usage = props.usage;
		const percent = usage && typeof usage.percent === "number" ? usage.percent : null;
		const left = usage ? formatCount(usage.remaining) : undefined;
		const total = usage ? formatCount(usage.total) : undefined;
		const reset = usage ? until(usage.resetAt, t) : undefined;
		const updated = usage && typeof usage.fetchedAt === "number"
			? new Date(usage.fetchedAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
			: undefined;
		return react.createElement("div", {
			ref: props.innerRef,
			className: "qpu-pop",
			style: { top: props.top, left: props.left, visibility: props.ready ? "visible" : "hidden" },
			role: "dialog",
			"aria-label": t("page.title"),
			onPointerDown: (event) => event.stopPropagation()
		},
			react.createElement("div", { className: "qpu-pop-head" },
				react.createElement("span", { className: "qpu-pop-title" }, planTitleOf(usage, t("page.title"))),
				react.createElement("button", {
					type: "button", className: "qpu-pop-close", "aria-label": t("page.cancel"), onClick: props.onClose
				}, "\u00d7")),
			percent === null
				? react.createElement("div", { className: "qpu-pop-meta" }, t("ring.unavailable"))
				: react.createElement("div", null,
					react.createElement("div", { className: "qpu-pop-value", style: { color: tone(percent) } }, (100 - percent).toFixed(1) + "%"),
					react.createElement("div", { className: "qpu-pop-meta" },
						[
							left !== undefined ? fill(t("usage.remaining"), { left }) : undefined,
							total !== undefined ? fill(t("usage.total"), { total }) : undefined,
							reset ? fill(usage.autoRenew === false ? t("usage.expireAt") : t("usage.resetAt"), { time: reset }) : undefined,
							updated ? fill(t("pop.updated"), { time: updated }) : undefined
						].filter(Boolean).join(" · "))),
			percent === null ? null : react.createElement("div", { className: "qpu-pop-bar" },
				react.createElement("div", {
					className: "qpu-pop-bar-fill",
					style: { width: Math.max(0, Math.min(100, percent)) + "%", background: tone(percent) }
				})),
			usage && Array.isArray(usage.addons) && usage.addons.length > 0
				? react.createElement("ul", { className: "qpu-pop-list" }, usage.addons.map((pack, index) => {
					const packLeft = formatCount(pack.remaining);
					const expiry = until(pack.expireAt, t);
					return react.createElement("li", { key: String(index) },
						fill(t("boosters.plain"), {
							left: packLeft === undefined ? "?" : packLeft,
							total: formatCount(pack.total) === undefined ? "?" : formatCount(pack.total),
							expiry: expiry ? " · " + fill(t("boosters.expiry"), { time: expiry }) : ""
						}));
				}))
				: null,
			react.createElement("div", { className: "qpu-pop-actions" },
				react.createElement("button", {
					type: "button",
					className: "qpu-ghost",
					disabled: props.busy === true,
					...actionHandlers(props.onRefresh)
				}, props.busy === true ? t("page.refreshing") : t("page.refresh")),
				react.createElement("button", {
					type: "button",
					className: "qpu-button",
					...actionHandlers(props.onOpen)
				}, t("pop.open"))));
	}

	function ComposerRing(props) {
		const t = props.t || ((key) => key);
		const onOpenPanel = typeof props.onOpen === "function" ? props.onOpen : undefined;
		const gate = useProviderGate(props.sessionId);
		const { snapshot: snap, failure: readFailure } = useStatus();
		const [open, setOpen] = react.useState(false);
		const [busy, setBusy] = react.useState(false);
		const [placement, setPlacement] = react.useState({ top: 0, left: 0, ready: false });
		const buttonRef = react.useRef(null);
		const popRef = react.useRef(null);
		const auth = snap && snap.auth ? snap.auth : { state: "unknown" };
		const usage = snap && snap.usage ? snap.usage : null;
		const ready = readFailure === null && auth.state === "ready";
		// A failed request leaves the previous snapshot intact. A failed
		// upstream read carries only a same-grant fallback for the ring.
		const used = auth.state === "ready" ? usage?.percent ?? usage?.cachedPercent ?? null : null;
		const remaining = used === null ? null : Math.max(0, Math.min(100, 100 - used));
		const plan = planTitleOf(usage, t("page.title"));
		const reset = ready && usage ? until(usage.resetAt, t) : undefined;
		// The first status response has not landed yet: spin instead of drawing
		// the empty ring, which would read as "no credit" for a moment.
		const loading = snap === null && readFailure === null;
		let tip;
		if (loading) tip = t("ring.aria");
		else if (readFailure !== null || usage?.error) tip = t("ring.unavailable");
		else if (!ready) tip = t("ring.login");
		else if (remaining === null) tip = t("ring.unavailable");
		else if (reset === undefined) tip = fill(t("ring.tooltipNoReset"), { plan, percent: Math.round(remaining) });
		else tip = fill(usage.autoRenew === false ? t("ring.tooltipExpire") : t("ring.tooltip"), {
			plan, percent: Math.round(remaining), reset
		});

		const place = () => {
			const trigger = buttonRef.current;
			const popover = popRef.current;
			if (!trigger || !popover) return;
			const rect = trigger.getBoundingClientRect();
			const viewport = window.visualViewport;
			const x = viewport?.offsetLeft ?? 0;
			const y = viewport?.offsetTop ?? 0;
			const right = x + (viewport?.width ?? window.innerWidth);
			const bottom = y + (viewport?.height ?? window.innerHeight);
			popover.style.maxWidth = Math.max(0, right - x - 16) + "px";
			popover.style.maxHeight = Math.max(0, Math.min((bottom - y) * 0.65, 420)) + "px";
			const width = popover.offsetWidth || 300;
			const height = popover.offsetHeight || 300;
			// Hug the trigger: below it when there is room, otherwise above it.
			let top = rect.bottom + 8;
			if (top + height > bottom - 8) top = Math.max(y + 8, rect.top - height - 8);
			const left = Math.max(x + 8, Math.min(rect.right - width, right - width - 8));
			setPlacement({ top: Math.round(top), left: Math.round(left), ready: true });
		};

		react.useLayoutEffect(() => {
			if (!open) return;
			place();
		}, [open, usage]);

		react.useEffect(() => {
			if (!open) return undefined;
			const onDown = (event) => {
				const target = event.target;
				if (target instanceof Node && target.closest && target.closest(".qpu-pop")) return;
				setOpen(false);
			};
			const onKey = (event) => {
				if (event.key === "Escape") setOpen(false);
			};
			document.addEventListener("pointerdown", onDown, true);
			document.addEventListener("keydown", onKey, true);
			window.addEventListener("resize", place);
			window.visualViewport?.addEventListener("resize", place);
			window.visualViewport?.addEventListener("scroll", place);
			return () => {
				document.removeEventListener("pointerdown", onDown, true);
				document.removeEventListener("keydown", onKey, true);
				window.removeEventListener("resize", place);
				window.visualViewport?.removeEventListener("resize", place);
				window.visualViewport?.removeEventListener("scroll", place);
			};
		}, [open]);

		// Hooks must run unconditionally: the provider gate decides visibility
		// only after every hook above has been registered.
		if (!providerAllowed(gate)) return null;

		const popover = open
			? (reactDom && typeof reactDom.createPortal === "function" && typeof document !== "undefined"
				? reactDom.createPortal(react.createElement(ComposerPopover, {
					t,
					usage,
					top: placement.top,
					left: placement.left,
					innerRef: popRef,
					ready: placement.ready,
					busy,
					onClose: () => setOpen(false),
					onRefresh: () => {
						setBusy(true);
						void load(true).finally(() => setBusy(false));
					},
					onOpen: () => { setOpen(false); if (onOpenPanel) onOpenPanel(); }
				}), document.body)
				: react.createElement(ComposerPopover, {
					t,
					usage,
					top: placement.top,
					left: placement.left,
					innerRef: popRef,
					ready: placement.ready,
					busy,
					onClose: () => setOpen(false),
					onRefresh: () => {
						setBusy(true);
						void load(true).finally(() => setBusy(false));
					},
					onOpen: () => { setOpen(false); if (onOpenPanel) onOpenPanel(); }
				}))
			: null;

		return react.createElement("div", { className: "qpu-ring-root" },
			react.createElement("button", {
				type: "button",
				ref: buttonRef,
				className: "qpu-ring-button",
				title: tip,
				"aria-label": t("ring.aria"),
				"aria-haspopup": "dialog",
				"aria-expanded": open ? "true" : "false",
				onClick: () => {
					if (!open) setPlacement((current) => ({ ...current, ready: false }));
					setOpen(!open);
				}
			}, loading
				? react.createElement("span", { className: "qpu-ring-wrap" },
					react.createElement(Spinner, { size: 12 }))
				: react.createElement(RingGlyph, { remaining })),
			popover);
	}

	// ── usage page ──
	function AboutSection({ t }) {
		return E("section", { className: "qpu-about" },
			E(Icon, { name: "shield" }),
			E("div", null,
				E("h2", null, t("section.about")),
				E("p", null, t("about.text"))));
	}

	function BoostersCard({ addons, t }) {
		if (!Array.isArray(addons) || addons.length === 0) return null;
		return E("section", { className: "qpu-card qpu-boosters" },
			E("h2", { className: "qpu-title" },
				E(Icon, { name: "stack" }),
				E("span", { className: "qpu-section-name" }, t("section.boosters"))),
			E("ul", { className: "qpu-booster-list" },
				...addons.map((pack, index) => {
					const left = formatCount(pack.remaining);
					const total = formatCount(pack.total);
					const expiry = until(pack.expireAt, t);
					const name = typeof pack.name === "string" && pack.name !== "" ? pack.name : t("section.boosters");
					return E("li", { key: String(index), className: "qpu-booster-row" },
						E("div", { className: "qpu-booster-copy" },
							E("span", { className: "qpu-booster-name" }, name),
							expiry === undefined
								? null
								: E("span", { className: "qpu-booster-expiry" }, fill(t("boosters.expiry"), { time: expiry }))),
						E("span", { className: "qpu-booster-value" },
							E("b", null, left === undefined ? "—" : left),
							" / " + (total === undefined ? "—" : total),
							E("small", null, "Credits")));
				})));
	}

	function UsagePage(props) {
		const [settings, setSettings] = react.useState(false);
		const [refreshId, setRefreshId] = react.useState(0);
		const t = props.t || ((key) => key);
		const { snapshot: snap, failure: readFailure } = useStatus();
		const [busy, setBusy] = react.useState(false);
		const [copied, setCopied] = react.useState(false);

		const auth = snap && snap.auth ? snap.auth : { state: "unknown" };
		const usage = snap && snap.usage ? snap.usage : null;
		const loading = snap === null && readFailure === null;
		const state = readFailure !== null ? "error" : loading ? "loading" : auth.state;
		const account = auth.user && (auth.user.email || auth.user.aliyunId);
		const connected = state === "ready";

		const withBusy = (action) => async () => {
			setBusy(true);
			try {
				await action();
			} finally {
				setBusy(false);
			}
		};
		const connect = withBusy(() => act("/connect"));
		const cancel = withBusy(() => act("/cancel", false));
		const signOut = withBusy(() => act("/sign-out"));
		async function toggleForecast(enabled) {
			const result = await postJson(BASE + "/forecast", { enabled });
			if (inflight) await inflight;
			if (snapshot) snapshot = { ...snapshot, forecast: result.forecast };
			notify();
			if (enabled) {
				await load(true);
				setRefreshId(id => id + 1);
			}
		}
		const refresh = withBusy(async () => {
			await load(true);
			setRefreshId(id => id + 1);
		});
		const copy = async () => {
			const text = auth.verificationUrl || "";
			let copiedNow = false;
			try {
				if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
					await navigator.clipboard.writeText(text);
					copiedNow = true;
				}
			} catch {
				/* fall through: plain HTTP is not a secure context */
			}
			if (!copiedNow) {
				try {
					const area = document.createElement("textarea");
					area.value = text;
					area.setAttribute("readonly", "");
					area.style.position = "fixed";
					area.style.opacity = "0";
					document.body.appendChild(area);
					area.select();
					copiedNow = document.execCommand("copy");
					document.body.removeChild(area);
				} catch {
					copiedNow = false;
				}
			}
			if (copiedNow) {
				setCopied(true);
				window.setTimeout(() => setCopied(false), 1500);
			}
		};

		const statusLabel = loading
			? t("page.loadingShort")
			: state === "error"
				? t("page.statusFailed")
				: state === "authorizing"
					? t("page.authorizing")
					: connected
						? t("page.connected")
						: t("page.signedOut");
		const connection = connected
			? { label: t("page.signOut"), action: signOut }
			: state === "authorizing"
				? { label: t("page.cancel"), action: cancel }
				: state === "unauthorized" || (state === "unknown" && !loading && readFailure === null)
					? { label: t("page.connect"), action: connect }
					: null;

		const header = E("header", { className: "qpu-mast" },
			E("div", { className: "qpu-wrap qpu-mast-inner" },
				E("div", { className: "qpu-brand" },
					E(QwenMark, { size: 34 }),
					E("span", null, E("b", null, t("brand.name")), " " + t("brand.product"))),
				E("nav", { className: "qpu-tabs", "aria-label": t("page.title") },
					E("button", {
						type: "button", className: "qpu-tab", "aria-pressed": settings === false,
						onClick: () => setSettings(false)
					}, E(Icon, { name: "pie" }), E("span", null, t("tab.usage"))),
					E("button", {
						type: "button", className: "qpu-tab", "aria-pressed": settings === true,
						onClick: () => setSettings(true)
					}, E(Icon, { name: "sliders" }), E("span", null, t("tab.settings")))),
				E("div", { className: "qpu-tools" },
					E("span", {
						className: "qpu-status" + (connected ? "" : " is-off"),
						title: account || statusLabel,
						role: "status"
					}, statusLabel),
					E("span", { className: "qpu-vr", "aria-hidden": "true" }),
					E("button", {
						type: "button", className: "qpu-control",
						title: t("page.refresh"), "aria-label": t("page.refresh"),
						disabled: busy, onClick: refresh
					},
						E(Icon, { name: "reload", className: "qpu-icon-small" }),
						E("span", null, busy ? t("page.refreshing") : t("page.refresh"))),
					connection === null
						? null
						: E("button", {
							type: "button", className: "qpu-control",
							title: connection.label, "aria-label": connection.label,
							disabled: busy, onClick: connection.action
						},
							E(Icon, { name: "exit", className: "qpu-icon-small" }),
							E("span", null, connection.label)))));

		let body;
		if (settings) {
			const scopeKey = [account || "", usage && (usage.specCode || usage.plan) || ""].join("|");
			const remainingPercent = usage && typeof usage.percent === "number"
				? Math.max(0, Math.min(100, 100 - usage.percent))
				: null;
			body = ctxRef?.remote?.settings
				? E(ProviderSettings, { scopeKey, remainingPercent })
				: E("p", { className: "qpu-notice" }, t("settings.unavailable"));
		} else {
			const children = [];
			if (state === "loading") {
				children.push(E("section", { key: "loading", className: "qpu-card qpu-state-card" },
					E("h2", { className: "qpu-state-title" },
						E(Icon, { name: "shield" }),
						t("page.loadingTitle")),
					E("p", { className: "qpu-state-copy qpu-loading-row" },
						E("span", { className: "qpu-spinner", style: { width: "14px", height: "14px" }, "aria-hidden": "true" }),
						t("page.loading"))));
			} else if (state === "error") {
				children.push(E("section", { key: "error", className: "qpu-card qpu-state-card" },
					E("h2", { className: "qpu-state-title" },
						E(Icon, { name: "shield" }),
						t("page.errorTitle")),
					E("p", { className: "qpu-state-copy" }, fill(t("page.error"), { message: readFailure || "" })),
					E("div", { className: "qpu-state-actions" },
						E("button", {
							type: "button", className: "qpu-action qpu-primary", disabled: busy, onClick: refresh
						}, t("page.retry")))));
			} else if (state === "unauthorized" || state === "unknown") {
				const message = auth.error === "authorization denied"
					? t("page.denied")
					: auth.error === "authorization expired"
						? t("page.expired")
						: t("page.notConnected");
				children.push(E("section", { key: "connect", className: "qpu-card qpu-state-card" },
					E("h2", { className: "qpu-state-title" },
						E(Icon, { name: "exit" }),
						t("page.connectTitle")),
					E("p", { className: "qpu-state-copy" }, message),
					E("div", { className: "qpu-state-actions" },
						E("button", {
							type: "button", className: "qpu-action qpu-primary", disabled: busy, onClick: connect
						}, busy ? t("page.connecting") : t("page.connect")))));
			} else if (state === "authorizing") {
				children.push(E("section", { key: "authorizing", className: "qpu-card qpu-state-card" },
					E("h2", { className: "qpu-state-title" },
						E(Icon, { name: "shield" }),
						t("page.authorizingTitle")),
					E("p", { className: "qpu-state-copy" }, t("page.waiting")),
					E("a", {
						className: "qpu-url", href: auth.verificationUrl, target: "_blank", rel: "noreferrer"
					}, auth.verificationUrl),
					E("div", { className: "qpu-state-actions" },
						E("button", {
							type: "button", className: "qpu-action", disabled: busy, onClick: copy
						}, copied ? t("page.copied") : t("page.copy")),
						E("button", {
							type: "button", className: "qpu-action", disabled: busy, onClick: cancel
						}, t("page.cancel")))));
			} else if (usage && usage.error) {
				children.push(E("section", { key: "usage-error", className: "qpu-card qpu-state-card" },
					E("h2", { className: "qpu-state-title" },
						E(Icon, { name: "shield" }),
						t("page.errorTitle")),
					E("p", { className: "qpu-state-copy" },
						fill(t("page.error"), { message: usage.message || usage.error })),
					E("div", { className: "qpu-state-actions" },
						E("button", {
							type: "button", className: "qpu-action qpu-primary", disabled: busy, onClick: refresh
						}, t("page.retry")))));
				if (connected) children.push(E(Dashboard, { key: "history-" + (account || ""), t, refreshId, usage }));
			} else if (usage && usage.subscribed === false) {
				children.push(E("section", { key: "no-subscription", className: "qpu-card qpu-state-card" },
					E("h2", { className: "qpu-state-title" },
						E(Icon, { name: "shield" }),
						t("page.noSubscriptionTitle")),
					E("p", { className: "qpu-state-copy" }, t("page.noSubscription"))));
			} else if (usage) {
				const date = beijingTime(usage.fetchedAt ?? Date.now()).slice(0, 10);
				const start = quotaStart(usage, usage.fetchedAt);
				children.push(E(Dashboard, { key: [account, usage.cycle, start, date].join("|"), t, refreshId, usage, forecast: snap.forecast, onToggle: toggleForecast }));
				if (Array.isArray(usage.addons) && usage.addons.length > 0) {
					children.push(E(BoostersCard, { key: "boosters", addons: usage.addons, t }));
				}
			} else {
				children.push(E("section", { key: "no-data", className: "qpu-card qpu-state-card" },
					E("p", { className: "qpu-notice" }, t("usage.noWindow"))));
			}
			if (connected && usage?.subscribed) children.push(E(AboutSection, { key: "about", t }));
			body = children;
		}

		const mainChildren = Array.isArray(body) ? body : [body];
		return E("div", { className: settings ? "qpu-page" : "qpu-page qpu-usage-page" },
			header,
			E("main", { className: "qpu-wrap qpu-main" }, ...mainChildren));
	}

	function apply(ctx) {
		ctxRef = ctx;
		attachProviderUi(ctx, react);
		ctx.effect(() => installPageStyles(), "dsh-qwenplan-usage: page styles");
		ctx.effect(() => ctx.locale.register(NS, { zh, en }), "dsh-qwenplan-usage: dictionaries");
		const bind = typeof ctx.locale.bind === "function" ? ctx.locale.bind(NS) : (key) => zh[key] || key;
		const translate = (props) => (props && typeof props.t === "function" ? props.t : bind);

		if (typeof ctx.slots.inject === "function") {
			ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({
				name: "sidebar.panellist",
				id: PANEL_ID,
				order: 30,
				label: () => bind("nav")
			}, PanelIcon));
			ctx.slots.inject("conversation.input.right", () => ctx.slots.register({
				name: "conversation.input.right",
				id: PANEL_ID,
				order: 30,
				locale: NS
			}, (props) => react.createElement(ComposerRing, {
				...props,
				t: translate(props),
				onOpen: () => {
					let switched = false;
					try {
						const layout = ctx.layout ?? (typeof ctx.get === "function" ? ctx.get("layout") : undefined);
						if (layout && typeof layout.selectPanel === "function") {
							layout.selectPanel(PANEL_ID);
							switched = true;
						}
					} catch {
						switched = false;
					}
					if (!switched) {
						try { window.open(CONSOLE_URL, "_blank", "noopener"); } catch { /* popup blocked */ }
					}
				}
			})));
			ctx.slots.inject("main", () => ctx.slots.register({
				name: "main",
				key: PANEL_ID,
				locale: NS
			}, (props) => react.createElement(UsagePage, { ...props, t: translate(props) })));
			ctx.slots.inject("settings.models.provider-card", () => ctx.slots.register({
				name: "settings.models.provider-card",
				key: PANEL_ID,
				locale: "dsh-qwenplan-provider"
			}, ProviderKeyCard));
		} else {
			ctx.effect(() => ctx.slots.register({
				name: "sidebar.panellist",
				id: PANEL_ID,
				order: 30,
				label: () => bind("nav")
			}, PanelIcon), "dsh-qwenplan-usage: panel icon");
			ctx.effect(() => ctx.slots.register({
				name: "main",
				key: PANEL_ID,
				locale: NS
			}, (props) => react.createElement(UsagePage, { ...props, t: translate(props) })), "dsh-qwenplan-usage: usage page");
		}
	}

	return {
		inject: ["slots", "locale", "layout", "remote", "remote.settings", "remote.credentials"],
		apply,
	};
}
