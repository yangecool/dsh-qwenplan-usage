// @ts-check
import test from "node:test";
import assert from "node:assert/strict";
import { createPkce, issueCliAccessToken, pollDeviceToken, startDeviceFlow } from "../../lib/host/auth.js";
import { startUpstream } from "../../scripts/test-upstream.mjs";

const UA = "qianwen-cli/1.15.0";

test("startDeviceFlow returns the verification URL and sends the official UA", async () => {
	const upstream = await startUpstream();
	try {
		const pkce = createPkce();
		const flow = await startDeviceFlow({ authUrl: upstream.url, clientId: "client-1", codeChallenge: pkce.challenge, userAgent: UA });
		assert.equal(flow.verificationUrl, "https://example.test/authorize?code=device-code-1");
		assert.equal(flow.expiresIn, 60);
		assert.equal(flow.interval, 1);
		const call = upstream.calls.find((entry) => entry.path === "/cli/device/code");
		assert.equal(call.headers["user-agent"], UA);
		assert.match(call.search, /client_id=client-1/);
		assert.match(call.search, /code_challenge_method=S256/);
	} finally {
		await upstream.close();
	}
});

test("pollDeviceToken reports completion with token, expiry, and user", async () => {
	const upstream = await startUpstream();
	try {
		const pkce = createPkce();
		await startDeviceFlow({ authUrl: upstream.url, clientId: "client-1", codeChallenge: pkce.challenge, userAgent: UA });
		const result = await pollDeviceToken({ authUrl: upstream.url, clientId: "client-1", deviceCode: "device-code-1", codeVerifier: pkce.verifier, userAgent: UA });
		assert.equal(result.status, "complete");
		assert.equal(result.accessToken, "account-token-1");
		assert.equal(result.user.aliyunId, "aliyun-user-1");
		assert.ok(Date.parse(result.expireAt) > Date.now());
	} finally {
		await upstream.close();
	}
});

test("pollDeviceToken surfaces pending and denied statuses", async () => {
	const upstream = await startUpstream({ tokenStatuses: ["authorization_pending", "access_denied"] });
	try {
		const pkce = createPkce();
		await startDeviceFlow({ authUrl: upstream.url, clientId: "client-1", codeChallenge: pkce.challenge, userAgent: UA });
		const first = await pollDeviceToken({ authUrl: upstream.url, clientId: "client-1", deviceCode: "device-code-1", codeVerifier: pkce.verifier, userAgent: UA });
		assert.equal(first.status, "authorization_pending");
		const second = await pollDeviceToken({ authUrl: upstream.url, clientId: "client-1", deviceCode: "device-code-1", codeVerifier: pkce.verifier, userAgent: UA });
		assert.equal(second.status, "access_denied");
	} finally {
		await upstream.close();
	}
});

test("issueCliAccessToken exchanges the account token", async () => {
	const upstream = await startUpstream();
	try {
		const token = await issueCliAccessToken({ apiUrl: upstream.url, accessToken: "account-token-1", userAgent: UA });
		assert.equal(token, "derived-token-1");
		const call = upstream.calls.find((entry) => entry.path === "/data/v2/api.json");
		assert.equal(call.headers.authorization, "Bearer account-token-1");
		assert.equal(call.headers["user-agent"], UA);
		const body = JSON.parse(call.body);
		assert.equal(body.product, "ModelStudioRegional");
		assert.equal(body.action, "GenerateCLIAccessToken");
		assert.equal(body.version, "2026-02-10");
	} finally {
		await upstream.close();
	}
});

test("issueCliAccessToken maps a 401 to SIGN_IN_REQUIRED", async () => {
	const upstream = await startUpstream({ derivedFailures: 1 });
	try {
		await assert.rejects(
			issueCliAccessToken({ apiUrl: upstream.url, accessToken: "account-token-1", userAgent: UA }),
			(error) => error.code === "SIGN_IN_REQUIRED"
		);
	} finally {
		await upstream.close();
	}
});

test("a code request without PKCE is refused, as the live endpoint does", async () => {
	const upstream = await startUpstream();
	try {
		await assert.rejects(
			startDeviceFlow({ authUrl: upstream.url, clientId: "client-1", userAgent: UA }),
			(error) => error.code === "AUTH_FAILED"
		);
	} finally {
		await upstream.close();
	}
});

test("startDeviceFlow rejects a refused request", async () => {
	const upstream = await startUpstream();
	try {
		await assert.rejects(
			startDeviceFlow({ authUrl: `${upstream.url}/missing`, clientId: "c", userAgent: UA }),
			(error) => error.code === "AUTH_FAILED"
		);
	} finally {
		await upstream.close();
	}
});