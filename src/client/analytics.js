import { CORE, EXTRA, monthlyStart, sumCounts } from "../../lib/shared/usage-metrics.js";

// Calendar dates and buckets use the same UTC+8 boundaries as the host.
export function beijingTime(at) {
	return new Date(at + 8 * 3_600_000).toISOString().slice(0, 16);
}

export function summarize(rows) {
	const totals = sumCounts(rows, CORE);
	// Some segments omit optional media/tool series entirely. Report the
	// observed subtotal as a lower bound, never infer zeros for those days.
	const partial = [];
	for (const key of EXTRA) {
		const reported = rows.filter(row => row[key] != null);
		if (!reported.length) continue;
		totals[key] = sumCounts(reported, [key])[key];
		if (reported.length !== rows.length) partial.push(key);
	}
	return { ...totals, partial };
}

export function creditPace(usage) {
	const now = usage.fetchedAt;
	const start = monthlyStart(usage, now);
	if (start == null) return null;
	const end = Date.parse(usage.periodEnd);
	return {
		elapsed: (now - start) / (end - start),
		daily: Number.isFinite(usage.remaining) && end - now >= 86400000
			? Math.floor(usage.remaining * 86400000 / (end - now)) : null
	};
}

export function axisCeiling(max) {
	if (max <= 4) return 4;
	const scale = 10 ** Math.floor(Math.log10(max / 4));
	const tick = [1, 2, 3, 4, 5, 6, 8, 10].find(n => n * scale * 4 >= max);
	return (tick ?? 10) * scale * 4;
}
