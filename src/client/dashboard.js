import { EXTRA } from "../../lib/shared/usage-metrics.js";
import { axisCeiling, beijingTime, creditPace, summarize, tokenBudget } from "./analytics.js";

const METRICS = ["total", "input", "output"];
const count = value => value == null ? "—" : value.toLocaleString("en-US");
const percent = value => value == null ? "—" : (100 * value).toFixed(2) + "%";
const shortDate = at => beijingTime(at).slice(5, 10).replace("-", "/");
const clock = at => beijingTime(at).slice(11);
const dayOf = at => beijingTime(at).slice(0, 10);

function compact(value, t) {
	if (value == null) return count(value);
	const units = t("history.locale") === "zh"
		? [[1e8, "亿"], [1e4, "万"]]
		: [[1e9, "B"], [1e6, "M"], [1e3, "K"]];
	for (const [factor, unit] of units) {
		if (value >= factor) return Number((value / factor).toFixed(2)) + " " + unit;
	}
	return count(value);
}

export function createDashboard({ react, Icon, getJson, fill, usageRatio, formatPlanLevel }) {
	const E = react.createElement;

	function amount(value, t, partial = false) {
		const [main, unit] = compact(value, t).split(" ");
		return E(react.Fragment, null, partial && value != null ? "≥ " : "", main,
			unit && E("small", null, unit));
	}

	function Meter({ label, value, note, color }) {
		return E("div", { className: "qpu-pace-row" },
			E("div", null, label, E("span", null, note), E("b", null, percent(value))),
			E("div", { className: "qpu-pace-track", role: "meter", "aria-label": label,
				"aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": value * 100 },
				E("div", { style: { width: value * 100 + "%", background: color } })));
	}

	function Balance({ label, value, tokens, used, note, t, children }) {
		return E(react.Fragment, null,
			E("dl", { className: "qpu-budget" },
				E("dt", null, label),
				E("dd", { title: count(value) }, tokens ? amount(value, t) : count(value))),
			E("div", { className: "qpu-spent" },
				E("span", null, note ?? [t("plan.used"), " ", used]), children));
	}

	function budgetNote(tokens, history, t) {
		if (!tokens.reason) return null;
		return history.pending ? t("page.loading") : t("token." + tokens.reason);
	}

	function ForecastDialog({ t, tokens, usage, history, forecast, onToggle, onClose }) {
		const ref = react.useRef(null);
		const [saving, setSaving] = react.useState(false);
		const [failed, setFailed] = react.useState(false);
		const enabled = !!forecast?.enabled;
		const calibrated = enabled && tokens.samples > 0;
		const ready = tokens.remaining != null;
		const byRatio = ready && tokens.base == null;
		const canCalibrate = tokens.start != null && !tokens.inferred && !tokens.partial && Number.isFinite(usage.spent);
		const capacity = ready ? tokens.used + tokens.remaining : null;
		react.useEffect(() => {
			const dialog = ref.current;
			dialog.showModal();
			return () => dialog.close();
		}, []);
		function close() {
			ref.current.close();
			onClose();
		}
		async function toggle(event) {
			setSaving(true);
			setFailed(false);
			try {
				await onToggle(event.target.checked);
			} catch (error) {
				setFailed(true);
			} finally {
				setSaving(false);
			}
		}
		const step = (number, title, text) => E("li", null,
			E("span", { "aria-hidden": true }, number),
			E("div", null, E("h3", null, t("token." + title)), E("p", null, text)));
		const metric = (key, value) => E("div", null,
			E("dt", null, t("token." + key)), E("dd", null, amount(value, t)));
		const rate = value => count(Math.round(value));
		const change = calibrated ? (tokens.perCredit / tokens.base - 1) * 100 : 0;
		return E("dialog", { ref, className: "qpu-confirm qpu-model-dialog qpu-forecast", "aria-label": t("token.heading"),
			onCancel: event => { event.preventDefault(); close(); } },
			E("div", { className: "qpu-dialog-title" },
				E("h2", null, t("token.heading")),
				E("button", { type: "button", className: "qpu-x", "aria-label": t("token.close"), onClick: close },
					E(Icon, { name: "close-x" }))),
			E("div", { className: "qpu-forecast-result", "aria-live": "polite" },
				E("dl", null,
					metric(calibrated ? "baseline" : "basic", calibrated ? tokens.baseline : tokens.remaining),
					metric(calibrated ? "adjusted" : "capacity", calibrated ? tokens.remaining : capacity)),
				calibrated && E("p", null, fill(t("token.change"), {
					change: (change > 0 ? "+" : "") + change.toFixed(1) + "%", total: compact(capacity, t)
				}))),
			!ready && E("p", { role: "status" }, budgetNote(tokens, history, t)),
			tokens.inferred && E("p", null, fill(t("token.inferred"), { time: beijingTime(tokens.start).replace("T", " ") })),
			ready && tokens.partial && E("p", null, t("token.partialHint")),
			E("ol", { className: "qpu-steps" },
				byRatio ? step(1, "byRatio", fill(t("token.ratioFormula"), {
					used: compact(tokens.used, t), left: percent(1 - tokens.ratio),
					ratio: percent(tokens.ratio), remaining: compact(tokens.remaining, t)
				})) : step(1, "average", ready ? fill(t("token.formula"), {
					used: compact(tokens.used, t), spent: count(tokens.spent), rate: rate(tokens.base)
				}) : t("token.averageHint")),
				canCalibrate && step(2, "compare", t(calibrated ? "token.matched" : "token.compareHint")),
				canCalibrate && step(3, "weight", calibrated ? fill(t("token.dynamic"), {
					samples: tokens.samples, rate: rate(tokens.perCredit), time: beijingTime(history.estimate.sampledAt).replace("T", " ")
				}) : t("token.weightHint"))),
			E("div", { className: "qpu-consent" },
				E("label", { className: "qpu-switch" },
					t("token.allow"),
					E("span", { className: "qpu-switch-box" },
						E("input", { type: "checkbox", role: "switch", checked: enabled, disabled: !forecast?.available || saving,
							onChange: toggle, "aria-describedby": "qpu-forecast-privacy" }),
						E("span", { className: "qpu-switch-knob" }))),
				E("p", { id: "qpu-forecast-privacy" }, t("token.privacy")),
				E("p", { role: "status" }, t(saving ? "token.saving" : !canCalibrate ? "token.basicOnly" : !forecast?.available ? "token.noStorage" :
					!enabled ? "token.off" : calibrated ? "token.on" : "token.waiting")),
				failed && E("p", { role: "alert" }, t("token.saveFailed"))));
	}

	function PlanSummary({ usage, t, history, forecast, onToggle }) {
		const [expanded, setExpanded] = react.useState(false);
		const ratio = usageRatio(usage);
		const pace = creditPace(usage);
		const tokens = tokenBudget(usage, history, forecast?.enabled);
		const renewal = usage.autoRenew == null ? null : t(usage.autoRenew ? "plan.autoRenew" : "plan.manualRenew");
		const expires = usage.autoRenew === false && usage.resetAt === usage.periodEnd;
		const dates = [usage.periodStart, usage.periodEnd].map(Date.parse).filter(Number.isFinite);
		const reset = Date.parse(usage.resetAt);
		const period = dates.length === 2 ? dates.map(dayOf).join(" – ") : "";
		const days = usage.remainingDays == null ? "" : fill(t("plan.daysLeft"), { days: usage.remainingDays });
		const wave = Array.from({ length: 24 }, (_, i) => E("path", {
			key: i, d: "M 0 " + (193 + i * 2) + " C 126 " + (25 + i * 6) + " 176 " + (223 - i * 9) + " 310 " + (8 + i * 4)
		}));
		const creditsUsed = [count(usage.used)];
		if (usage.total != null) creditsUsed.push(count(usage.total));
		const percentageOnly = usage.remaining == null && ratio != null;
		return E("section", { className: "qpu-card qpu-plan-summary", "aria-label": t("section.plan") },
			E("div", { className: "qpu-balances" },
				E("section", { className: "qpu-credit-main", "aria-label": t("credit.title") },
					E("svg", { viewBox: "0 0 300 190", preserveAspectRatio: "none", "aria-hidden": true }, ...wave),
					E(Balance, { t, label: t("credit.balance"),
						value: percentageOnly ? percent(1 - ratio) : usage.remaining,
						used: percentageOnly ? percent(ratio) : creditsUsed.join(" / ") })),
				E("section", { className: "qpu-token-main", "aria-label": t("token.title"), "aria-busy": !!history.pending },
					E(Balance, { t, label: t(tokens.partial && tokens.remaining != null ? "token.partial" : "token.balance"),
						value: tokens.remaining, note: budgetNote(tokens, history, t),
						tokens: true, used: (tokens.partial ? "≥ " : "") + compact(tokens.used, t) },
						E("button", { type: "button", className: "qpu-explain", "aria-haspopup": "dialog",
							onClick: () => setExpanded(true) },
							t("token.explain"), E(Icon, { name: "down", className: "qpu-icon-small" }))))),
			expanded && E(ForecastDialog, { t, tokens, usage, history, forecast, onToggle, onClose: () => setExpanded(false) }),
			E("div", { className: "qpu-pace" },
				E("div", { className: "qpu-plan-meta" },
					E("h2", null, t("brand.product"), usage.specCode && E("span", null, formatPlanLevel(usage.specCode)), renewal && E("small", null, renewal)),
					period && E("p", null, period)),
				ratio != null ? E(Meter, {
					label: t("usage.used"), value: ratio,
					color: ratio >= .9 ? "var(--qpu-error)" : "var(--qpu-meter)"
				}) : E("p", { className: "qpu-notice" }, t("usage.noWindow")),
				pace != null ? E(Meter, { label: t("credit.elapsed"), value: pace, note: days, color: "var(--qpu-green)" })
					: E("p", null, [
						usage.cycle && t("usage." + usage.cycle), days,
						Number.isFinite(reset) && fill(t(expires ? "usage.expireAt" : "usage.resetAt"), { time: dayOf(reset) + " " + clock(reset) })
					].filter(Boolean).join(" · "))));
	}

	function Highlights({ t, metric, rows, totals, peak, day, hour, dateLabel }) {
		const total = totals[metric];
		const partial = totals.partial.includes(metric);
		const last = rows.at(-1);
		const stats = [
			[t("history." + metric), total, null, partial],
			day ? [t(hour ? "history.activeMinutes" : "history.activeHours"), rows.filter(row => row[metric] > 0).length,
				null, partial] : [t("history.today"), last[metric]],
			[t(hour ? "history.minuteAvg" : day ? "history.hourAvg" : "history.average"),
				total == null || partial ? null : Number((total / rows.length).toFixed(total < rows.length * 100 ? 2 : 0))],
			[t("history.peak"), peak?.[metric] ?? (total === 0 ? 0 : null), peak && dateLabel(peak)]
		];
		return E("dl", { className: "qpu-metrics" }, ...stats.map(([label, value, when, incomplete]) =>
			E("div", { key: label, title: count(value) },
				E("dt", null, label, when && E("span", null, when)),
				E("dd", null, amount(value, t, incomplete)))));
	}

	function DetailTable({ t, rows, detail, fields, drill }) {
		return E("div", { className: "qpu-table-scroll", tabIndex: 0 },
			E("table", { className: "qpu-token-table", "aria-label": t(detail) },
				E("thead", null, E("tr", null, E("th", { scope: "col" }, t("history.time")),
					...fields.map(key => E("th", { scope: "col", key }, t("history." + key))))),
				E("tbody", null, ...rows.slice().reverse().map(row =>
					E("tr", { key: row.at },
						E("th", { scope: "row" }, !drill ? clock(row.at) : E("button", {
							type: "button", onClick: () => drill(row.at)
						}, detail === "history.days" ? shortDate(row.at) : clock(row.at), " ↗")),
						...fields.map(key => E("td", { key }, count(row[key]))))))));
	}

	function Plot({ t, metric, rows, dateLabel, hint, drill }) {
		const [active, setActive] = react.useState(null);
		const max = Math.max(0, ...rows.map(row => row[metric] ?? 0));
		const ceiling = axisCeiling(max);
		const peak = max > 0 ? rows.findIndex(row => row[metric] === max) : -1;
		const fields = METRICS.includes(metric) ? METRICS : [metric, ...METRICS];
		const density = rows.length > 32 ? " is-minute" : rows.length > 14 ? " is-dense" : rows.length > 7 ? " is-medium" : "";
		const tick = value => compact(value, t);
		const selected = rows[active];
		return E("div", { className: "qpu-plot qpu-color-" + metric + density },
			...Array.from({ length: 5 }, (_, i) => E("div", {
				className: "qpu-gridline", key: i, style: { bottom: i * 25 + "%" }, "aria-hidden": true
			}, E("span", null, tick(ceiling * i / 4)))),
			E("div", { className: "qpu-columns", onMouseLeave: () => setActive(null) },
				...rows.map((row, i) => {
					const value = row[metric];
					const label = dateLabel(row);
					const info = [label, ...fields.map(key => t("history." + key) + " " + count(row[key]))];
					if (drill) info.push(hint);
					return E("button", {
						type: "button", key: row.at, "aria-label": info.join(", "),
						className: "qpu-column" + (value == null ? " is-missing" : "") + (i === peak ? " is-peak" : "") + (active === i ? " is-active" : ""),
						onFocus: () => setActive(i), onBlur: () => setActive(null), onMouseEnter: () => setActive(i),
						onKeyDown: event => { if (event.key === "Escape") setActive(null); },
						onClick: () => drill ? drill(row.at) : setActive(i)
					},
						E("span", { className: "qpu-bar-fill", style: {
							height: (value || 0) * 100 / ceiling + "%", minHeight: value > 0 ? 2 : 0
						} }, E("span", { className: "qpu-bar-number" }, compact(value, t))),
						E("span", { className: "qpu-x-label" }, label));
				}),
				selected && E("div", { className: "qpu-legend", "aria-hidden": true, style: {
					[active < rows.length / 2 ? "left" : "right"]:
						"min(" + (100 * Math.min(active + 1, rows.length - active) / rows.length) + "%, max(0px, 100% - 218px))"
				} }, E("b", null, dateLabel(selected)),
					...fields.map(key => E("div", { key }, t("history." + key), E("strong", null, count(selected[key])))))));
	}

	// Only the open usage page reads telemetry. Seven and fourteen days share
	// one series. Ignore late replies when switching dates or accounts.
	function useHistory(day, hour, refreshId, enabled, cycle = false) {
		const [state, setState] = react.useState({});
		const key = [day, hour, cycle].join("/");
		const [retry, setRetry] = react.useState(0);
		const previous = react.useRef({ refreshId, retry });
		react.useEffect(() => {
			if (!enabled) return;
			let live = true;
			let timer;
			const force = refreshId !== previous.current.refreshId || retry !== previous.current.retry;
			previous.current = { refreshId, retry };
			async function read(refresh) {
				const params = new URLSearchParams();
				if (day) params.set("day", day);
				if (hour) params.set("hour", hour);
				if (cycle) params.set("cycle", "1");
				if (refresh) params.set("refresh", "1");
				setState(last => ({ ...(last.key === key ? last : {}), key, pending: true, failed: false }));
				try {
					const data = await getJson("/qwenplan-usage/history?" + params);
					if (live) setState({
						key, rows: data.rows, estimate: data.estimate, cycle: data.cycle, cycleStart: data.cycleStart, fetchedAt: data.fetchedAt
					});
				} catch {
					if (live) setState(last => ({ ...last, pending: false, failed: true }));
				}
				if (live) timer = window.setTimeout(() => read(false), 300_000);
			}
			void read(force);
			return () => { live = false; window.clearTimeout(timer); };
		}, [day, hour, cycle, enabled, refreshId, retry]);
		return { ...(state.key === key ? state : { pending: true }), retry: () => setRetry(n => n + 1),
			discardEstimate: () => setState(last => last.estimate ? { ...last, estimate: undefined } : last) };
	}

	function HistoryCard({ t, refreshId, now, daily }) {
		const [range, setRange] = react.useState(7);
		const [selectedDay, setSelectedDay] = react.useState(null);
		const [hour, setHour] = react.useState(null);
		const [selectedMetric, setMetric] = react.useState("total");
		const [expanded, setExpanded] = react.useState(false);
		const today = dayOf(now);
		const day = selectedDay ?? (range === 1 ? today : null);
		const detail = useHistory(day, hour, refreshId, day != null, range === "cycle");
		const history = day ? detail : daily;
		const cycle = range === "cycle" && daily.cycle;
		const visibleRange = range === "cycle" && !cycle ? 7 : range;
		const rows = day ? history.rows : cycle || daily.rows?.slice(-visibleRange);
		const totals = rows && summarize(rows);
		const extras = EXTRA.filter(key => totals?.[key] != null);
		const fields = [...METRICS, ...extras];
		const metric = fields.includes(selectedMetric) ? selectedMetric : "total";
		const populated = rows?.some(row => fields.some(key => row[key] != null));
		const dateLabel = row => day ? clock(row.at) : shortDate(row.at);
		const peak = rows?.reduce((best, row) => (row[metric] ?? 0) > (best?.[metric] ?? 0) ? row : best, null);
		const period = day ? day + (hour ? " · " + hour + ":00" : "")
			: rows?.length ? shortDate(rows[0].at) + " – " + shortDate(rows.at(-1).at) : "";
		const tableLabel = hour ? "history.minutes" : day ? "history.hours" : "history.days";
		const hint = hour ? null : t(day ? "history.drillMinute" : "history.drill");
		const drill = hour ? null : at => {
			if (day) setHour(clock(at).slice(0, 2));
			else setSelectedDay(dayOf(at));
			setExpanded(false);
		};
		return E("section", { className: "qpu-card qpu-history", "aria-busy": !!history.pending },
			E("div", { className: "qpu-history-head" },
				E("div", { className: "qpu-title" },
					(hour || selectedDay) ? E("button", { type: "button", className: "qpu-back",
						onClick: () => { if (hour) setHour(null); else setSelectedDay(null); setExpanded(false); }
					}, "← ", t("history.back")) : E(Icon, { name: "bars" }),
					E("h2", { className: "qpu-section-name" }, t("history.title")),
					period && E("span", { className: "qpu-period" }, period)),
				E("div", { className: "qpu-range", role: "group", "aria-label": t("history.period") },
					...[1, 7, 14, ...(daily.cycle ? ["cycle"] : [])].map(n => E("button", {
						key: n, type: "button", "aria-pressed": !hour && (n === 1 ? day === today : !day && visibleRange === n),
						onClick: () => { setRange(n); setSelectedDay(null); setHour(null); setExpanded(false); }
					}, t("history.range" + n))))),
			history.failed && E("div", { className: "qpu-history-message", role: "status" },
				t(history.rows ? "history.stale" : "history.failed"),
				E("button", { type: "button", className: "qpu-action", onClick: history.retry }, t("page.retry"))),
			!rows && history.pending && E("div", { className: "qpu-history-message", role: "status" },
				E("span", { className: "qpu-spinner", style: { width: 14, height: 14 } }), t("page.loading")),
			rows && !populated && E("p", { className: "qpu-history-message" }, t("history.empty")),
			populated && E(react.Fragment, null,
				E(Highlights, { t, metric, totals, rows, day, hour, peak, dateLabel }),
				E(Plot, { key: [day, hour, range].join("-"), t, metric, rows, dateLabel, hint, drill }),
				E("div", { className: "qpu-extras", role: "group", "aria-label": t("history.choose") }, ...fields.map(key =>
					E("button", { key, type: "button", onClick: () => setMetric(key), "aria-pressed": metric === key },
						t("history." + key), key !== "total" && E("b", null, amount(totals[key], t, totals.partial.includes(key)))))),
				totals.partial.length > 0 && E("p", { className: "qpu-partial" }, t("history.partial")),
				E("div", { className: "qpu-history-foot" },
					E("button", {
						type: "button", "aria-expanded": expanded, onClick: () => setExpanded(!expanded)
					}, t(tableLabel), E(Icon, { name: "down", className: "qpu-icon-small" })),
					E("span", null, hint && hint + " · ",
						history.pending ? t("page.refreshing") : fill(t("page.updatedAt"), { time: clock(history.fetchedAt) }),
						" (UTC+8)")),
				expanded && E(DetailTable, { t, rows, fields: [...METRICS, "cached", ...extras], detail: tableLabel, drill })));
	}

	return function Dashboard({ t, usage, refreshId, forecast, onToggle }) {
		const daily = useHistory(null, null, refreshId, true);
		react.useEffect(() => {
			if (!forecast?.enabled) daily.discardEstimate();
		}, [forecast?.enabled]);
		return E(react.Fragment, null,
			!usage.error && E(PlanSummary, { usage, t, history: daily, forecast, onToggle }),
			E(HistoryCard, { t, refreshId, now: usage.fetchedAt ?? Date.now(), daily }));
	};
}
