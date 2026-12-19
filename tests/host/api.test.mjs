// @ts-check
import test from "node:test";
import assert from "node:assert/strict";
import { createUsageClient } from "../../lib/host/api.js";
import { startUpstream } from "../../scripts/test-upstream.mjs";

const UA = "qianwen-cli/1.15.0";

function configFor(upstream) {
	return {
		authUrl: upstream.url,
		apiUrl: upstream.url,
		csDataUrl: upstream.url,
		region: "cn-beijing",
		commodityCode: "sfm_tokenplansolo_public_cn",
		addonCode: "sfm_tokenplanteamsaddon_dp_cn",
		cacheMs: 60_000,
		pollMs: 15_000,
		timeoutMs: 2_000,
		userAgent: UA
	};
}

test("fetch assembles a personal snapshot", async () => {
	const upstream = await startUpstream();
	try {
		const usage = createUsageClient(configFor(upstream));
		const snapshot = await usage.fetch("account-token-1");
		assert.equal(snapshot.subscribed, true);
		assert.equal(snapshot.percent, 42);
		assert.equal(snapshot.total, 25_000);
		assert.equal(snapshot.remaining, 14_500);
		assert.equal(snapshot.addonRemaining, 400);
		assert.equal(snapshot.plan, "Token Plan · standard");
	} finally {
		await upstream.close();
	}
});

test("cs-data calls carry the derived token and the documented envelope", async () => {
	const upstream = await startUpstream();
	try {
		const usage = createUsageClient(configFor(upstream));
		await usage.fetch("account-token-1");
		const call = upstream.calls.find((entry) => entry.path === "/cli/api.json");
		assert.ok(call, "a cs-data call happened");
		assert.match(call.search, /action=BroadScopeAspnGateway/);
		assert.match(call.search, /product=sfm_bailian/);
		assert.match(call.search, /api=zeldaHttp/);
		assert.equal(call.headers.authorization, "Bearer derived-token-1");
		assert.equal(call.headers["content-type"], "application/x-www-form-urlencoded");
		assert.equal(call.headers["user-agent"], UA);
		const form = new URLSearchParams(call.body);
		assert.equal(form.get("region"), "cn-beijing");
		const params = JSON.parse(form.get("params") ?? "{}");
		assert.equal(params.V, "1.0");
		assert.equal(params.Data.cornerstoneParam.switchUserType, 3);
		assert.equal(params.Data.cornerstoneParam.consoleSite, "QIANWENAI");
	} finally {
		await upstream.close();
	}
});

test("a rejected derived token is re-issued once", async () => {
	const upstream = await startUpstream({ csDataAuthFailures: 3 });
	try {
		const usage = createUsageClient(configFor(upstream));
		const snapshot = await usage.fetch("account-token-1");
		assert.equal(snapshot.percent, 42);
		const derivedCalls = upstream.calls.filter((entry) => entry.body.includes("GenerateCLIAccessToken"));
		assert.equal(derivedCalls.length, 2);
	} finally {
		await upstream.close();
	}
});

test("a refused cold-start exchange is retried once", async () => {
	const upstream = await startUpstream({ derivedFailures: 1 });
	try {
		const usage = createUsageClient(configFor(upstream));
		const snapshot = await usage.fetch("account-token-1");
		assert.equal(snapshot.percent, 42);
	} finally {
		await upstream.close();
	}
});

test("a persistently rejected session surfaces SIGN_IN_REQUIRED", async () => {
	const upstream = await startUpstream({ csDataAuthFailures: 6 });
	try {
		const usage = createUsageClient(configFor(upstream));
		await assert.rejects(usage.fetch("account-token-1"), (error) => error.code === "SIGN_IN_REQUIRED");
	} finally {
		await upstream.close();
	}
});

test("a non-SUCCESS ret code becomes UPSTREAM_<code>", async () => {
	const upstream = await startUpstream({ retFailure: "FAIL::nope" });
	try {
		const usage = createUsageClient(configFor(upstream));
		await assert.rejects(usage.fetch("account-token-1"), (error) => error.code === "UPSTREAM_FAIL");
	} finally {
		await upstream.close();
	}
});

test("booster failures degrade to no addons", async () => {
	const upstream = await startUpstream({ addonsFail: true });
	try {
		const usage = createUsageClient(configFor(upstream));
		const snapshot = await usage.fetch("account-token-1");
		assert.equal(snapshot.addonRemaining, undefined);
		assert.equal(snapshot.percent, 42);
	} finally {
		await upstream.close();
	}
});

test("an account without a subscription reports subscribed:false", async () => {
	const upstream = await startUpstream({ noSubscription: true });
	try {
		const usage = createUsageClient(configFor(upstream));
		const snapshot = await usage.fetch("account-token-1");
		assert.equal(snapshot.subscribed, false);
		assert.equal(snapshot.plan, "Token Plan");
	} finally {
		await upstream.close();
	}
});