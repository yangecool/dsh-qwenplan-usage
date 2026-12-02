// dsh-qwenplan-usage — browser half.
//
// Hand-authored client bundle in the DSH module-loader factory format
// (`window.__ModuleLoader__.load({ id, factory })`). Two contributions:
//   - a sidebar panel icon (`sidebar.panellist`), beside the Grok usage entry;
//   - the dedicated usage page it opens (`main`, keyed by the same id).
// Everything it reads comes from the host's same-origin `/qwenplan-usage/*`
// routes, so the account token never enters the browser.
window.__ModuleLoader__.load({
	id: "dsh-qwenplan-usage",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

		let react = require("react");
		let reactDom = require("react-dom");

		const NS = "dsh-qwenplan-usage";
		const PANEL_ID = "qwenplan-usage";
		const CONSOLE_URL = "https://platform.qianwenai.com/home";
		let ctxRef = null;
		const BASE = "/qwenplan-usage";

		const zh = {
			"nav": "千问 Token Plan",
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
			"section.plan": "套餐",
			"section.usage": "用量",
			"section.boosters": "加油包",
			"section.about": "关于",
			"plan.daysLeft": "剩余 {{days}} 天",
			"plan.period": "{{start}} 至 {{end}}",
			"plan.autoRenew": "自动续费",
			"plan.manualRenew": "手动续费",
			"plan.status": "状态",
			"usage.monthly": "本月用量",
			"usage.weekly": "本周用量",
			"usage.remaining": "剩余 {{left}}",
			"usage.total": "共 {{total}}",
			"usage.resetAt": "{{time}}重置",
			"usage.expireAt": "{{time}}到期",
			"usage.noWindow": "上游没有返回用量窗口，请稍后刷新。",
			"boosters.empty": "没有有效的加油包。",
			"boosters.one": "{{name}}：剩余 {{left}} / {{total}}，{{time}}到期",
			"boosters.plain": "剩余 {{left}} / {{total}}{{expiry}}",
			"about.text": "额度来自千问 Token Plan 网关，账号授权由官方 CLI 的 device flow 完成；插件不读取浏览器 Cookie，也不安装任何 CLI。",
			"soon": "{{n}} 分钟后",
			"hours": "{{n}} 小时后",
			"days": "{{n}} 天后",
			"now": "即将重置",
			"unknown": "未知",
			"icon.title": "千问 Token Plan 用量",
			"ring.aria": "查看千问 Token Plan 剩余额度",
			"ring.tooltip": "{{plan}} 剩余 {{percent}}% · {{reset}}后重置",
			"ring.tooltipExpire": "{{plan}} 剩余 {{percent}}% · {{reset}}到期",
			"ring.tooltipNoReset": "{{plan}} 剩余 {{percent}}%",
			"ring.unavailable": "暂时无法读取千问额度",
			"ring.login": "千问 Token Plan 未连接，点击查看",
			"pop.open": "查看完整用量",
			"pop.updated": "更新于 {{time}}"
		};
		const en = {
			"nav": "Qwen Token Plan",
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
			"section.plan": "Plan",
			"section.usage": "Usage",
			"section.boosters": "Boosters",
			"section.about": "About",
			"plan.daysLeft": "{{days}} days left",
			"plan.period": "{{start}} – {{end}}",
			"plan.autoRenew": "Auto-renew",
			"plan.manualRenew": "Manual renewal",
			"plan.status": "Status",
			"usage.monthly": "This month",
			"usage.weekly": "This week",
			"usage.remaining": "{{left}} left",
			"usage.total": "of {{total}}",
			"usage.resetAt": "resets {{time}}",
			"usage.expireAt": "expires {{time}}",
			"usage.noWindow": "The upstream returned no usage window; refresh later.",
			"boosters.empty": "No valid booster packs.",
			"boosters.one": "{{name}}: {{left}} / {{total}} left, expires {{time}}",
			"boosters.plain": "{{left}} / {{total}} left{{expiry}}",
			"about.text": "Quota comes from the Qwen Token Plan gateway. The account is authorized with the official CLI's device flow; this plugin never reads browser cookies and installs no CLI.",
			"soon": "in {{n}}m",
			"hours": "in {{n}}h",
			"days": "in {{n}}d",
			"now": "resetting now",
			"unknown": "unknown",
			"icon.title": "Qwen Token Plan usage",
			"ring.aria": "Show remaining Qwen Token Plan credit",
			"ring.tooltip": "{{plan}}: {{percent}}% left · resets in {{reset}}",
			"ring.tooltipExpire": "{{plan}}: {{percent}}% left · expires in {{reset}}",
			"ring.tooltipNoReset": "{{plan}}: {{percent}}% left",
			"ring.unavailable": "Qwen credit is temporarily unavailable",
			"ring.login": "Qwen Token Plan is not connected. Click to open.",
			"pop.open": "Open full usage",
			"pop.updated": "Updated {{time}}"
		};

		const CSS_ID = "dsh-qwenplan-usage/page.css";
		if (typeof document !== "undefined" && document.querySelector('style[data-plugin-css="' + CSS_ID + '"]') === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = NS;
			tag.dataset.pluginCss = CSS_ID;
			tag.textContent = [
				".qpu-page{display:block;height:100%;min-height:0;overflow-x:hidden;overflow-y:auto;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:14px;line-height:1.6}",
				".qpu-page-column{display:flex;flex-direction:column;gap:16px;width:100%;max-width:880px;margin:0 auto;padding:32px clamp(20px,4vw,48px) 64px;box-sizing:border-box}",
				".qpu-page-header{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap}",
				".qpu-page-title{margin:0;font-size:22px;line-height:1.3;font-weight:600}",
				".qpu-page-subtitle{margin:4px 0 0;font-size:13px;color:var(--dsw-alias-label-secondary)}",
				".qpu-page-side{display:flex;align-items:center;gap:8px;flex-wrap:wrap}",
				".qpu-account{display:inline-flex;align-items:center;gap:8px;font-size:13px;color:var(--dsw-alias-label-secondary)}",
				".qpu-avatar{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;background:var(--dsw-alias-fill-l1);border:1px solid var(--dsw-alias-border-l2);font-size:12px;font-weight:600;color:var(--dsw-alias-label-primary)}",
				".qpu-meta{font-size:12px;color:var(--dsw-alias-label-secondary)}",
				".qpu-card{box-sizing:border-box;border:1px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-fill-l1);padding:18px 20px;display:flex;flex-direction:column;gap:12px;min-width:0}",
				".qpu-card-title{margin:0;font-size:14px;font-weight:600}",
				".qpu-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px 24px}",
				".qpu-field{display:flex;flex-direction:column;gap:2px;min-width:0}",
				".qpu-field-label{font-size:12px;color:var(--dsw-alias-label-secondary)}",
				".qpu-field-value{font-size:15px;font-weight:500;overflow-wrap:anywhere}",
				".qpu-bar{position:relative;box-sizing:border-box;height:10px;border-radius:6px;background:var(--dsw-alias-border-l2);overflow:hidden}",
				".qpu-bar-fill{height:100%;border-radius:6px;transition:width .4s ease}",
				".qpu-bar-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap}",
				".qpu-percent{font-size:28px;font-weight:600;line-height:1.1}",
				".qpu-bar-meta{font-size:12px;color:var(--dsw-alias-label-secondary)}",
				".qpu-list{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px}",
				".qpu-list-item{display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:13px;padding:8px 0;border-top:1px solid var(--dsw-alias-border-l2)}",
				".qpu-list-item:first-child{border-top:none;padding-top:0}",
				".qpu-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap}",
				".qpu-button{min-height:32px;padding:4px 14px;border:none;border-radius:8px;background:var(--dsw-alias-button-primary-fill);color:var(--dsw-alias-label-primary-foreground);font:inherit;font-size:13px;cursor:pointer}",
				".qpu-button:disabled{opacity:.45;cursor:default}",
				".qpu-ghost{min-height:32px;padding:4px 14px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;cursor:pointer}",
				".qpu-ghost:disabled{opacity:.45;cursor:default}",
				".qpu-notice{font-size:13px;color:var(--dsw-alias-label-secondary)}",
				".qpu-notice-error{font-size:13px;color:var(--dsw-alias-state-error-primary)}",
				".qpu-url{display:block;font-size:12px;line-height:1.5;word-break:break-all;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l2);border-radius:8px;padding:10px 12px;text-decoration:none}",
				".qpu-ring-root{display:inline-flex;align-items:center;gap:6px}",
				".qpu-ring-button{display:inline-flex;align-items:center;justify-content:center;padding:2px;border:none;background:none;border-radius:50%;cursor:pointer;color:var(--dsw-alias-label-secondary)}",
				".qpu-ring-button:hover{background:var(--dsw-alias-interactive-bg-hover)}",
				".qpu-ring{display:block;width:34px;height:18px}",
				".qpu-ring-track{fill:none;stroke:var(--dsw-alias-border-l2);stroke-width:2}",
				".qpu-ring-arc{fill:none;stroke:#665CEE;stroke-width:2;stroke-linecap:round;transition:stroke-dasharray .4s ease}",
				".qpu-ring.is-warning .qpu-ring-arc{stroke:var(--dsw-alias-state-warning-primary)}",
				".qpu-ring.is-critical .qpu-ring-arc{stroke:var(--dsw-alias-state-error-primary)}",
				".qpu-ring.is-idle .qpu-ring-arc{stroke:var(--dsw-alias-label-secondary)}",
				".qpu-ring-wrap{position:relative;display:inline-flex;align-items:center;justify-content:center;width:34px;height:18px}",
				".qpu-ring-label{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:8px;line-height:1;font-weight:600;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-primary);pointer-events:none}",
				".qpu-pop{position:fixed;z-index:2147483000;box-sizing:border-box;display:flex;flex-direction:column;gap:10px;width:320px;max-height:min(70vh,460px);overflow:auto;padding:14px 16px;border:1px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);box-shadow:0 12px 32px rgba(0,0,0,.18)}",
				".qpu-pop-head{display:flex;align-items:center;justify-content:space-between;gap:8px}",
				".qpu-pop-title{font-size:14px;font-weight:600}",
				".qpu-pop-close{border:none;background:none;padding:0 2px;font:inherit;font-size:16px;line-height:1;color:var(--dsw-alias-label-secondary);cursor:pointer}",
				".qpu-pop-plan{font-size:12px;color:var(--dsw-alias-label-secondary)}",
				".qpu-pop-value{font-size:26px;font-weight:600;line-height:1.15}",
				".qpu-pop-meta{font-size:12px;color:var(--dsw-alias-label-secondary)}",
				".qpu-pop-bar{height:6px;border-radius:4px;background:var(--dsw-alias-border-l2);overflow:hidden}",
				".qpu-pop-bar-fill{height:100%;border-radius:4px}",
				".qpu-pop-list{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--dsw-alias-label-secondary)}",
				".qpu-pop-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}",
				".qpu-icon{display:block;color:var(--dsw-alias-label-secondary)}",
				".qpu-icon.is-active{color:var(--dsw-alias-brand-primary)}"
			].join("");
			document.head.appendChild(tag);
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

		function postJson(path) {
			return fetch(path, {
				method: "POST",
				credentials: "same-origin",
				headers: { accept: "application/json", "content-type": "application/json" },
				body: "{}"
			}).then(readJson);
		}

		function formatCount(value) {
			if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
			return value >= 10000 ? String(Math.round(value / 100) / 10) + "k" : String(Math.round(value));
		}

		function formatTime(iso) {
			if (typeof iso !== "string") return undefined;
			const at = Date.parse(iso);
			if (!Number.isFinite(at)) return undefined;
			const date = new Date(at);
			const pad = (n) => String(n).padStart(2, "0");
			return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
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
			if (percent >= 70) return "var(--dsw-alias-state-warning-primary)";
			return "var(--dsw-alias-state-success-primary)";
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
				react.createElement("title", null, "Qwen"),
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
			if (gate.status === "unavailable") return true;
			if (typeof gate.provider !== "string" || gate.provider === "") return true;
			return isQwenProvider(gate.provider);
		}

		/** mBack-style stadium: outline arc = remaining share, label centered. */
		function RingGlyph(props) {
			const remaining = props.remaining;
			const fraction = remaining === null ? 0 : remaining / 100;
			const tone = remaining === null ? " is-idle"
				: remaining < 5 ? " is-critical"
				: remaining < 20 ? " is-warning"
				: "";
			const pill = { x: 1.5, y: 1.5, width: 31, height: 15, rx: 7.5, ry: 7.5, pathLength: 100 };
			return react.createElement("span", { className: "qpu-ring-wrap" },
				react.createElement("svg", {
					className: "qpu-ring" + tone,
					viewBox: "0 0 34 18",
					"aria-hidden": "true",
					focusable: "false"
				},
					react.createElement("rect", { ...pill, className: "qpu-ring-track" }),
					react.createElement("rect", {
						...pill,
						className: "qpu-ring-arc",
						strokeDasharray: (fraction * 100).toFixed(2) + " 100"
					})),
				react.createElement("span", { className: "qpu-ring-label" },
					remaining === null ? "Q" : String(Math.round(remaining))));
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
					react.createElement("span", { className: "qpu-pop-title" }, usage && usage.plan ? usage.plan : t("page.title")),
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
								expiry: expiry ? " · " + expiry : ""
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
			const used = ready && usage && typeof usage.percent === "number" ? usage.percent : null;
			const remaining = used === null ? null : Math.max(0, Math.min(100, 100 - used));
			const plan = usage && usage.plan ? usage.plan : t("page.title");
			const reset = ready && usage ? until(usage.resetAt, t) : undefined;
			let tip;
			if (readFailure !== null) tip = t("ring.unavailable");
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
				const width = popover.offsetWidth || 320;
				const height = popover.offsetHeight || 320;
				// Hug the trigger: below it when there is room, otherwise above it.
				let top = rect.bottom + 8;
				if (top + height > window.innerHeight - 8) top = Math.max(8, rect.top - height - 8);
				const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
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
				return () => {
					document.removeEventListener("pointerdown", onDown, true);
					document.removeEventListener("keydown", onKey, true);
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
				}, react.createElement(RingGlyph, { remaining })),
				popover);
		}

		// ── usage page ──
		function Field(label, value, key) {
			return react.createElement("div", { className: "qpu-field", key },
				react.createElement("span", { className: "qpu-field-label" }, label),
				react.createElement("span", { className: "qpu-field-value" }, value === undefined || value === null || value === "" ? "—" : value));
		}

		function UsagePage(props) {
			const t = props.t || ((key) => key);
			const { snapshot: snap, failure: readFailure } = useStatus();
			const [busy, setBusy] = react.useState(false);
			const [copied, setCopied] = react.useState(false);

			const auth = snap && snap.auth ? snap.auth : { state: "unknown" };
			const usage = snap && snap.usage ? snap.usage : null;
			const state = readFailure !== null ? "error" : auth.state;
			const account = auth.user && (auth.user.email || auth.user.aliyunId);
			const connected = state === "ready";
			const percent = usage && typeof usage.percent === "number" ? usage.percent : null;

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
			const refresh = withBusy(() => load(true));
			const copy = async () => {
				const text = auth.verificationUrl || "";
				let copied = false;
				try {
					if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
						await navigator.clipboard.writeText(text);
						copied = true;
					}
				} catch {
					/* fall through: plain HTTP is not a secure context */
				}
				if (!copied) {
					try {
						const area = document.createElement("textarea");
						area.value = text;
						area.setAttribute("readonly", "");
						area.style.position = "fixed";
						area.style.opacity = "0";
						document.body.appendChild(area);
						area.select();
						copied = document.execCommand("copy");
						document.body.removeChild(area);
					} catch {
						copied = false;
					}
				}
				if (copied) {
					setCopied(true);
					window.setTimeout(() => setCopied(false), 1500);
				}
			};

			const header = react.createElement("header", { className: "qpu-page-header" },
				react.createElement("div", null,
					react.createElement("h1", { className: "qpu-page-title" }, t("page.title")),
					react.createElement("p", { className: "qpu-page-subtitle" }, t("page.subtitle"))),
				react.createElement("div", { className: "qpu-page-side" },
					react.createElement("span", { className: "qpu-account" },
						react.createElement("span", { className: "qpu-avatar" }, react.createElement(QwenMark, { size: 16 })),
						react.createElement("span", null, account || (connected ? t("page.connected") : t("page.signedOut")))),
					state === "ready"
						? react.createElement("button", { type: "button", className: "qpu-ghost", disabled: busy, onClick: refresh },
							busy ? t("page.refreshing") : t("page.refresh"))
						: null,
					state === "ready"
						? react.createElement("button", { type: "button", className: "qpu-ghost", disabled: busy, onClick: signOut }, t("page.signOut"))
						: null));

			const children = [header];

			if (state === "error") {
				children.push(react.createElement("section", { className: "qpu-card" },
					react.createElement("p", { className: "qpu-notice-error" }, fill(t("page.error"), { message: readFailure || "" })),
					react.createElement("div", { className: "qpu-actions" },
						react.createElement("button", { type: "button", className: "qpu-button", onClick: refresh, disabled: busy }, t("page.retry")))));
				return react.createElement("div", { className: "qpu-page" }, react.createElement("div", { className: "qpu-page-column" }, children));
			}

			if (state === "unauthorized" || state === "unknown") {
				const denied = auth.error === "authorization denied";
				children.push(react.createElement("section", { className: "qpu-card" },
					react.createElement("p", { className: "qpu-notice" }, denied ? t("page.denied") : t("page.notConnected")),
					react.createElement("div", { className: "qpu-actions" },
						react.createElement("button", { type: "button", className: "qpu-button", disabled: busy, onClick: connect },
							busy ? t("page.connecting") : t("page.connect")))));
				children.push(react.createElement("section", { className: "qpu-card" },
					react.createElement("h2", { className: "qpu-card-title" }, t("section.about")),
					react.createElement("p", { className: "qpu-notice" }, t("about.text"))));
				return react.createElement("div", { className: "qpu-page" }, react.createElement("div", { className: "qpu-page-column" }, children));
			}

			if (state === "authorizing") {
				children.push(react.createElement("section", { className: "qpu-card" },
					react.createElement("p", { className: "qpu-notice" }, t("page.waiting")),
					react.createElement("a", { className: "qpu-url", href: auth.verificationUrl, target: "_blank", rel: "noreferrer" }, auth.verificationUrl),
					react.createElement("div", { className: "qpu-actions" },
						react.createElement("button", { type: "button", className: "qpu-ghost", disabled: busy, onClick: copy },
							copied ? t("page.copied") : t("page.copy")),
						react.createElement("button", { type: "button", className: "qpu-ghost", disabled: busy, onClick: cancel }, t("page.cancel")))));
				return react.createElement("div", { className: "qpu-page" }, react.createElement("div", { className: "qpu-page-column" }, children));
			}

			// ready
			if (usage && usage.error) {
				children.push(react.createElement("section", { className: "qpu-card" },
					react.createElement("p", { className: "qpu-notice-error" }, fill(t("page.error"), { message: usage.message || usage.error })),
					react.createElement("div", { className: "qpu-actions" },
						react.createElement("button", { type: "button", className: "qpu-button", disabled: busy, onClick: refresh },
							t("page.retry")))));
			}

			if (usage && usage.subscribed === false) {
				children.push(react.createElement("section", { className: "qpu-card" },
					react.createElement("p", { className: "qpu-notice" }, t("page.noSubscription"))));
			}

			const planFields = [];
			if (usage) {
				if (typeof usage.remainingDays === "number") planFields.push(Field(t("section.plan"), fill(t("plan.daysLeft"), { days: usage.remainingDays }), "days"));
				const start = formatTime(usage.periodStart);
				const end = formatTime(usage.periodEnd);
				if (start && end) planFields.push(Field(t("plan.status"), fill(t("plan.period"), { start, end }), "period"));
				if (typeof usage.autoRenew === "boolean") planFields.push(Field(t("plan.autoRenew"), usage.autoRenew ? t("plan.autoRenew") : t("plan.manualRenew"), "renew"));
			}
			children.push(react.createElement("section", { className: "qpu-card" },
				react.createElement("h2", { className: "qpu-card-title" }, usage && usage.plan ? usage.plan : t("page.title")),
				planFields.length > 0 ? react.createElement("div", { className: "qpu-grid" }, planFields) : null));

			if (usage) {
				const left = formatCount(usage.remaining);
				const total = formatCount(usage.total);
				const reset = until(usage.resetAt, t);
				const meta = [];
				if (left !== undefined) meta.push(fill(t("usage.remaining"), { left }));
				if (total !== undefined) meta.push(fill(t("usage.total"), { total }));
				if (reset) meta.push(fill(usage.autoRenew === false ? t("usage.expireAt") : t("usage.resetAt"), { time: reset }));
				children.push(react.createElement("section", { className: "qpu-card" },
					react.createElement("h2", { className: "qpu-card-title" }, usage.cycle === "weekly" ? t("usage.weekly") : t("usage.monthly")),
					percent === null
						? react.createElement("p", { className: "qpu-notice" }, t("usage.noWindow"))
						: react.createElement("div", null,
							react.createElement("div", { className: "qpu-bar-head" },
								react.createElement("span", { className: "qpu-percent", style: { color: tone(percent) } }, percent + "%"),
								react.createElement("span", { className: "qpu-bar-meta" }, meta.join(" · "))),
							react.createElement("div", { className: "qpu-bar", style: { marginTop: "10px" } },
								react.createElement("div", { className: "qpu-bar-fill", style: { width: Math.max(0, Math.min(100, percent)) + "%", background: tone(percent) } })))));
			}

			const boosters = usage && Array.isArray(usage.addons) ? usage.addons : [];
			if (boosters.length > 0) {
				children.push(react.createElement("section", { className: "qpu-card" },
					react.createElement("h2", { className: "qpu-card-title" }, t("section.boosters")),
					react.createElement("ul", { className: "qpu-list" }, boosters.map((pack, index) => {
						const left = formatCount(pack.remaining);
						const total = formatCount(pack.total);
						const expiry = until(pack.expireAt, t);
						const text = pack.name && left !== undefined && total !== undefined && expiry
							? fill(t("boosters.one"), { name: pack.name, left, total, time: expiry })
							: fill(t("boosters.plain"), { left: left === undefined ? "?" : left, total: total === undefined ? "?" : total, expiry: expiry ? " · " + expiry : "" });
						return react.createElement("li", { key: String(index), className: "qpu-list-item" }, react.createElement("span", null, text));
					}))));
			}

			children.push(react.createElement("section", { className: "qpu-card" },
				react.createElement("h2", { className: "qpu-card-title" }, t("section.about")),
				react.createElement("p", { className: "qpu-notice" }, t("about.text"))));

			return react.createElement("div", { className: "qpu-page" }, react.createElement("div", { className: "qpu-page-column" }, children));
		}

		function apply(ctx) {
			ctxRef = ctx;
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

		exports.apply = apply;
		exports.inject = ["slots", "locale", "layout"];
		return module.exports;
	}
});