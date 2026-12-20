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

/** Fraction of the account's current monthly period that has elapsed. */
export function creditPace(usage) {
	const now = usage.fetchedAt;
	const start = monthlyStart(usage, now);
	return start == null ? null : (now - start) / (Date.parse(usage.periodEnd) - start);
}

/**
 * Estimate unused capacity without rounding fractional Credits or counting boosters.
 * @param {object} usage Account quota for the displayed period.
 * @param {object} history Cycle totals independent of the chart range.
 * @param {boolean} enabled Whether this account has opted into local calibration.
 * @returns {object|null} Observed tokens and optional estimates, or null outside a monthly plan.
 */
export function tokenBudget(usage, history, enabled = false) {
	const start = monthlyStart(usage, usage.fetchedAt);
	if (start == null) return null;
	const result = { used: null, perCredit: null, remaining: null, samples: 0 };
	if (history.cycleStart !== start || !history.cycle?.length) return result;
	result.used = sumCounts(history.cycle, ["total"]).total;
	const spent = usage.spent ?? usage.ratio * usage.total;
	if (history.failed || !(result.used > 0) || !(spent > 0 && spent <= usage.total)) return result;
	const calibrated = enabled && history.estimate?.limit === usage.total && history.estimate.samples > 0;
	const rate = calibrated ? history.estimate.perCredit : result.used / spent;
	const remaining = Math.floor(rate * (usage.total - spent));
	if (!Number.isSafeInteger(result.used + remaining)) return result;
	result.base = result.used / spent;
	result.baseline = Math.floor(result.base * (usage.total - spent));
	result.perCredit = rate;
	result.remaining = remaining;
	result.samples = calibrated ? history.estimate.samples : 0;
	return result;
}

export function axisCeiling(max) {
	if (max <= 4) return 4;
	const scale = 10 ** Math.floor(Math.log10(max / 4));
	const tick = [1, 2, 3, 4, 5, 6, 8, 10].find(n => n * scale * 4 >= max);
	return (tick ?? 10) * scale * 4;
}
