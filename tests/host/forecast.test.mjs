import test from "node:test";
import assert from "node:assert/strict";
import { createForecast, forecastDomain } from "../../lib/host/forecast.js";
import { createSession } from "../../lib/host/session.js";
import { memoryCredentials } from "../../scripts/test-upstream.mjs";

const hour = 3600000;
const start = Date.parse("2026-04-01T00:00:00+08:00");
const grant = "private-test-grant";

function fixture() {
	let value = forecastDomain.global.initial;
	const store = {
		get: () => value,
		async set(next) { value = forecastDomain.global.schema.parse(next); }
	};
	const f = createForecast();
	f.bind(store);
	return { f, store };
}

function sample(f, hours, spent, total, overrides = {}, offset = 0, counters = {}) {
	const plan = { periodStart: new Date(start).toISOString(), periodEnd: "2026-05-01T00:00:00+08:00",
		cycle: "monthly", specCode: "pro", total: 120000, spent, fetchedAt: start + hours * hour, ...overrides };
	return f.sample(plan, { cycleStart: Date.parse(plan.periodStart), cycle: [{ total, ...counters }],
		fetchedAt: plan.fetchedAt + offset }, grant);
}

function event(model, totalTokens, time = start + hour, provider = "qwenai-cloud-cn") {
	return Object.freeze({ type: "assistant/message", time, data: Object.freeze({
		message: Object.freeze({ source: { model, provider }, content: "private text" }),
		usage: Object.freeze({ totalTokens })
	}) });
}

test("no collection before consent, no content in checkpoints, no samples after withdrawal", async () => {
	const { f, store } = fixture();
	assert.equal(f.status(grant).enabled, false);
	f.observe(null, event("disabled", 3));
	assert.equal(await sample(f, 0, 10, 1000), undefined);
	assert.equal(store.get().points.length, 0);
	await f.configure(grant, true);
	assert.equal((await sample(f, 0, 10, 1000)).samples, 0);
	f.observe(null, event("alpha", 11));
	f.observe(null, event("external", 7, start, "other"));
	f.observe(null, { type: "assistant/delta", data: {} });
	f.observe(null, event("alpha", 9));
	f.observe(null, event("beta", 4, start + 7 * hour));
	f.observe(null, event("negative", -1));
	const estimate = await sample(f, 8, 11, 1024);
	assert.equal(estimate.samples, 1);
	assert.equal(store.get().points.length, 2);
	assert.deepEqual(store.get().points[1].mix, { "0/alpha": 20, "1/beta": 4 });
	assert.doesNotMatch(JSON.stringify(store.get()), /private|disabled|external/);
	const restored = createForecast();
	restored.bind(store);
	assert.equal(restored.status("another account").enabled, false);
	assert.equal(restored.status(grant).enabled, true);
	assert.equal((await sample(restored, 8, 11, 1024)).samples, 1);
	await restored.configure(grant, false);
	restored.observe(null, event("after", 15));
	assert.equal(await sample(restored, 10, 20, 4000), undefined);
	assert.deepEqual(store.get(), forecastDomain.global.initial);
});

test("one-sided updates, cached counter skew, duplicates and gaps cannot create extra checkpoints", async () => {
	const { f, store } = fixture();
	await f.configure(grant, true);
	await sample(f, 0, 10, 1000);
	await sample(f, .9, 12, 1300);
	await sample(f, 1, 15, 1000);
	await sample(f, 2, 10, 1400);
	await sample(f, 3, 16, 1500, {}, -121000);
	await sample(f, 4, 16, null);
	await sample(f, 4, 16, 1500, { cycle: "weekly" });
	await sample(f, 4, 16, 1500, { resetAt: "2026-04-28" });
	await sample(f, 4, 16, 1500, { spent: undefined });
	assert.equal(store.get().points.length, 1);
	const result = await sample(f, 5, 20, 3000);
	assert.ok(result.perCredit > 150 && result.perCredit < 200);
	assert.equal((await sample(f, 5, 20, 3000)).samples, 1);
	assert.equal(await sample(f, 6, 19, 2999), undefined);
	assert.equal((await sample(f, 180, 40, 5000)).samples, 0);
	assert.equal(store.get().points.length, 1);
});

test("model and time overlap favor comparable intervals without adding DSH counts to the account", async () => {
	async function run(model, slot, volume) {
		const { f } = fixture();
		await f.configure(grant, true);
		await sample(f, 0, 10000, 1000000);
		f.observe(null, event(model, volume, slot));
		await sample(f, 7, 14000, 1800000);
		f.observe(null, event("alpha", 400000, start + 8 * hour));
		return sample(f, 8, 18000, 2200000);
	}
	const matched = await run("alpha", start + 6 * hour, 800000);
	const otherModel = await run("beta", start + 6 * hour, 800000);
	const otherTime = await run("alpha", start, 800000);
	const lowCoverage = await run("beta", start + 6 * hour, 1);
	assert.equal(matched.base, 2200000 / 18000);
	assert.ok(matched.perCredit > otherModel.perCredit);
	assert.equal(otherModel.perCredit, otherTime.perCredit);
	assert.ok(lowCoverage.perCredit > otherModel.perCredit);
});

test("a limit change or a new full billing period restarts calibration without losing consent", async () => {
	const { f, store } = fixture();
	await f.configure(grant, true);
	await sample(f, 0, 1, 10);
	await sample(f, 1, 2, 100);
	const upgraded = await sample(f, 2, 3, 200, { total: 200000 });
	assert.equal(upgraded.samples, 0);
	assert.equal(upgraded.limit, 200000);
	const next = { periodStart: "2026-05-01T00:00:00+08:00", periodEnd: "2026-06-01T00:00:00+08:00", total: 200000 };
	assert.equal(await sample(f, 720, 0, 0, next), undefined);
	assert.equal(store.get().points.length, 1);
	assert.equal((await sample(f, 721, 4, 80, next)).perCredit, 20);
	assert.equal(f.status(grant).enabled, true);
});

test("persistence failures do not enable sampling or fail the history query", async () => {
	const { f, store } = fixture();
	const save = store.set;
	store.set = async () => { throw new Error("disk full"); };
	await assert.rejects(f.configure(grant, true), { code: "FORECAST_SAVE_FAILED" });
	assert.equal(f.status(grant).enabled, false);
	store.set = save;
	await f.configure(grant, true);
	store.set = async () => { throw new Error("disk full"); };
	assert.equal((await sample(f, 1, 2, 100)).perCredit, 50);
	store.set = save;
	await f.clear();
	assert.equal(f.status(grant).enabled, false);
	f.bind(undefined);
	await assert.rejects(f.configure(grant, true), { code: "FORECAST_UNAVAILABLE" });
});

test("a ready session owns consent and sign-out clears the stored calibration", async () => {
	const { f, store } = fixture();
	const credentials = memoryCredentials({ accessToken: grant, user: {} });
	const session = createSession({ config: { cacheMs: 60000 }, forecast: f, credentials,
		usage: { fetch: async () => ({ subscribed: true }), invalidate() {} } });
	assert.equal((await session.configureForecast(true)).forecast.enabled, true);
	assert.equal((await session.status()).forecast.enabled, true);
	await sample(f, 0, 1, 10);
	await session.signOut();
	assert.deepEqual(store.get(), forecastDomain.global.initial);
	await assert.rejects(session.configureForecast(true), { code: "SIGN_IN_REQUIRED" });
});
