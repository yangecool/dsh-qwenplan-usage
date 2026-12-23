// Personal Token Plan telemetry, based on @qianwenai/qianwen-cli 1.15.0.
// Only normalized usage counts and bucket start times leave the host.
import { CORE, EXTRA, quotaStart, sumCounts } from "../shared/usage-metrics.js";
import { PlanError } from "./errors.js";

export const HISTORY_API = "zeldaEasy.bailian-telemetry.platform-model.getModelMonitorDataWithOss";
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const FIELDS = new Map([
	["total_tokens", "total"], ["input_tokens", "input"],
	["cached_tokens", "cached"], ["output_tokens", "output"],
	...EXTRA.map(name => [name, name])
]);

function invalid() {
	return new PlanError("HISTORY_INVALID", "Invalid personal usage data");
}

function midnight(time) {
	return Math.floor((time + 8 * HOUR) / DAY) * DAY - 8 * HOUR;
}

/** UTC+8 calendar days, individual hours and minute-level drill-down. */
export function historyRange(day, now, hour = null, planStart = null) {
	const today = midnight(now);
	const first = today - 13 * DAY;
	if (day == null && hour == null) return { startTime: first, endTime: today + DAY, step: 86400 };
	const startTime = Date.parse(day + "T00:00:00+08:00");
	const earliest = planStart === null ? first : Math.min(first, midnight(planStart));
	if (!Number.isFinite(startTime) || startTime < earliest || startTime > today ||
		new Date(startTime + 8 * HOUR).toISOString().slice(0, 10) !== day) {
		throw new PlanError("INVALID_DAY", "Expected a date in the available history");
	}
	if (hour == null) return { startTime, endTime: startTime + DAY, step: 3600 };
	const from = startTime + Number(hour) * HOUR;
	if (!/^(?:[01]\d|2[0-3])$/.test(hour) || from > now) throw new PlanError("INVALID_DAY", "Invalid hour");
	return { startTime: from, endTime: from + HOUR, step: 60 };
}

function rollup(rows, at) {
	const counts = sumCounts(rows, [...CORE, ...EXTRA]);
	// Retain a usable subtotal for the estimate without making gaps look
	// like zeroes in the chart or in saved calibration checkpoints.
	if (counts.total == null) {
		const known = rows.filter(row => row.total != null);
		if (known.length) counts.reportedTotal = sumCounts(known, ["total"]).total;
	}
	return { at, ...counts };
}

/** Keep each query within 14 dates. Only the first, partial day needs minutes. */
export async function loadHistory(query, now, usage, fetchRange) {
	const planStart = quotaStart(usage, now);
	const range = historyRange(query.day, now, query.hour, planStart);
	if (planStart == null) return fetchRange(range);
	const firstDay = midnight(planStart);
	const firstMinute = Math.floor(planStart / 60000) * 60000;
	const partialDay = { startTime: firstMinute, endTime: firstDay + DAY, step: 60 };
	if (range.step !== 86400) {
		// Keep the first day's drill-down consistent with the cycle total.
		if (!query.cycle || firstMinute === firstDay || midnight(range.startTime) !== firstDay) return fetchRange(range);
		const first = await fetchRange(partialDay);
		const buckets = new Map();
		const interval = range.step * 1000;
		for (const row of first.rows) {
			if (row.at < range.startTime || row.at >= range.endTime) continue;
			const at = Math.floor(row.at / interval) * interval;
			if (!buckets.has(at)) buckets.set(at, []);
			buckets.get(at).push(row);
		}
		return { ...first, step: range.step, rows: Array.from(buckets, ([at, rows]) => rollup(rows, at)) };
	}
	const wholeDaysStart = firstMinute === firstDay ? firstDay : firstDay + DAY;
	const older = [];
	if (firstMinute !== firstDay) older.push(partialDay);
	for (let startTime = wholeDaysStart; startTime < range.startTime;) {
		const endTime = Math.min(range.startTime, startTime + 14 * DAY);
		older.push({ startTime, endTime, step: 86400 });
		startTime = endTime;
	}
	// A failure in the older part of the cycle must not hide recent days.
	const [recent, segments] = await Promise.all([
		fetchRange(range), Promise.all(older.map(fetchRange)).catch(() => null)
	]);
	if (!segments) return { ...recent, cycleStart: planStart };
	const cycle = segments.flatMap(({ rows, step }) => step === 60 ? [rollup(rows, firstDay)] : rows);
	cycle.push(...recent.rows.filter(row => row.at >= wholeDaysStart));
	return { ...recent, cycle, cycleStart: planStart };
}

export function historyParams(range, apiUrl) {
	return {
		Api: HISTORY_API,
		V: "1.0",
		Data: JSON.stringify({
			reqDTO: {
				productMode: "TokenPlanPersonal",
				...range,
				metricFilters: [{ aggMethod: "sum", metricName: "model_usage" }]
			},
			cornerstoneParam: {
				domain: new URL(apiUrl).host, consoleSite: "QIANWENAI", console: "ONE_CONSOLE",
				xsp_lang: "zh-CN", protocol: "V2", productCode: "p_efm"
			}
		})
	};
}

// Do not forward gateway headers to OSS or include signed URLs in errors.
async function downloadSeries(raw, timeoutMs) {
	const url = URL.parse(raw);
	if (!url || url.protocol !== "https:" || url.username || url.password || url.port ||
		!/^([a-z0-9-]+\.)?oss(?:-[a-z0-9-]+)?\.aliyuncs\.com$/.test(url.hostname)) throw invalid();
	try {
		const res = await fetch(url, { redirect: "error", credentials: "omit", signal: AbortSignal.timeout(timeoutMs) });
		if (!res.ok) throw invalid();
		const reader = res.body.getReader();
		const chunks = [];
		let size = 0;
		while (true) {
			const { done, value } = await reader.read();
			if (done) break;
			size += value.byteLength;
			if (size > 4 * 1024 * 1024) {
				await reader.cancel();
				throw invalid();
			}
			chunks.push(value);
		}
		const series = JSON.parse(Buffer.concat(chunks).toString("utf8"));
		if (!Array.isArray(series)) throw invalid();
		return series;
	} catch {
		throw new PlanError("HISTORY_DOWNLOAD", "Could not load personal usage data");
	}
}

export async function historySeries(gateway, timeoutMs) {
	if (!gateway || gateway.success === false) throw invalid();
	let node = gateway.DataV2 ?? gateway;
	if ((node.api !== undefined && node.api !== HISTORY_API) ||
		(node.ret !== undefined && (!Array.isArray(node.ret) || !node.ret.length ||
			node.ret.some((status) => !String(status).startsWith("SUCCESS::"))))) throw invalid();
	while (node && typeof node === "object") {
		if (node.success === false) throw invalid();
		if (node.dataDownloadUrl) return downloadSeries(node.dataDownloadUrl, timeoutMs);
		if (Array.isArray(node.originData)) return node.originData;
		node = node.data;
	}
	throw invalid();
}

export function parseHistory(series, range, now) {
	const { startTime, endTime, step } = range;
	const span = step * 1000;
	const rows = [];
	for (let at = startTime; at < endTime && at <= now; at += span) {
		rows.push({ at, total: null, input: null, cached: null, output: null });
	}
	for (const line of series) {
		const key = FIELDS.get(line?.labels?.usage_type);
		if (!key || line.aggMethod !== "sum") continue;
		const unit = line.labels.unit || line.labels.usage_unit;
		if ((CORE.includes(key) || key.endsWith("_tokens")) && unit && unit !== "tokens") continue;
		if (key === "duration" && !["s", "秒", "second", "seconds", "ms", "毫秒"].includes(unit)) continue;
		const seconds = line.step ?? step;
		if (!Number.isSafeInteger(seconds) || seconds <= 0 || step % seconds !== 0 || !Array.isArray(line.points)) throw invalid();
		for (const point of line.points) {
			const end = point?.timestamp;
			if (!Number.isSafeInteger(end)) throw invalid();
			// Each point is stamped at the exclusive END of its interval.
			const at = end - seconds * 1000;
			if (at < startTime || at >= endTime || at > now) continue;
			const row = rows[Math.floor((at - startTime) / span)];
			if (end > row.at + span) throw invalid();
			if (point.value == null) continue;
			let value = typeof point.value === "string" && /^\d+(?:\.\d+)?$/.test(point.value) ? Number(point.value) : point.value;
			if (!Number.isFinite(value) || value < 0 || value > Number.MAX_SAFE_INTEGER) throw invalid();
			if (key === "duration" && (unit === "ms" || unit === "毫秒")) value /= 1000;
			const sum = (row[key] ?? 0) + value;
			if (sum > Number.MAX_SAFE_INTEGER || (key !== "duration" && !Number.isSafeInteger(value))) throw invalid();
			row[key] = sum;
		}
	}
	// Reporting can trail the clock. Keep interior gaps distinct from zero,
	// and don't count not-yet-reported minutes/hours in the average.
	if (step < 86400 && endTime > now) {
		while (rows.length && !Object.entries(rows.at(-1)).some(([k, v]) => k !== "at" && v != null)) rows.pop();
	}
	return { rows, step, fetchedAt: now };
}
