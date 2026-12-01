// @ts-check
/** A local stand-in for both QianWen gateways; no test touches the network. */

import { createHash } from "node:crypto";
import { createServer } from "node:http";

function json(response, status, body) {
	const payload = JSON.stringify(body);
	response.writeHead(status, { "content-type": "application/json", "content-length": Buffer.byteLength(payload) });
	response.end(payload);
}

function readBody(request) {
	return new Promise((resolve) => {
		const chunks = [];
		request.on("data", (chunk) => chunks.push(chunk));
		request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
	});
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const DEFAULTS = {
	expiresIn: 60,
	interval: 1,
	tokenStatuses: ["complete"],
	derivedFailures: 0,
	csDataAuthFailures: 0,
	retFailure: undefined,
	addonsFail: false,
	noSubscription: false,
	omitCredentials: false,
	subscription: {
		status: "VALID",
		specCode: "standard",
		remainingDays: 12,
		autoRenewFlag: true,
		instanceCode: "inst-1"
	},
	usage: { per1MonthPercentage: 0.42 },
	quota: { standard: { monthly: 25_000, weekly: 6_000 } },
	addons: [
		{ Status: { Code: "valid" }, InitCapacityBaseValue: "1000", CurrCapacityBaseValue: "400", CommodityName: "boost" }
	]
};

/** Start the fake upstream; every request is recorded for assertions. */
export async function startUpstream(options = {}) {
	const settings = { ...DEFAULTS, ...options };
	const calls = [];
	const challenges = new Map();
	let tokenStatuses = [...settings.tokenStatuses];
	let derivedFailures = settings.derivedFailures;
	let csDataAuthFailures = settings.csDataAuthFailures;

	const server = createServer(async (request, response) => {
		const url = new URL(request.url ?? "/", "http://127.0.0.1");
		const body = await readBody(request);
		calls.push({ method: request.method, path: url.pathname, search: url.search, headers: request.headers, body });
		try {
			if (url.pathname === "/cli/device/code") {
				const clientId = url.searchParams.get("client_id") ?? "";
				const challenge = url.searchParams.get("code_challenge");
				// The production endpoint rejects a code request without PKCE.
				if (challenge === null) {
					json(response, 400, { error: "Bad Request" });
					return;
				}
				challenges.set(clientId, challenge);
				json(response, 200, {
					Success: true,
					Data: {
						Token: "device-code-1",
						VerificationUrl: "https://example.test/authorize?code=device-code-1",
						ExpiresIn: settings.expiresIn,
						Interval: settings.interval
					}
				});
				return;
			}
			if (url.pathname === "/cli/device/token") {
				const clientId = url.searchParams.get("client_id") ?? "";
				const verifier = url.searchParams.get("code_verifier") ?? "";
				const expected = challenges.get(clientId);
				if (expected === undefined || createHash("sha256").update(verifier).digest("base64url") !== expected) {
					json(response, 400, { error: "Bad Request" });
					return;
				}
				const status = tokenStatuses.length > 1 ? tokenStatuses.shift() : tokenStatuses[0] ?? "authorization_pending";
				if (status === "complete") {
					if (settings.omitCredentials) {
						json(response, 200, { Data: { Status: "complete", Credentials: { AccessToken: "account-token-1" } } });
						return;
					}
					json(response, 200, {
						Data: {
							Status: "complete",
							Credentials: {
								AccessToken: "account-token-1",
								ExpireTime: new Date(Date.now() + 30 * DAY).toISOString(),
								User: { AliyunId: "aliyun-user-1", Email: "user@example.test" }
							}
						}
					});
					return;
				}
				json(response, 200, { Data: { Status: status } });
				return;
			}
			if (url.pathname === "/api/account/info.json") {
				json(response, 200, { data: { aliyunId: "aliyun-user-1" } });
				return;
			}
			if (url.pathname === "/data/v2/api.json") {
				const parsed = JSON.parse(body || "{}");
				if (parsed.action === "GenerateCLIAccessToken") {
					if (parsed.params === undefined || parsed.product !== "ModelStudioRegional") {
						json(response, 400, { code: "400", message: "bad token request" });
						return;
					}
					if (derivedFailures > 0) {
						derivedFailures -= 1;
						json(response, 401, { code: "401" });
						return;
					}
					json(response, 200, { code: "200", data: { cliAccessToken: "derived-token-1" } });
					return;
				}
				if (parsed.action === "DescribeFrInstances") {
					if (settings.addonsFail) {
						json(response, 500, { code: "500" });
						return;
					}
					json(response, 200, { code: "200", data: { Data: settings.addons } });
					return;
				}
				json(response, 404, { code: "404" });
				return;
			}
			if (url.pathname === "/cli/api.json") {
				if (csDataAuthFailures > 0) {
					csDataAuthFailures -= 1;
					json(response, 200, {
						code: "200",
						successResponse: true,
						data: { success: false, errorCode: "BailianGateway.Login.NotLogined" }
					});
					return;
				}
				if (settings.retFailure !== undefined) {
					json(response, 200, {
						code: "200",
						successResponse: true,
						data: { success: true, errorCode: "", DataV2: { ret: [settings.retFailure], data: null } }
					});
					return;
				}
				const api = url.searchParams.get("api") ?? "";
				const now = Date.now();
				let business;
				if (api.endsWith("/usage")) {
					business = { code: "SUCCESS", success: true, data: { ...settings.usage, per1MonthResetTime: now + 5 * DAY } };
				} else if (api.endsWith("/subscription") && settings.noSubscription) {
					business = { code: "SUCCESS", success: true };
				} else if (api.endsWith("/subscription")) {
					business = {
						code: "SUCCESS",
						success: true,
						data: {
							...settings.subscription,
							startTime: now - 18 * DAY,
							endTime: now + 12 * DAY
						}
					};
				} else {
					business = { code: "SUCCESS", success: true, data: settings.quota };
				}
				json(response, 200, {
					code: "200",
					successResponse: true,
					data: { success: true, errorCode: "", DataV2: { ret: ["SUCCESS::ok"], data: business } }
				});
				return;
			}
			json(response, 404, { code: "404" });
		} catch (error) {
			json(response, 500, { code: "500", message: String(error) });
		}
	});

	await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
	const address = server.address();
	const url = `http://127.0.0.1:${address.port}`;
	return {
		url,
		calls,
		server,
		setTokenStatuses(statuses) {
			tokenStatuses = [...statuses];
		},
		close: () => new Promise((resolve) => server.close(resolve))
	};
}

/** In-memory credential record with the DSH credential service's semantics. */
export function memoryCredentials(initial) {
	let record = initial === undefined ? undefined : JSON.parse(JSON.stringify(initial));
	return {
		async read() {
			return record === undefined ? undefined : JSON.parse(JSON.stringify(record));
		},
		async write(next) {
			record = JSON.parse(JSON.stringify(next));
		},
		peek() {
			return record;
		}
	};
}

/** Wait until `check` returns true, polling briefly. */
export async function waitFor(check, { timeoutMs = 2000, stepMs = 5 } = {}) {
	const deadline = Date.now() + timeoutMs;
	while (Date.now() < deadline) {
		if (await check()) return true;
		await new Promise((resolve) => setTimeout(resolve, stepMs));
	}
	return false;
}