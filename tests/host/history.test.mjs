import test from "node:test";
import assert from "node:assert/strict";
import { HISTORY_API, historyRange, historySeries, loadHistory, parseHistory } from "../../lib/host/history.js";
import { createSession } from "../../lib/host/session.js";
import { createUsageClient } from "../../lib/host/api.js";
import { memoryCredentials } from "../../scripts/test-upstream.mjs";

const DAY = 86400000;
const now = Date.parse("2026-03-02T04:05:12+08:00");
const today = Date.parse("2026-03-02T00:00:00+08:00");
const plan = {
	cycle: "monthly",
	periodStart: "2026-01-31T09:05:41+08:00",
	periodEnd: "2026-03-03T00:00:00+08:00"
};
function series(type, values, unit = "tokens", step = 3600) {
	return {
		aggMethod: "sum", labels: { usage_type: type, unit }, step,
		points: values.map((value, i) => ({ value, timestamp: today + (i + 1) * step * 1000 }))
	};
}

test("query scopes are fixed UTC+8 calendar buckets, including the current partial bucket", () => {
	assert.deepEqual(historyRange(null, now), { startTime: today - 13 * DAY, endTime: today + DAY, step: 86400 });
	assert.equal(historyRange("2026-03-01", now).step, 3600);
	assert.deepEqual(historyRange("2026-03-02", now, "04"), {
		startTime: today + 4 * 3600000, endTime: today + 5 * 3600000, step: 60
	});
	for (const [date, hour] of [["2026-02-30"], ["2026-03-03"], ["2026-01-01"], ["2026-03-02", "05"],
		["2026-03-01", "24"], [null, "01"]]) {
		assert.throws(() => historyRange(date, now, hour), { code: "INVALID_DAY" });
	}
});

test("timestamps close the interval, metrics stay independent, empty buckets are not zeros", () => {
	const rows = parseHistory([
		series("total_tokens", [80, 0, null, "12", 3, 15]),
		series("input_tokens", [65]), series("output_tokens", [15]), series("cached_tokens", [43]),
		series("image_tokens", [5, 2]), series("image_tokens", [8]), series("video_tokens", [9]),
		series("characters", [10], "characters"), series("duration", [2200], "ms"),
		series("web_search_count", [1], "工具调用次数"), series("total_tokens", [10], "credits"),
		series("internal_id", [100]), { ...series("total_tokens", [400]), aggMethod: "max" }
	], historyRange("2026-03-02", now), now).rows;
	assert.deepEqual(rows[0], { at: today, total: 80, input: 65, output: 15, cached: 43,
		image_tokens: 13, video_tokens: 9, characters: 10, duration: 2.2, web_search_count: 1 });
	assert.deepEqual(rows.map(r => r.total), [80, 0, null, 12, 3]);
	const minutes = parseHistory([series("total_tokens", [12, 0, 1], "tokens", 60)],
		historyRange("2026-03-02", now, "00"), today + 5 * 60000);
	assert.deepEqual(minutes.rows.map(r => r.total), [12, 0, 1]);
});

test("unsafe counts and malformed intervals cannot silently change a total", () => {
	const range = historyRange("2026-03-02", now);
	for (const x of [-1, Number.MAX_SAFE_INTEGER + 1, 1.5, "not a count"]) {
		assert.throws(() => parseHistory([series("total_tokens", [x])], range, now), { code: "HISTORY_INVALID" });
	}
	assert.throws(() => parseHistory([series("total_tokens", [3], "tokens", 3601)], range, now),
		{ code: "HISTORY_INVALID" });
});

test("account flat gateway carries reqDTO, returns only normalized counters", async t => {
	t.mock.method(Date, "now", () => now);
	const upstream = t.mock.method(globalThis, "fetch", async (url, init) => {
		assert.equal(url, "https://cli.example/data/v2/api.json");
		assert.equal(init.headers.authorization, "Bearer account-test");
		assert.equal(init.headers["user-agent"], "qianwen-cli/1.15.0");
		const { params, product, action } = JSON.parse(init.body);
		assert.equal(product, "sfm_bailian");
		assert.equal(action, "BroadScopeAspnGateway");
		assert.equal(params.Api, HISTORY_API);
		const { reqDTO, cornerstoneParam } = JSON.parse(params.Data);
		assert.deepEqual(reqDTO, { ...range, productMode: "TokenPlanPersonal",
			metricFilters: [{ aggMethod: "sum", metricName: "model_usage" }] });
		assert.equal(cornerstoneParam.domain, "cli.example");
		return Response.json({ code: "200", data: { DataV2: { ret: ["SUCCESS::ok"], api: HISTORY_API,
			data: { success: true, data: { originData: [series("total_tokens", [80])], userId: "private" } } } } });
	});
	const range = historyRange("2026-03-02", now);
	const client = createUsageClient({ apiUrl: "https://cli.example", userAgent: "qianwen-cli/1.15.0", timeoutMs: 2000 });
	const data = await client.history("account-test", range);
	assert.equal(data.rows[0].total, 80);
	assert.doesNotMatch(JSON.stringify(data), /private|account-test/);
	assert.equal(upstream.mock.callCount(), 1);
});

test("signed downloads are limited to HTTPS OSS without gateway credentials or redirects", async t => {
	const dataDownloadUrl = "https://usage.oss-cn-beijing.aliyuncs.com/export?signature=private";
	const download = t.mock.method(globalThis, "fetch", async (url, init) => {
		assert.equal(url.href, dataDownloadUrl);
		assert.equal(init.redirect, "error");
		assert.equal(init.headers, undefined);
		assert.equal(init.credentials, "omit");
		return Response.json([]);
	});
	assert.deepEqual(await historySeries({ data: { dataDownloadUrl } }, 1000), []);
	for (const url of ["http://usage.oss-cn-beijing.aliyuncs.com/file", "https://example.test/file",
		"https://usage.oss-cn-beijing.aliyuncs.com.invalid/", "https://name@oss-cn-beijing.aliyuncs.com/"]) {
		await assert.rejects(historySeries({ dataDownloadUrl: url }, 1000), { code: "HISTORY_INVALID" });
	}
	assert.equal(download.mock.callCount(), 1);
	download.mock.mockImplementation(() => { throw new Error(dataDownloadUrl); });
	await assert.rejects(historySeries({ dataDownloadUrl }, 1000), e =>
		e.code === "HISTORY_DOWNLOAD" && !e.message.includes("private"));
	for (const bad of [{ ret: ["FAIL::oops"] }, { success: false }, { api: "another" }, { unknown: true }]) {
		await assert.rejects(historySeries(bad, 1000), { code: "HISTORY_INVALID" });
	}
});

test("a monthly plan is split without overlap, first day uses the activation minute even when drilling down", async () => {
	const calls = [];
	async function fetchRange(range) {
		calls.push(range);
		assert.ok(range.endTime - range.startTime <= 14 * DAY);
		const rows = [];
		for (let at = range.startTime; at < range.endTime; at += range.step * 1000) {
			rows.push({ at, total: 1 });
		}
		return { rows, step: range.step };
	}
	const { rows, cycle } = await loadHistory({}, now, plan, fetchRange);
	assert.equal(rows.length, 14);
	assert.equal(cycle.length, 31);
	assert.equal(calls.length, 4);
	assert.equal(cycle[0].total, 14 * 60 + 55);
	for (let i = 1; i < cycle.length; i++) assert.equal(cycle[i].at, cycle[i - 1].at + DAY);
	const query = { day: "2026-01-31", cycle: true };
	const hours = await loadHistory(query, now, plan, fetchRange);
	assert.equal(hours.rows[0].total, 55);
	const minutes = await loadHistory({ ...query, hour: "09" }, now, plan, fetchRange);
	assert.equal(minutes.rows.length, 55);
	const fallback = await loadHistory({}, now, plan, async range => {
		if (range.step === 60) throw new Error("offline");
		return fetchRange(range);
	});
	assert.equal(fallback.rows.length, 14);
	assert.equal(fallback.cycle, undefined);
});

test("history after a hot reload shares the pending quota lookup with status", async () => {
	const credentials = memoryCredentials({ accessToken: "alpha", user: {} });
	let lookups = 0;
	const quota = Promise.withResolvers();
	const usage = {
		async fetch() {
			lookups++;
			return quota.promise;
		},
		async history(token, range) {
			return parseHistory([], range, now);
		}
	};
	const session = createSession({ config: { cacheMs: 60000 }, usage, credentials, now: () => now });
	const pending = Promise.all([session.history(), session.status(true)]);
	await new Promise(resolve => setImmediate(resolve));
	quota.resolve(plan);
	const [result] = await pending;
	assert.equal(lookups, 1);
	assert.equal(result.cycleStart, Date.parse(plan.periodStart));
	assert.equal(result.cycle.length, 31);
	assert.equal(result.rows.length, 14);
});

test("a quota outage on cold load still allows recent history", async () => {
	const credentials = memoryCredentials({ accessToken: "alpha", user: {} });
	const usage = {
		async fetch() { throw new Error("offline"); },
		async history(token, range) { return parseHistory([], range, now); }
	};
	const session = createSession({ config: { cacheMs: 60000 }, usage, credentials, now: () => now });
	const result = await session.history();
	assert.equal(result.rows.length, 14);
	assert.equal(result.cycle, undefined);
});

test("history coalesces requests per grant and never deauthorizes on telemetry errors", async () => {
	let calls = 0;
	let fail = false;
	const credentials = memoryCredentials({ accessToken: "alpha", user: {} });
	const usage = {
		fetch: async () => ({ subscribed: true, percent: 21 }),
		async history() {
			calls++;
			if (fail) throw new Error("https://example.test/private");
			return { rows: [], step: 86400 };
		},
		invalidate() {}
	};
	const session = createSession({ config: { cacheMs: 60000 }, usage, credentials, now: () => now });
	await session.status();
	assert.equal(calls, 0);
	await Promise.all([session.history(), session.history()]);
	await session.history();
	assert.equal(calls, 1);
	await session.history({}, true);
	assert.equal(calls, 2);
	await credentials.write({ accessToken: "beta", user: {} });
	await session.history();
	assert.equal(calls, 3);
	fail = true;
	await assert.rejects(session.history({}, true), e => e.code === "HISTORY_UNAVAILABLE" && !e.message.includes("private"));
	assert.equal((await session.status()).usage.percent, 21);
	await session.signOut();
	await assert.rejects(session.history(), { code: "SIGN_IN_REQUIRED" });
});
