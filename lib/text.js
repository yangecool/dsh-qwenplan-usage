// @ts-check
/** Chat-command text; the widget carries the full UI. */

function formatCount(value) {
	if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
	return value >= 10_000 ? `${Math.round(value / 100) / 10}k` : String(Math.round(value));
}

function timeUntil(iso, lang) {
	if (typeof iso !== "string") return undefined;
	const at = Date.parse(iso);
	if (!Number.isFinite(at)) return undefined;
	const minutes = Math.round((at - Date.now()) / 60_000);
	const zh = lang !== "en";
	if (minutes <= 0) return zh ? "即将重置" : "resetting now";
	if (minutes < 60) return zh ? `${minutes} 分钟后` : `in ${minutes}m`;
	const hours = Math.round(minutes / 60);
	if (hours < 24) return zh ? `${hours} 小时后` : `in ${hours}h`;
	const days = Math.round(hours / 24);
	return zh ? `${days} 天后` : `in ${days}d`;
}

/** @param {object} usage */
export function renderUsageText(usage, lang = "zh") {
	const zh = lang !== "en";
	if (usage?.error) return renderErrorText(usage.error, lang);
	if (usage?.subscribed === false) return zh ? "Qwen Token Plan：当前账号没有有效订阅。" : "Qwen Token Plan: no active subscription.";
	const lines = [usage?.plan ?? "Token Plan"];
	if (typeof usage?.remainingDays === "number") {
		lines.push(zh ? `剩余 ${usage.remainingDays} 天` : `${usage.remainingDays} days left`);
	}
	if (typeof usage?.percent === "number") {
		const window = usage.cycle === "weekly" ? (zh ? "周用量" : "Weekly") : (zh ? "月用量" : "Monthly");
		let line = `${window}: ${usage.percent}%`;
		const left = formatCount(usage.remaining);
		const total = formatCount(usage.total);
		if (left !== undefined && total !== undefined) {
			line += zh ? `（剩 ${left}/${total}）` : ` (${left}/${total} left)`;
		}
		const reset = timeUntil(usage.resetAt, lang);
		if (reset) line += zh ? `，${reset}重置` : `, resets ${reset}`;
		lines.push(line);
	}
	if (typeof usage?.addonRemaining === "number" && usage.addonRemaining > 0) {
		lines.push(zh ? `加油包剩余 ${formatCount(usage.addonRemaining)}` : `Boosters: ${formatCount(usage.addonRemaining)} left`);
	}
	return lines.join("\n");
}

/** @param {string} code */
export function renderErrorText(code, lang = "zh") {
	const zh = lang !== "en";
	switch (code) {
		case "SIGN_IN_REQUIRED":
			return zh ? "登录已失效，请在侧边栏重新授权。" : "The session expired; authorize again from the sidebar.";
		case "NO_USAGE":
			return zh ? "上游没有返回可用的用量数据。" : "The upstream returned no usage data.";
		default:
			return zh ? `读取失败（${code}）` : `Failed to read usage (${code})`;
	}
}

/** @param {string} url @param {string} [expiresAt] */
export function renderConnectText(url, lang = "zh", expiresAt) {
	const zh = lang !== "en";
	const expiry = timeUntil(expiresAt, lang);
	const head = zh
		? "Qwen Token Plan：需要授权。在任意浏览器打开下面的链接，登录后确认即可："
		: "Qwen Token Plan: authorization required. Open this link in any browser and approve:";
	return [head, url, expiry ? (zh ? `（${expiry}内有效）` : `(valid ${expiry})`) : undefined]
		.filter(Boolean)
		.join("\n");
}