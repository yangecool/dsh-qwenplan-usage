// @ts-check
/**
 * Gateway calls for Token Plan quota.
 *
 * QianWen CLI v1.12.0 quota routes and v1.15.0 telemetry (see NOTICE):
 *   flat      POST {api}/data/v2/api.json          { code:"200", data }
 *   cs-data   POST {cs-data}/cli/api.json          three-level envelope
 *
 * The account token never calls cs-data directly: `GenerateCLIAccessToken`
 * derives a short-lived one, which is cached in memory and re-issued once when
 * the gateway rejects it.
 */

import { PlanError } from "./errors.js";
import { businessData, assembleUsage, parseAddons, parseQuota, parseSubscription, parseUsage } from "./parse.js";
import { issueCliAccessToken } from "./auth.js";
import { historyParams, historySeries, parseHistory } from "./history.js";

export const USAGE_API = "zeldaHttp.apikeyMgr./tokenplan/personal/api/v2/usage";
export const SUBSCRIPTION_API = "zeldaHttp.apikeyMgr./tokenplan/personal/api/v2/subscription";
export const QUOTA_API = "zeldaHttp.apikeyMgr./tokenplan/personal/api/v2/quota-config";

const GATEWAY_ACTION = "BroadScopeAspnGateway";
const GATEWAY_PRODUCT = "sfm_bailian";

function trimBase(url) {
	return String(url ?? "").replace(/\/+$/, "");
}

async function readJson(response, what) {
	const text = await response.text();
	if (!text) throw new PlanError("UPSTREAM_INVALID", `${what}: empty response`);
	try {
		return JSON.parse(text);
	} catch {
		throw new PlanError("UPSTREAM_INVALID", `${what}: non-JSON response`);
	}
}

/** One flat-route call; returns the envelope's `data`. */
export async function callFlat({ apiUrl, accessToken, userAgent, timeoutMs, product, action, version, params, region = "cn-beijing" }) {
	const response = await fetch(`${trimBase(apiUrl)}/data/v2/api.json`, {
		method: "POST",
		headers: {
			"user-agent": userAgent,
			"content-type": "application/json",
			authorization: `Bearer ${accessToken}`
		},
		body: JSON.stringify({
			product,
			action,
			...(version === undefined ? {} : { version }),
			region,
			params: params ?? {}
		}),
		signal: AbortSignal.timeout(timeoutMs)
	});
	const body = await readJson(response, action);
	const code = String(body?.code ?? "");
	if (code !== "200") {
		throw new PlanError(
			code === "401" || code === "403" ? "SIGN_IN_REQUIRED" : `UPSTREAM_${code || "UNKNOWN"}`,
			`${action}: code ${code || "missing"}`
		);
	}
	return body?.data;
}

/** One cs-data call with the derived token; returns the business envelope. */
export async function callCsData({ csDataUrl, api, data, token, userAgent, timeoutMs, region = "cn-beijing" }) {
	const url = `${trimBase(csDataUrl)}/cli/api.json?${new URLSearchParams({
		action: GATEWAY_ACTION,
		product: GATEWAY_PRODUCT,
		api
	}).toString()}`;
	const params = {
		Api: api,
		V: "1.0",
		Data: {
			...data,
			cornerstoneParam: {
				protocol: "V2",
				console: "ONE_CONSOLE",
				productCode: "p_efm",
				switchUserType: 3,
				consoleSite: "QIANWENAI"
			}
		}
	};
	const response = await fetch(url, {
		method: "POST",
		headers: {
			"user-agent": userAgent,
			"content-type": "application/x-www-form-urlencoded",
			authorization: `Bearer ${token}`
		},
		body: new URLSearchParams({ params: JSON.stringify(params), region }).toString(),
		signal: AbortSignal.timeout(timeoutMs)
	});
	const outer = await readJson(response, api);
	const outerCode = String(outer?.code ?? "");
	if (outerCode !== "200" || outer.successResponse !== true) {
		throw new PlanError(
			outerCode === "401" || outerCode === "403" ? "SIGN_IN_REQUIRED" : `UPSTREAM_${outerCode || "UNKNOWN"}`,
			`${api}: gateway code ${outerCode || "missing"}`
		);
	}
	const gateway = outer.data;
	if (gateway === null || typeof gateway !== "object") {
		throw new PlanError("UPSTREAM_INVALID", `${api}: gateway returned no envelope`);
	}
	if (gateway.success === false) {
		const errorCode = String(gateway.errorCode ?? "");
		throw new PlanError(
			/NotLogined|Login/i.test(errorCode) ? "SIGN_IN_REQUIRED" : `UPSTREAM_${errorCode || "UNKNOWN"}`,
			`${api}: ${errorCode || "gateway rejected the request"}`
		);
	}
	if (gateway.success !== true) throw new PlanError("UPSTREAM_INVALID", `${api}: gateway did not confirm success`);
	const dataV2 = gateway.DataV2;
	if (dataV2 === null || typeof dataV2 !== "object") {
		throw new PlanError("UPSTREAM_INVALID", `${api}: missing DataV2`);
	}
	const ret = Array.isArray(dataV2.ret) ? String(dataV2.ret[0] ?? "") : "";
	const separator = ret.indexOf("::");
	const retCode = separator >= 0 ? ret.slice(0, separator) : ret;
	if (retCode !== "SUCCESS") {
		throw new PlanError(`UPSTREAM_${retCode || "UNKNOWN"}`, `${api}: ${ret}`);
	}
	const business = dataV2.data;
	if (business === null || typeof business !== "object") {
		throw new PlanError("UPSTREAM_INVALID", `${api}: no business envelope`);
	}
	if (business.success === false) {
		throw new PlanError(
			/NotLogined/i.test(String(business.code ?? "")) ? "SIGN_IN_REQUIRED" : `UPSTREAM_${business.code ?? "UNKNOWN"}`,
			`${api}: business rejected the request`
		);
	}
	return business;
}

/**
 * Build the quota client. The derived token lives in this closure, so a plugin
 * restart re-derives it on the first refresh.
 */
export function createUsageClient(config, logger) {
	/** @type {{accessToken: string, token: string} | undefined} */
	let derived;

	async function derivedToken(accessToken) {
		if (derived && derived.accessToken === accessToken) return derived.token;
		const token = await issueCliAccessToken({
			apiUrl: config.apiUrl,
			accessToken,
			userAgent: config.userAgent,
			timeoutMs: config.timeoutMs
		});
		derived = { accessToken, token };
		return token;
	}

	function csData(api, data, token) {
		return callCsData({
			csDataUrl: config.csDataUrl,
			api,
			data,
			token,
			userAgent: config.userAgent,
			timeoutMs: config.timeoutMs,
			region: config.region
		});
	}

	async function loadAddons(accessToken) {
		try {
			const data = await callFlat({
				apiUrl: config.apiUrl,
				accessToken,
				userAgent: config.userAgent,
				timeoutMs: config.timeoutMs,
				product: "BssOpenAPI-V3",
				action: "DescribeFrInstances",
				region: config.region,
				params: { Group: "tokenPlan", CommodityCode: config.addonCode, PageNum: 1, PageSize: 100 }
			});
			return parseAddons(data);
		} catch (error) {
			logger?.warn?.(`qwenplan-usage: booster query failed (${error?.code ?? "error"})`);
			return [];
		}
	}

	async function load(accessToken) {
		const token = await derivedToken(accessToken);
		const [usageRes, subscriptionRes, quotaRes] = await Promise.allSettled([
			csData(USAGE_API, {}, token),
			csData(SUBSCRIPTION_API, { commodityCode: config.commodityCode }, token),
			csData(QUOTA_API, {}, token)
		]);
		const results = [usageRes, subscriptionRes, quotaRes];
		for (const result of results) {
			if (result.status === "rejected" && result.reason?.code === "SIGN_IN_REQUIRED") throw result.reason;
		}
		if (results.every((result) => result.status === "rejected")) throw results[0].reason;
		if (subscriptionRes.status === "fulfilled" && businessData(subscriptionRes.value) === undefined) {
			return { subscribed: false, plan: "Token Plan", fetchedAt: Date.now() };
		}
		for (const [name, result] of [["usage", usageRes], ["quota", quotaRes]]) {
			if (result.status === "rejected") {
				logger?.warn?.(`qwenplan-usage: ${name} query failed (${result.reason?.code ?? "error"})`);
			}
		}
		const subscription = subscriptionRes.status === "fulfilled" ? parseSubscription(subscriptionRes.value) : undefined;
		const usage = usageRes.status === "fulfilled" ? parseUsage(usageRes.value) : undefined;
		const quota = quotaRes.status === "fulfilled" ? parseQuota(quotaRes.value, subscription?.specCode) : undefined;
		if (!subscription && !usage) throw new PlanError("NO_USAGE", "Qwen returned no usage data");
		const addons = await loadAddons(accessToken);
		const snapshot = assembleUsage({ subscription, usage, quota, addons });
		return { subscribed: true, ...snapshot, fetchedAt: Date.now() };
	}

	return {
		async history(accessToken, range) {
			const gateway = await callFlat({
				apiUrl: config.apiUrl,
				accessToken,
				userAgent: config.userAgent,
				timeoutMs: config.timeoutMs,
				product: GATEWAY_PRODUCT,
				action: GATEWAY_ACTION,
				region: config.region,
				params: historyParams(range, config.apiUrl)
			});
			return parseHistory(await historySeries(gateway, config.timeoutMs), range, Date.now());
		},
		invalidate() {
			derived = undefined;
		},
		/**
		 * Fetch one snapshot. A gateway refusal is retried once with a freshly
		 * derived token: it can reject the very token it just issued, and a
		 * cold process has no cached token to point at.
		 */
		async fetch(accessToken) {
			try {
				return await load(accessToken);
			} catch (error) {
				if (error instanceof PlanError && error.code === "SIGN_IN_REQUIRED") {
					derived = undefined;
					return load(accessToken);
				}
				throw error;
			}
		}
	};
}
