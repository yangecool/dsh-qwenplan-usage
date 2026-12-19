// @ts-check
import test from "node:test";
import assert from "node:assert/strict";
import { createSession } from "../../lib/host/session.js";
import { createUsageClient } from "../../lib/host/api.js";
import { memoryCredentials, startUpstream, waitFor } from "../../scripts/test-upstream.mjs";

const UA = "qianwen-cli/1.15.0";

function configFor(upstream, overrides = {}) {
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
		userAgent: UA,
		...overrides
	};
}

function build(upstream, credentials, overrides) {
	const config = configFor(upstream, overrides);
	const usage = createUsageClient(config);
	const session = createSession({
		config,
		credentials,
		usage,
		sleep: (ms) => new Promise((resolve) => setTimeout(resolve, Math.min(ms, 5)))
	});
	return { session, usage, config };
}

test("a fresh install is unauthorized and needs no network", async () => {
	const upstream = await startUpstream();
	try {
		const credentials = memoryCredentials();
		const { session } = build(upstream, credentials);
		const status = await session.status();
		assert.equal(status.auth.state, "unauthorized");
		assert.equal(status.usage, null);
		assert.equal(upstream.calls.length, 0);
	} finally {
		await upstream.close();
	}
});

test("connect returns a URL, then the flow completes and stores the token", async () => {
	const upstream = await startUpstream();
	try {
		const credentials = memoryCredentials();
		const { session } = build(upstream, credentials);
		const started = await session.connect();
		assert.equal(started.auth.state, "authorizing");
		assert.match(started.auth.verificationUrl, /example\.test/);
		assert.ok(await waitFor(async () => (await session.status()).auth.state === "ready"));

		const record = credentials.peek();
		assert.equal(record.accessToken, "account-token-1");
		assert.equal(record.user.aliyunId, "aliyun-user-1");
		assert.ok(typeof record.clientId === "string" && record.clientId.length === 36);

		const status = await session.status();
		assert.equal(status.usage.percent, 42);
		assert.equal(status.usage.remaining, 14_500);
	} finally {
		await upstream.close();
	}
});

test("the quota cache is reused until a forced refresh", async () => {
	const upstream = await startUpstream();
	try {
		const credentials = memoryCredentials();
		const { session } = build(upstream, credentials);
		await session.connect();
		assert.ok(await waitFor(async () => (await session.status()).auth.state === "ready"));
		const csDataCalls = () => upstream.calls.filter((entry) => entry.path === "/cli/api.json").length;
		const baseline = csDataCalls();
		await session.status();
		assert.equal(csDataCalls(), baseline);
		await session.status(true);
		assert.ok(csDataCalls() > baseline);
	} finally {
		await upstream.close();
	}
});

test("a denied authorization returns to unauthorized with a reason", async () => {
	const upstream = await startUpstream({ tokenStatuses: ["access_denied"] });
	try {
		const credentials = memoryCredentials();
		const { session } = build(upstream, credentials);
		await session.connect();
		assert.ok(await waitFor(async () => (await session.status()).auth.state === "unauthorized"));
		const status = await session.status();
		assert.equal(status.auth.error, "authorization denied");
		assert.equal(credentials.peek().accessToken, undefined);
	} finally {
		await upstream.close();
	}
});

test("an expired device code lands in unauthorized", async () => {
	const upstream = await startUpstream({ expiresIn: 0 });
	try {
		const credentials = memoryCredentials();
		const { session } = build(upstream, credentials);
		await session.connect();
		assert.ok(await waitFor(async () => (await session.status()).auth.state === "unauthorized"));
		assert.equal((await session.status()).auth.error, "authorization expired");
	} finally {
		await upstream.close();
	}
});

test("cancel stops a pending authorization", async () => {
	const upstream = await startUpstream({ tokenStatuses: ["authorization_pending"] });
	try {
		const credentials = memoryCredentials();
		const { session } = build(upstream, credentials);
		await session.connect();
		const cancelled = session.cancel();
		assert.equal(cancelled.auth.state, "unauthorized");
		assert.equal((await session.status()).auth.state, "unauthorized");
	} finally {
		await upstream.close();
	}
});

test("sign-out clears the token but keeps the device identity", async () => {
	const upstream = await startUpstream();
	try {
		const credentials = memoryCredentials();
		const { session } = build(upstream, credentials);
		await session.connect();
		assert.ok(await waitFor(async () => (await session.status()).auth.state === "ready"));
		const clientId = credentials.peek().clientId;
		const signedOut = await session.signOut();
		assert.equal(signedOut.auth.state, "unauthorized");
		assert.deepEqual(credentials.peek(), { clientId });
		assert.equal((await session.status()).auth.state, "unauthorized");
	} finally {
		await upstream.close();
	}
});

test("a token past its stored expiry is still used while the account accepts it", async () => {
	const upstream = await startUpstream();
	try {
		const credentials = memoryCredentials({
			clientId: "client-1",
			accessToken: "account-token-1",
			expireAt: new Date(Date.now() - 60_000).toISOString()
		});
		const { session } = build(upstream, credentials);
		const status = await session.status();
		assert.equal(status.auth.state, "ready");
		assert.equal(status.usage.percent, 42);
		assert.ok(upstream.calls.length > 0);
	} finally {
		await upstream.close();
	}
});

test("a token the account endpoint also rejects signs out", async () => {
	const upstream = await startUpstream({ csDataAuthFailures: 6, accountAuthFailures: 6 });
	try {
		const credentials = memoryCredentials({
			clientId: "client-1",
			accessToken: "account-token-1",
			expireAt: new Date(Date.now() + 30 * 86_400_000).toISOString()
		});
		const { session } = build(upstream, credentials);
		const status = await session.status();
		assert.equal(status.auth.state, "unauthorized");
		assert.equal(status.usage.error, "SIGN_IN_REQUIRED");
		assert.equal(credentials.peek().accessToken, undefined);
	} finally {
		await upstream.close();
	}
});

test("a momentary gateway refusal keeps the stored grant", async () => {
	const upstream = await startUpstream({ csDataAuthFailures: 6 });
	try {
		const credentials = memoryCredentials({
			clientId: "client-1",
			accessToken: "account-token-1",
			expireAt: new Date(Date.now() + 30 * 86_400_000).toISOString()
		});
		const { session } = build(upstream, credentials);
		const status = await session.status();
		assert.equal(status.auth.state, "ready");
		assert.equal(status.usage.error, "UPSTREAM_RETRY");
		assert.equal(credentials.peek().accessToken, "account-token-1");
	} finally {
		await upstream.close();
	}
});

test("a failed refresh preserves only the same grant's ring percentage", async () => {
	const credentials = memoryCredentials({ accessToken: "first", user: { id: "1" } });
	let fail = false;
	const session = createSession({
		config: { cacheMs: 60_000 },
		credentials,
		usage: {
			invalidate() {},
			async fetch() {
				if (fail) throw new Error("offline");
				return { percent: 57 };
			}
		}
	});
	assert.equal((await session.status()).usage.percent, 57);
	fail = true;
	const stale = (await session.status(true)).usage;
	assert.equal(stale.cachedPercent, 57);
	assert.equal(stale.percent, undefined);
	assert.ok(stale.error);
	await credentials.write({ accessToken: "second", user: { id: "2" } });
	assert.equal((await session.status(true)).usage.cachedPercent, undefined);
	await session.signOut();
	assert.equal((await session.status()).usage, null);
});
