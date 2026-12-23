import { CORE, EXTRA, monthlyStart, quotaStart, sumCounts } from "../../lib/shared/usage-metrics.js";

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
 * @returns {object} Observed tokens and an estimate or the reason it is unavailable.
 */
export function tokenBudget(usage, history, enabled = false) {
	const start = quotaStart(usage, usage.fetchedAt);
	const result = { start, inferred: start != null && monthlyStart(usage, usage.fetchedAt) == null,
		used: null, perCredit: null, remaining: null, samples: 0 };
	const unavailable = reason => ({ ...result, reason });
	if (start == null) return unavailable("noWindow");
	if (history.cycleStart !== start) return unavailable("noHistory");
	// If an older segment failed, only whole days inside this window qualify.
	const rows = history.cycle ?? history.rows?.filter(row => row.at >= start);
	if (!rows?.length) return unavailable("noHistory");
	const observed = rows.map(row => ({ total: row.total ?? row.reportedTotal })).filter(row => row.total != null);
	if (observed.some(({ total }) => !Number.isSafeInteger(total) || total < 0)) return unavailable("noHistory");
	result.partial = !history.cycle || rows.some(row => row.total == null);
	result.used = sumCounts(observed, ["total"]).total;
	if (history.failed) return unavailable("noHistory");
	const hasLimit = Number.isFinite(usage.total) && usage.total > 0;
	const spent = usage.spent ?? usage.ratio * usage.total;
	const ratio = hasLimit ? spent / usage.total : usage.ratio;
	if (ratio === 0) return unavailable("noSpend");
	if (!(ratio > 0 && ratio <= 1)) return unavailable("noQuota");
	if (!(result.used > 0)) return unavailable("noHistory");

	// When only a percentage is reported, the unknown Credit limit cancels.
	const base = hasLimit ? result.used / spent : null;
	const baseline = Math.floor(hasLimit ? base * (usage.total - spent) : result.used * (1 - ratio) / ratio);
	const sample = history.estimate;
	const calibrated = enabled && !result.partial && hasLimit && !result.inferred &&
		sample?.limit === usage.total && sample.samples > 0 && Number.isFinite(sample.perCredit) && sample.perCredit > 0;
	const remaining = calibrated ? Math.floor(sample.perCredit * (usage.total - spent)) : baseline;
	if (!Number.isSafeInteger(result.used + remaining) || !Number.isSafeInteger(result.used + baseline)) return unavailable("unavailable");
	return { ...result, base, baseline, ratio, remaining, spent: hasLimit ? spent : null,
		perCredit: calibrated ? sample.perCredit : base, samples: calibrated ? sample.samples : 0 };
}

export function axisCeiling(max) {
	if (max <= 4) return 4;
	const scale = 10 ** Math.floor(Math.log10(max / 4));
	const tick = [1, 2, 3, 4, 5, 6, 8, 10].find(n => n * scale * 4 >= max);
	return (tick ?? 10) * scale * 4;
}
