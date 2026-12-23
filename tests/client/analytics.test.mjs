import test from "node:test";
import assert from "node:assert/strict";
import { axisCeiling, beijingTime, creditPace, summarize, tokenBudget } from "../../src/client/analytics.js";

test("totals preserve real zeroes and overlapping counters never inflate tokens", () => {
	const data = summarize([
		{ total: 500, input: 490, cached: 400, output: 10, image_tokens: 10, web_search_count: 2 },
		{ total: 100, input: 100, cached: 25, output: 0, image_tokens: 5 }
	]);
	assert.deepEqual(data, { total: 600, input: 590, cached: 425, output: 10,
		image_tokens: 15, web_search_count: 2, partial: ["web_search_count"] });
	assert.equal(summarize([{ total: 30 }, { total: null }]).total, null);
	assert.equal(summarize([{ total: 0 }]).total, 0);
});

test("plan progress depends only on matching monthly dates", () => {
	const usage = { periodStart: "2026-03-01", periodEnd: "2026-03-31", resetAt: "2026-03-31",
		fetchedAt: Date.parse("2026-03-16"), remaining: 301, cycle: "monthly" };
	assert.equal(creditPace(usage), 0.5);
	assert.equal(creditPace({ ...usage, cycle: "weekly" }), null);
	assert.equal(creditPace({ ...usage, resetAt: "2026-03-20" }), null);
	assert.equal(creditPace({ ...usage, fetchedAt: Date.parse("2026-04-01") }), null);
	assert.equal(creditPace({ ...usage, fetchedAt: Date.parse(usage.periodStart) }), 0);
});

test("the chart uses the host's UTC+8 boundaries and rescales individual series", () => {
	assert.equal(beijingTime(Date.parse("2026-02-28T16:00:00Z")), "2026-03-01T00:00");
	assert.equal(axisCeiling(0), 4);
	assert.equal(axisCeiling(3_500_000_000), 4_000_000_000);
	assert.equal(axisCeiling(13_310_100), 16_000_000);
});

const period = { cycle: "monthly", periodStart: "2026-03-01", periodEnd: "2026-04-01",
	fetchedAt: Date.parse("2026-03-21"), total: 120000, spent: 65432.625, addonRemaining: 100000 };
const history = { cycleStart: Date.parse(period.periodStart), cycle: [{ total: 1234567890, cached: 1000000000 }] };

test("the whole cycle uses precise account spending even when a different chart range is selected", () => {
	const basic = tokenBudget(period, { ...history, rows: [{ total: 1 }] });
	assert.equal(basic.remaining, Math.floor(1234567890 * (period.total - period.spent) / period.spent));
	assert.equal(basic.used + basic.remaining, Math.floor(1234567890 * period.total / period.spent));
	assert.equal(tokenBudget({ ...period, spent: 120000 }, history).remaining, 0);
	assert.equal(tokenBudget({ ...period, spent: undefined, ratio: .5 }, history).remaining, basic.used);
	const adjusted = { ...history, estimate: { samples: 3, limit: period.total, base: basic.base, perCredit: 80000 } };
	assert.equal(tokenBudget(period, adjusted).remaining, basic.remaining);
	assert.equal(tokenBudget(period, adjusted, true).baseline, basic.remaining);
	assert.equal(tokenBudget(period, adjusted, true).remaining, Math.floor(80000 * (period.total - period.spent)));
	assert.equal(tokenBudget({ ...period, total: 200000 }, adjusted, true).samples, 0);
});

test("a missing window, no spending or stale history gives the card a reason instead of hiding it", () => {
	assert.equal(tokenBudget({ ...period, cycle: "weekly" }, history).reason, "noWindow");
	assert.equal(tokenBudget({ ...period, spent: 0 }, history).reason, "noSpend");
	assert.equal(tokenBudget({ ...period, spent: undefined }, history).reason, "noQuota");
	assert.equal(tokenBudget({ ...period, spent: .0001 }, history).remaining, null);
	assert.equal(tokenBudget(period, { ...history, failed: true }).remaining, null);
	for (const data of [{}, { ...history, cycleStart: 0 }, { ...history, cycle: [{ total: null }] }]) {
		assert.equal(tokenBudget(period, data).reason, "noHistory");
		assert.equal(tokenBudget(period, data).used, null);
		assert.equal(tokenBudget(period, data).remaining, null);
	}
	assert.equal(tokenBudget(period, { ...history, cycle: [{ total: 0 }] }).used, 0);
});

test("only reported totals contribute to a rough estimate, never to calibration", () => {
	const usage = { ...period, spent: 30000 };
	const partial = tokenBudget(usage, {
		...history, cycle: [{ total: 100 }, { total: null }, { total: null, reportedTotal: 50 }],
		estimate: { limit: usage.total, perCredit: 42, samples: 8 }
	}, true);
	assert.equal(partial.partial, true);
	assert.equal(partial.used, 150);
	assert.equal(partial.remaining, 450);
	assert.equal(partial.samples, 0);
	const recent = tokenBudget(usage, { cycleStart: history.cycleStart,
		rows: [{ at: history.cycleStart - 1, total: 999 }, { at: history.cycleStart + 1, total: 10 }] });
	assert.equal(recent.partial, true);
	assert.equal(recent.remaining, 30);
});

test("a known quota percentage works without inventing a Credit limit", () => {
	const usage = { ...period, spent: undefined, total: undefined, ratio: .25 };
	const result = tokenBudget(usage, history);
	assert.equal(result.perCredit, null);
	assert.equal(result.remaining, result.used * 3);
	assert.equal(tokenBudget({ ...usage, ratio: 1 }, history).remaining, 0);
	assert.equal(tokenBudget({ ...usage, ratio: 1.01 }, history).remaining, null);
});
