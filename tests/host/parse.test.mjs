// @ts-check
import test from "node:test";
import assert from "node:assert/strict";
import {
	asObject,
	assembleUsage,
	isoOf,
	parseAddons,
	parseQuota,
	parseSubscription,
	parseUsage,
	percentOf,
	ratioOf
} from "../../lib/host/parse.js";

test("ratioOf accepts ratios and percentages, clamps the range", () => {
	assert.equal(ratioOf(0.42), 0.42);
	assert.equal(ratioOf(42), 0.42);
	assert.equal(ratioOf(-1), undefined);
	assert.equal(ratioOf(2), 0.02);
	assert.equal(ratioOf(undefined), undefined);
});

test("percentOf keeps one decimal below 10%", () => {
	assert.equal(percentOf(0.42), 42);
	assert.equal(percentOf(0.0123), 1.2);
	assert.equal(percentOf(undefined), undefined);
});

test("isoOf accepts epoch millis, epoch seconds, and ISO strings", () => {
	const millis = Date.parse("2026-05-01T00:00:00.000Z");
	assert.equal(isoOf(millis), "2026-05-01T00:00:00.000Z");
	assert.equal(isoOf(millis / 1000), "2026-05-01T00:00:00.000Z");
	assert.equal(isoOf(String(millis)), "2026-05-01T00:00:00.000Z");
	assert.equal(isoOf(String(millis / 1000)), "2026-05-01T00:00:00.000Z");
	assert.equal(isoOf("2026-05-01T00:00:00.000Z"), "2026-05-01T00:00:00.000Z");
	assert.equal(isoOf(0), undefined);
	assert.equal(isoOf("not a date"), undefined);
});

test("parseSubscription reads the personal subscription envelope", () => {
	const parsed = parseSubscription({
		code: "SUCCESS",
		success: true,
		data: {
			status: "VALID",
			specCode: "standard",
			remainingDays: 12,
			startTime: Date.parse("2026-05-01T00:00:00.000Z"),
			endTime: Date.parse("2026-06-01T00:00:00.000Z"),
			autoRenewFlag: false,
			instanceCode: "inst-1"
		}
	});
	assert.equal(parsed.specCode, "standard");
	assert.equal(parsed.remainingDays, 12);
	assert.equal(parsed.autoRenew, false);
	assert.equal(parsed.startAt, "2026-05-01T00:00:00.000Z");
	assert.equal(parseSubscription({ code: "SUCCESS", success: true }), undefined);
	assert.equal(parseSubscription(undefined), undefined);
});

test("parseUsage picks the monthly window first, then weekly", () => {
	const monthly = parseUsage({ data: { per1MonthPercentage: 0.42, per1MonthResetTime: Date.parse("2026-06-01T00:00:00.000Z") } });
	assert.deepEqual(monthly, { cycle: "monthly", ratio: 0.42, resetAt: "2026-06-01T00:00:00.000Z" });
	const weekly = parseUsage({ data: { per1WeekPercentage: 90 } });
	assert.equal(weekly.cycle, "weekly");
	assert.equal(weekly.ratio, 0.9);
	assert.equal(parseUsage({ data: {} }), undefined);
});

test("parseQuota resolves the subscription's specCode, then any tier", () => {
	const business = { data: { pro: { monthly: 100 }, standard: { monthly: 25_000, weekly: 6_000 } } };
	assert.deepEqual(parseQuota(business, "standard"), { monthly: 25_000, weekly: 6_000 });
	assert.deepEqual(parseQuota(business, "unknown"), { monthly: 100, weekly: undefined });
	assert.equal(parseQuota({ data: {} }, "standard"), undefined);
});

test("five-hour counters never borrow a monthly Credit limit", () => {
	const usage = parseUsage({ data: { per5HourPercentage: .25 } });
	const quota = parseQuota({ data: { pro: { monthly: 100000, five_hour: "400" } } }, "pro");
	assert.equal(assembleUsage({ usage, quota }).remaining, 300);
	const unknown = assembleUsage({ usage, quota: { monthly: 100000 } });
	assert.equal(unknown.remaining, undefined);
	assert.equal(unknown.ratio, .25);
});

test("parseAddons keeps valid packs and drops malformed rows", () => {
	const addons = parseAddons({
		Data: [
			{ Status: { Code: "valid" }, InitCapacityBaseValue: "1000", CurrCapacityBaseValue: "400", EndTime: Date.parse("2026-07-01T00:00:00.000Z"), CommodityName: "boost" },
			{ Status: { Code: "invalid" }, InitCapacityBaseValue: "50", CurrCapacityBaseValue: "50" },
			{ Status: "valid", CurrCapacityBaseValue: "10" }
		]
	});
	assert.equal(addons.length, 2);
	assert.equal(addons[0].remaining, 400);
	assert.equal(addons[0].expireAt, "2026-07-01T00:00:00.000Z");
	assert.equal(addons[1].total, undefined);
	assert.deepEqual(parseAddons(undefined), []);
});

test("assembleUsage combines percent, totals, and boosters", () => {
	const snapshot = assembleUsage({
		subscription: { specCode: "standard", remainingDays: 12, autoRenew: true, endAt: "2026-06-01T00:00:00.000Z" },
		usage: { cycle: "monthly", ratio: 0.42, resetAt: "2026-06-01T00:00:00.000Z" },
		quota: { monthly: 25_000, weekly: 6_000 },
		addons: [{ remaining: 400, total: 1000 }]
	});
	assert.equal(snapshot.plan, "Token Plan · standard");
	assert.equal(snapshot.ratio, 0.42);
	assert.equal(snapshot.percent, 42);
	assert.equal(snapshot.used, 10_500);
	assert.equal(snapshot.remaining, 14_500);
	assert.equal(snapshot.total, 25_000);
	assert.equal(snapshot.addonRemaining, 400);
});

test("assembleUsage degrades missing pieces instead of throwing", () => {
	const snapshot = assembleUsage({ subscription: { specCode: "standard" } });
	assert.equal(snapshot.percent, undefined);
	assert.equal(snapshot.total, undefined);
	assert.equal(snapshot.addons.length, 0);
});

test("asObject parses JSON strings and rejects arrays", () => {
	assert.deepEqual(asObject('{"a":1}'), { a: 1 });
	assert.equal(asObject([1, 2]), undefined);
	assert.equal(asObject(null), undefined);
});

test("a partial upgrade uses account Credits before the nominal tier, including fractional debits", () => {
	const quota = { monthly: 200000 };
	const usage = parseUsage({ data: { per1MonthUsedCredits: "65432.625", per1MonthTotalCredits: "120000", per1MonthPercentage: 54.5 } });
	const plan = assembleUsage({ usage, quota });
	assert.equal(plan.total, 120000);
	assert.equal(plan.used, 65433);
	assert.equal(plan.remaining, 54567);
	assert.equal(plan.spent, 65432.625);
	assert.equal(plan.ratio, 65432.625 / 120000);
	const next = parseUsage({ data: { per1MonthUsedCredits: 0, per1MonthTotalCredits: 200000 } });
	assert.equal(assembleUsage({ usage: next, quota }).remaining, 200000);
	const legacy = parseUsage({ data: { per1MonthUsedCredits: false, per1MonthPercentage: 10 } });
	assert.equal(assembleUsage({ usage: legacy, quota }).remaining, 180000);
	assert.equal(parseUsage({ data: { per1MonthUsedCredits: -10, per1MonthTotalCredits: 200 } }), undefined);
});
