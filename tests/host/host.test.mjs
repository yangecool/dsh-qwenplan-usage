// @ts-check
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { apply, Config } from "../../lib/index.js";
import { startUpstream, waitFor } from "../../scripts/test-upstream.mjs";

/** Reject values the real credential store cannot persist as JSON. */
function assertJsonValue(value, path) {
	if (value === undefined) throw new TypeError(`${path} holds a value JSON cannot represent`);
	if (typeof value === "number" && !Number.isFinite(value)) throw new TypeError(`${path} holds a non-finite number`);
	if (Array.isArray(value)) {
		value.forEach((item, index) => assertJsonValue(item, `${path}[${index}]`));
		return;
	}
	if (value !== null && typeof value === "object") {
		for (const [key, child] of Object.entries(value)) assertJsonValue(child, `${path}.${key}`);
	}
}

/** Minimal Host context: only the services this plugin injects. */
function createContext() {
	let record;
	const disposers = [];
	const routes = new Map();
	const ctx = {
		logger: { warn() {}, info() {}, debug() {} },
		effect(fn) {
			const dispose = fn();
			if (typeof dispose === "function") disposers.push(dispose);
			return dispose;
		},
		webServer: {
			register(route) {
			routes.set(route.path, route.handler);
			return () => routes.delete(route.path);
		}
	},
	credentials: {
			async readRecord() {
				return record;
			},
			async modifyRecord(_key, mutate) {
				const next = await mutate(record);
				assertJsonValue(next, "record");
				record = next;
				return record;
			},
			async deleteRecord() {
				record = undefined;
			}
		},
		get: () => undefined
	};
	return { ctx, routes, peek: () => record, dispose: () => disposers.forEach((fn) => fn()) };
}

async function startHost(upstream) {
	const harness = createContext();
	apply(harness.ctx, {
		authUrl: upstream.url,
		apiUrl: upstream.url,
		csDataUrl: upstream.url,
		timeoutMs: 2_000
	});
	const server = createServer((request, response) => {
		const url = new URL(request.url ?? "/", "http://localhost");
		const handler = harness.routes.get(url.pathname);
		if (!handler) {
			response.writeHead(404, { "content-type": "application/json" });
			response.end(JSON.stringify({ ok: false }));
			return;
		}
		handler(request, response, { principal: { kind: "owner" } });
	});
	await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
	const address = server.address();
	return {
		base: `http://127.0.0.1:${address.port}`,
		harness,
		close: async () => {
			harness.dispose();
			await new Promise((resolve) => server.close(resolve));
		}
	};
}

async function get(base, path, init) {
	const response = await fetch(base + path, init);
	const text = await response.text();
	let body;
	try {
		body = JSON.parse(text);
	} catch {
		body = text;
	}
	return { status: response.status, body };
}

test("Config resolves documented defaults and overrides", () => {
	const config = Config({ authUrl: "http://127.0.0.1:1" });
	assert.equal(config.authUrl, "http://127.0.0.1:1");
	assert.equal(config.apiUrl, "https://cli.qianwenai.com");
	assert.equal(config.csDataUrl, "https://cs-data.qianwenai.com");
	assert.equal(config.userAgent, "qianwen-cli/1.15.0");
	assert.equal(Config({ userAgent: "custom/2" }).userAgent, "custom/2");
	assert.equal(config.cacheMs, 60_000);
});

test("status starts unauthorized and reports the poll interval", async () => {
	const upstream = await startUpstream();
	const host = await startHost(upstream);
	try {
		const status = await get(host.base, "/qwenplan-usage/status");
		assert.equal(status.status, 200);
		assert.equal(status.body.ok, true);
		assert.equal(status.body.auth.state, "unauthorized");
		assert.equal(status.body.pollMs, 15_000);
	} finally {
		await host.close();
		await upstream.close();
	}
});

test("connect, wait for approval, then read quota", async () => {
	const upstream = await startUpstream({ interval: 0 });
	const host = await startHost(upstream);
	try {
		const connected = await get(host.base, "/qwenplan-usage/connect", { method: "POST" });
		assert.equal(connected.status, 200);
		assert.equal(connected.body.auth.state, "authorizing");
		assert.match(connected.body.auth.verificationUrl, /example\.test/);

		let ready = false;
		for (let attempt = 0; attempt < 40 && !ready; attempt += 1) {
			ready = await waitFor(async () => {
				const status = await get(host.base, "/qwenplan-usage/status");
				return status.body.auth.state === "ready";
			}, { timeoutMs: 250, stepMs: 5 });
		}
		assert.ok(ready, "the widget became ready");
		for (const call of upstream.calls) {
			assert.equal(call.headers["user-agent"], "qianwen-cli/1.15.0", call.path);
		}

		const status = await get(host.base, "/qwenplan-usage/status");
		assert.equal(status.body.usage.percent, 42);
		assert.equal(status.body.auth.user.aliyunId, "aliyun-user-1");
		assert.equal(host.harness.peek().payload.accessToken, "account-token-1");
	} finally {
		await host.close();
		await upstream.close();
	}
});

test("sign-out clears the token", async () => {
	const upstream = await startUpstream();
	const host = await startHost(upstream);
	try {
		await get(host.base, "/qwenplan-usage/connect", { method: "POST" });
		assert.ok(await waitFor(async () => (await get(host.base, "/qwenplan-usage/status")).body.auth.state === "ready", { timeoutMs: 3000 }));
		const signedOut = await get(host.base, "/qwenplan-usage/sign-out", { method: "POST" });
		assert.equal(signedOut.body.auth.state, "unauthorized");
		const record = host.harness.peek().payload;
		assert.equal(record.accessToken, undefined);
		assert.ok(typeof record.clientId === "string");
	} finally {
		await host.close();
		await upstream.close();
	}
});

test("a completion without a user or expiry still stores a JSON-safe record", async () => {
	const upstream = await startUpstream({ omitCredentials: true });
	const host = await startHost(upstream);
	try {
		await get(host.base, "/qwenplan-usage/connect", { method: "POST" });
		assert.ok(await waitFor(async () => (await get(host.base, "/qwenplan-usage/status")).body.auth.state === "ready", { timeoutMs: 3000 }));
		const payload = host.harness.peek().payload;
		assert.equal(payload.accessToken, "account-token-1");
		assert.equal(Object.hasOwn(payload, "expireAt"), false);
		assert.equal(payload.user.aliyunId, "aliyun-user-1");
	} finally {
		await host.close();
		await upstream.close();
	}
});

test("routes reject the wrong method and a foreign origin", async () => {
	const upstream = await startUpstream();
	const host = await startHost(upstream);
	try {
		const wrongMethod = await get(host.base, "/qwenplan-usage/connect");
		assert.equal(wrongMethod.status, 405);
		const foreign = await get(host.base, "/qwenplan-usage/status", { headers: { origin: "http://evil.test" } });
		assert.equal(foreign.status, 403);
	} finally {
		await host.close();
		await upstream.close();
	}
});

test("routes reject a non-owner peer", async () => {
	const upstream = await startUpstream();
	const host = await startHost(upstream);
	try {
		const handler = host.harness.routes.get("/qwenplan-usage/status");
		let status;
		const response = {
			writeHead(value) { status = value; },
			end() {}
		};
		await handler(
			{ method: "GET", url: "/qwenplan-usage/status", headers: {} },
			response,
			{ principal: { kind: "viewer" } }
		);
		assert.equal(status, 403);
	} finally {
		await host.close();
		await upstream.close();
	}
});
