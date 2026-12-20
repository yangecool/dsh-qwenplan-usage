/** Personal-plan forecasting. Only the account counters measure billed consumption. */
import { createHash } from "node:crypto";
import { z } from "zod";
import { PlanError } from "./errors.js";
import { monthlyStart, sumCounts } from "../shared/usage-metrics.js";

const HOUR = 3600000;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const counters = ["total", "input", "cached", "output", "image_tokens", "web_search_count"];
const count = z.number().int().nonnegative();
const optional = count.nullable();
const point = z.object({
	at: count, spent: z.number().nonnegative(), total: count,
	input: optional, cached: optional, output: optional, image_tokens: optional, web_search_count: optional,
	mix: z.record(z.string(), count)
});

/** DSH retains one account and billing cycle, with at most one checkpoint per hour. */
export const forecastDomain = {
	name: "qwenplan_forecast", version: 1, tables: {},
	global: {
		schema: z.object({ owner: z.string(), scope: z.string(), points: z.array(point).max(24 * 7 + 2) }),
		initial: { owner: "", scope: "", points: [] }
	}
};

function delta(end, start, key) {
	if (end[key] == null || start[key] == null || end[key] < start[key]) return null;
	return end[key] - start[key];
}

function interval(start, end) {
	const result = {};
	for (const key of counters) result[key] = delta(end, start, key);
	return result;
}

// Compare rates per token. A missing optional series contributes no evidence.
function similarity(a, b) {
	const scores = [];
	for (const key of ["uncached", "output", "image_tokens", "web_search_count"]) {
		const share = row => {
			if (key !== "uncached") return row[key] == null ? null : row[key] / row.total;
			if (row.input == null || row.cached == null || row.input < row.cached) return null;
			return (row.input - row.cached) / row.total;
		};
		const left = share(a);
		const right = share(b);
		if (left == null || right == null || left + right === 0) continue;
		scores.push(2 * Math.min(left, right) / (left + right));
	}
	return scores.length ? scores.reduce((sum, s) => sum + s, 0) / scores.length : 1;
}

// Histogram overlap of DSH model × UTC+8 six-hour slots. Local requests can
// cover only part of a subscription, so the rest gets neutral weight.
function mixOverlap(a, b, totalA, totalB) {
	const size = mix => Object.values(mix).reduce((sum, n) => sum + n, 0);
	const left = size(a.mix);
	const right = size(b.mix);
	if (!left || !right) return 1;
	let overlap = 0;
	for (const [key, n] of Object.entries(a.mix)) overlap += Math.min(n / left, (b.mix[key] ?? 0) / right);
	const coverage = Math.min(1, left / totalA, right / totalB, totalA / left, totalB / right);
	return 1 - coverage * (1 - overlap);
}

/**
 * Shrink recent efficiency toward the whole-cycle rate with one day's
 * allowance of prior weight. Limit a single burst to one day of influence.
 * @param {object[]} points Chronological, matched cumulative totals.
 * @param {object} plan Current subscription counters.
 * @param {object} recent Last seven dates in the current cycle.
 * @returns {object|undefined} Observed rate and sample count when calibrated.
 */
function estimate(points, plan, recent) {
	const last = points.at(-1);
	if (!last?.spent || plan.fetchedAt - last.at > WEEK) return;
	const latestVolume = last.total - (points.at(-2)?.total ?? 0);
	const base = last.total / last.spent;
	const day = plan.total * DAY / (Date.parse(plan.periodEnd) - Date.parse(plan.periodStart));
	let weight = day;
	let tokens = base * day;
	let samples = 0;
	for (let i = 1; i < points.length; i++) {
		const a = points[i - 1];
		const b = points[i];
		const spent = b.spent - a.spent;
		const usage = interval(a, b);
		if (!(spent > 0 && usage.total > 0) || b.at - a.at > WEEK || plan.fetchedAt - b.at > WEEK) continue;
		const rate = usage.total / spent;
		const age = plan.fetchedAt - (a.at + b.at) / 2;
		const decay = 2 ** (-age / (3 * DAY));
		const match = mixOverlap(b, last, usage.total, latestVolume) *
			(recent.total > 0 ? similarity(usage, recent) : 1);
		// Asynchronous reporting can move a burst into an adjacent interval.
		// Downweight extreme rates symmetrically without assuming a price table.
		const reliability = 2 * Math.min(base, rate) / (base + rate);
		const w = Math.min(day, spent) * decay * (1 + match) / 2 * reliability;
		tokens += w * rate;
		weight += w;
		samples++;
	}
	return { perCredit: tokens / weight, base, samples, limit: plan.total, sampledAt: last.at };
}

function digest(value) {
	return createHash("sha256").update(value).digest("hex");
}

/**
 * Collect aggregate request counts and join simultaneous account snapshots.
 * @param {object} logger Host diagnostics for unavailable local storage.
 * @returns {object} Per-plugin observer, storage binding and forecast reader.
 */
export function createForecast(logger) {
	let state = forecastDomain.global.initial;
	const mix = new Map();
	let store;
	let changing = false;
	let active = false;
	function bind(handle) {
		active = false;
		mix.clear();
		state = handle?.get() ?? forecastDomain.global.initial;
		store = handle;
	}
	function status(grant) {
		const enabled = !!grant && !!state.owner && digest(grant) === state.owner;
		active = enabled && !changing;
		return { enabled, available: !!store };
	}
	// Only a successful explicit opt-in for this grant permits observation.
	async function configure(grant, enabled) {
		if (!store || changing) throw new PlanError("FORECAST_UNAVAILABLE");
		if (enabled && status(grant).enabled) return { enabled: true, available: true };
		changing = true;
		active = false;
		mix.clear();
		const initial = forecastDomain.global.initial;
		const next = enabled ? { ...initial, owner: digest(grant) } : initial;
		try {
			await store.set(next);
			state = next;
		} catch (error) {
			throw new PlanError("FORECAST_SAVE_FAILED");
		} finally {
			changing = false;
		}
		return status(grant);
	}
	async function clear() {
		active = false;
		mix.clear();
		if (!state.owner && !changing) return;
		try {
			await configure(null, false);
		} catch (error) {
			logger?.warn?.("Could not erase forecast data on sign-out.");
		}
	}
	function observe(_session, event) {
		if (!active || !state.points.length || event.type !== "assistant/message") return;
		if (event.time < state.points.at(-1).at || !Number.isFinite(event.time)) return;
		const { usage, message } = event.data;
		const source = message?.source;
		if (source?.provider !== "qwenai-cloud-cn" || !source.model || !usage) return;
		const total = usage.totalTokens ?? usage.inputTokens + usage.outputTokens +
			(usage.cacheReadTokens ?? 0) + (usage.cacheWriteTokens ?? 0);
		if (!Number.isSafeInteger(total) || total <= 0) return;
		const slot = Math.floor(((event.time / HOUR + 8) % 24) / 6);
		const key = slot + "/" + source.model;
		mix.set(key, (mix.get(key) ?? 0) + total);
	}
	async function sample(plan, history, grant) {
		if (changing || !status(grant).enabled) return;
		const start = monthlyStart(plan, plan?.fetchedAt);
		if (start == null || history.cycleStart !== start || !history.cycle?.length ||
			!Number.isFinite(plan.spent) || !(plan.total > 0 && plan.spent >= 0 && plan.spent <= plan.total)) return;
		const current = sumCounts(history.cycle, counters);
		if (current.total == null) return;
		const scope = digest(JSON.stringify([start, plan.periodEnd, plan.specCode, plan.total]));
		let points = state.scope === scope ? state.points : [];
		const last = points.at(-1);
		const at = history.fetchedAt;
		// Never pair a cached token reading with newer quota, or learn from
		// one-sided increments. Let the lagging counter catch up first.
		const paired = Math.abs(at - plan.fetchedAt) <= 2 * 60000;
		const advanced = !last || (at - last.at >= HOUR && current.total > last.total && plan.spent > last.spent);
		if (paired && advanced && (current.total > 0) === (plan.spent > 0)) {
			const next = { ...current, spent: plan.spent, at, mix: last ? Object.fromEntries(mix) : {} };
			points = points.filter(p => at - p.at <= WEEK).concat(next);
			mix.clear();
			state = { owner: state.owner, scope, points };
			try {
				await store.set(state);
			} catch (error) {
				logger?.warn?.("Forecast sample unavailable on disk. Retaining it in memory.");
			}
			if (changing || !active) return;
		}
		if (last && (plan.spent < last.spent || current.total < last.total || at < last.at)) return;
		return estimate(points, plan, sumCounts(history.cycle.slice(-7), counters));
	}
	return { bind, observe, sample, status, configure, clear };
}
