import test from "node:test";
import assert from "node:assert/strict";
import { axisCeiling, beijingTime, creditPace, summarize } from "../../src/client/analytics.js";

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

test("plan pacing depends only on remaining credits and matching monthly dates", () => {
	const usage = { periodStart: "2026-03-01", periodEnd: "2026-03-31", resetAt: "2026-03-31",
		fetchedAt: Date.parse("2026-03-16"), remaining: 301, cycle: "monthly" };
	assert.deepEqual(creditPace(usage), { daily: 20, elapsed: 0.5 });
	assert.equal(creditPace({ ...usage, cycle: "weekly" }), null);
	assert.equal(creditPace({ ...usage, resetAt: "2026-03-20" }), null);
	assert.equal(creditPace({ ...usage, fetchedAt: Date.parse("2026-04-01") }), null);
	assert.equal(creditPace({ ...usage, fetchedAt: Date.parse("2026-03-30T18:00Z") }).daily, null);
});

test("the chart uses the host's UTC+8 boundaries and rescales individual series", () => {
	assert.equal(beijingTime(Date.parse("2026-02-28T16:00:00Z")), "2026-03-01T00:00");
	assert.equal(axisCeiling(0), 4);
	assert.equal(axisCeiling(3_500_000_000), 4_000_000_000);
	assert.equal(axisCeiling(13_310_100), 16_000_000);
});
