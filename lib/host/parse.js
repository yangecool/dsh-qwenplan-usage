// @ts-check
/**
 * Pure parsing layer: gateway payloads → one flat usage snapshot.
 *
 * Three shapes meet here (all verified against the official CLI's parsers):
 *   subscription   { code, success, data: { specCode, remainingDays, startTime, endTime, autoRenewFlag, status } }
 *   usage          { code, success, data: { per1MonthPercentage, per1MonthResetTime, per1WeekPercentage, … } }
 *   quota-config   { code, success, data: { [specCode]: { monthly, weekly } } }
 *   addon packs    { Data: [{ Status, InitCapacityBaseValue, CurrCapacityBaseValue, EndTime }] }
 */

/** Coerce to a plain object (or undefined); JSON strings are parsed first. */
export function asObject(value) {
	if (typeof value === "string") {
		try {
			return asObject(JSON.parse(value));
		} catch {
			return undefined;
		}
	}
	return value !== null && typeof value === "object" && !Array.isArray(value) ? value : undefined;
}

/** The `data` field every cs-data business envelope carries. */
export function businessData(business) {
	return asObject(asObject(business)?.data);
}

export function finiteNumber(value) {
	if (typeof value !== "number" && !(typeof value === "string" && value.trim())) return undefined;
	const numeric = Number(value);
	return Number.isFinite(numeric) ? numeric : undefined;
}

/** Accept 0..1 ratios and 0..100 percentages; clamp into 0..1. */
export function ratioOf(value) {
	const numeric = finiteNumber(value);
	if (numeric === undefined || numeric < 0) return undefined;
	return Math.max(0, Math.min(1, numeric <= 1 ? numeric : numeric / 100));
}

/** A ratio in 0..1 as a display percentage (one decimal below 10%). */
export function percentOf(ratio) {
	if (ratio === undefined) return undefined;
	const percent = ratio * 100;
	return percent < 10 ? Math.round(percent * 10) / 10 : Math.round(percent);
}

/** Epoch milliseconds, epoch seconds, or an ISO string → ISO string. */
export function isoOf(value) {
	if (typeof value === "string" && !/^\d{10,13}$/.test(value.trim())) {
		const parsed = Date.parse(value);
		return Number.isNaN(parsed) ? undefined : new Date(parsed).toISOString();
	}
	const numeric = finiteNumber(value);
	if (numeric === undefined || numeric <= 0) return undefined;
	const millis = numeric < 1_000_000_000_000 ? numeric * 1000 : numeric;
	const date = new Date(millis);
	return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

/** Parse the personal subscription business payload. */
export function parseSubscription(business) {
	const data = businessData(business);
	if (!data) return undefined;
	return {
		status: typeof data.status === "string" ? data.status : undefined,
		specCode: typeof data.specCode === "string" ? data.specCode : undefined,
		remainingDays: finiteNumber(data.remainingDays),
		startAt: isoOf(data.startTime),
		endAt: isoOf(data.endTime),
		autoRenew: typeof data.autoRenewFlag === "boolean" ? data.autoRenewFlag : undefined,
		instanceCode: typeof data.instanceCode === "string" ? data.instanceCode : undefined
	};
}

const USAGE_WINDOWS = [
	["monthly", "per1Month"],
	["weekly", "per1Week"],
	["fiveHour", "per5Hour"]
];

/** Parse the usage business payload into the window the backend returned. */
export function parseUsage(business) {
	const data = businessData(business);
	if (!data) return undefined;
	for (const [cycle, prefix] of USAGE_WINDOWS) {
		const resetAt = isoOf(data[prefix + "ResetTime"]);
		const spent = finiteNumber(data[prefix + "UsedCredits"]);
		const limit = finiteNumber(data[prefix + "TotalCredits"]);
		// A mid-cycle upgrade can give this account a different limit from its tier.
		if (limit > 0 && spent >= 0 && spent <= limit) {
			return { cycle, ratio: spent / limit, resetAt, spent, limit };
		}
		const ratio = ratioOf(data[prefix + "Percentage"]);
		if (ratio !== undefined) return { cycle, ratio, resetAt, ...(limit > 0 && { limit }) };
	}
	return undefined;
}

/** Parse quota-config; pick the entry for `specCode`, else the first tier present. */
export function parseQuota(business, specCode) {
	const data = businessData(business);
	if (!data) return undefined;
	function limits(row) {
		const fiveHour = finiteNumber(row.five_hour ?? row.fiveHour);
		return { monthly: finiteNumber(row.monthly), weekly: finiteNumber(row.weekly),
			...(fiveHour !== undefined && { fiveHour }) };
	}
	const keys = [specCode, specCode?.toLowerCase(), specCode?.toUpperCase()].filter(Boolean);
	for (const key of keys) {
		const row = asObject(data[key]);
		if (row) return limits(row);
	}
	for (const value of Object.values(data)) {
		const row = asObject(value);
		if (!row) continue;
		const tier = limits(row);
		if (Object.values(tier).some(Number.isFinite)) return tier;
	}
	return undefined;
}

/** Parse BSS DescribeFrInstances into booster credit packs. */
export function parseAddons(flatData) {
	const items = Array.isArray(flatData?.Data) ? flatData.Data : [];
	const addons = [];
	for (const item of items) {
		const row = asObject(item);
		if (!row) continue;
		const status = typeof row.Status === "object" ? row.Status?.Code : row.Status;
		if (typeof status === "string" && status.toLowerCase() !== "valid") continue;
		const total = finiteNumber(row.InitCapacityBaseValue);
		const remaining = finiteNumber(row.CurrCapacityBaseValue ?? row.periodCapacityBaseValue);
		if (total === undefined && remaining === undefined) continue;
		addons.push({
			name: typeof row.CommodityName === "string" ? row.CommodityName
				: typeof row.TemplateName === "string" ? row.TemplateName
				: undefined,
			total,
			remaining,
			expireAt: isoOf(row.EndTime)
		});
	}
	return addons;
}

/**
 * Combine the parsed pieces into the flat snapshot the widget renders.
 * Any missing piece degrades a field, never the whole snapshot.
 */
export function assembleUsage({ subscription, usage, quota, addons }) {
	const specCode = subscription?.specCode;
	const tier = quota?.[usage?.cycle ?? "monthly"];
	const total = usage?.limit ?? tier;
	const ratio = usage?.ratio;
	const percent = percentOf(ratio);
	const used = ratio !== undefined && total !== undefined ? Math.round(total * ratio) : undefined;
	const remaining = used !== undefined && total !== undefined ? Math.max(0, total - used) : undefined;
	const packs = Array.isArray(addons) ? addons : [];
	const addonRemaining = packs.reduce((sum, pack) => sum + (pack.remaining ?? 0), 0);
	return {
		plan: specCode ? `Token Plan · ${specCode}` : "Token Plan",
		specCode,
		status: subscription?.status,
		remainingDays: subscription?.remainingDays,
		periodStart: subscription?.startAt,
		periodEnd: subscription?.endAt,
		autoRenew: subscription?.autoRenew,
		cycle: usage?.cycle,
		ratio,
		spent: usage?.spent,
		percent,
		total,
		used,
		remaining,
		resetAt: usage?.resetAt,
		addons: packs,
		addonRemaining: packs.length > 0 ? addonRemaining : undefined
	};
}
