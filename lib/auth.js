// @ts-check
/**
 * Device-code authorization and the derived CLI access token.
 *
 * Protocol ported from @qianwenai/qianwen-cli v1.12.0 (Apache-2.0); see NOTICE.
 * Headless clients never use PKCE — the official CLI only adds it when both
 * stdin and stdout are TTYs.
 */

import { createHash, randomBytes } from "node:crypto";
import { PlanError } from "./errors.js";

const DEFAULT_TIMEOUT_MS = 20_000;

/** PKCE for the device flow; the official client always sends S256. */
export function createPkce() {
	const verifier = randomBytes(32).toString("base64url");
	const challenge = createHash("sha256").update(verifier).digest("base64url");
	return { verifier, challenge };
}

function trimBase(url) {
	return String(url ?? "").replace(/\/+$/, "");
}

/** Parse a JSON body, or throw a coded error carrying a redacted excerpt. */
async function readJsonResponse(response, what) {
	const text = await response.text();
	if (!response.ok) {
		const excerpt = text.slice(0, 200);
		if (/expired/i.test(text)) throw new PlanError("expired_token", `${what}: HTTP ${response.status}`);
		if (/access_denied/i.test(text)) throw new PlanError("access_denied", `${what}: HTTP ${response.status}`);
		if (/slow_down/i.test(text)) throw new PlanError("slow_down", `${what}: HTTP ${response.status}`);
		throw new PlanError(
			response.status === 401 || response.status === 403 ? "SIGN_IN_REQUIRED" : "AUTH_FAILED",
			`${what}: HTTP ${response.status}${excerpt ? ` — ${excerpt}` : ""}`
		);
	}
	if (!text) throw new PlanError("AUTH_INVALID_RESPONSE", `${what}: empty response`);
	try {
		return JSON.parse(text);
	} catch {
		throw new PlanError("AUTH_INVALID_RESPONSE", `${what}: non-JSON response`);
	}
}

/** Begin a device flow; returns the URL the user opens on any device. */
export async function startDeviceFlow({ authUrl, clientId, codeChallenge, userAgent, timeoutMs = DEFAULT_TIMEOUT_MS }) {
	let url = `${trimBase(authUrl)}/cli/device/code?client_id=${encodeURIComponent(clientId)}`;
	if (typeof codeChallenge === "string" && codeChallenge.length > 0) {
		url += `&code_challenge=${encodeURIComponent(codeChallenge)}&code_challenge_method=S256`;
	}
	const response = await fetch(url, {
		method: "POST",
		headers: { "user-agent": userAgent },
		signal: AbortSignal.timeout(timeoutMs)
	});
	const body = await readJsonResponse(response, "device/code");
	if (body?.Success !== true || !body.Data) {
		throw new PlanError("AUTH_FAILED", "device/code: server refused the request");
	}
	const data = body.Data;
	if (
		typeof data.Token !== "string" ||
		typeof data.VerificationUrl !== "string" ||
		!Number.isFinite(data.ExpiresIn) ||
		!Number.isFinite(data.Interval)
	) {
		throw new PlanError("AUTH_INVALID_RESPONSE", "device/code: malformed payload");
	}
	return {
		deviceCode: data.Token,
		verificationUrl: data.VerificationUrl,
		expiresIn: Number(data.ExpiresIn),
		interval: Number(data.Interval)
	};
}

/**
 * Poll once for the device-flow outcome.
 * @returns {Promise<{status: string, accessToken?: string, expireAt?: string, user?: {aliyunId?: string, email?: string}}>}
 */
export async function pollDeviceToken({ authUrl, clientId, deviceCode, codeVerifier, userAgent, timeoutMs = DEFAULT_TIMEOUT_MS }) {
	let url =
		`${trimBase(authUrl)}/cli/device/token?client_id=${encodeURIComponent(clientId)}` +
		`&token=${encodeURIComponent(deviceCode)}`;
	if (typeof codeVerifier === "string" && codeVerifier.length > 0) {
		url += `&code_verifier=${encodeURIComponent(codeVerifier)}`;
	}
	let body;
	try {
		const response = await fetch(url, {
			method: "POST",
			headers: { "user-agent": userAgent },
			signal: AbortSignal.timeout(timeoutMs)
		});
		body = await readJsonResponse(response, "device/token");
	} catch (error) {
		// Terminal device-flow signals may arrive as HTTP errors.
		if (error instanceof PlanError && ["expired_token", "access_denied", "slow_down"].includes(error.code)) {
			return { status: error.code };
		}
		throw error;
	}
	const data = body?.Data ?? {};
	const status = String(data.Status ?? body?.status ?? "authorization_pending").toLowerCase();
	if (status !== "complete") return { status };
	const credentials = data.Credentials ?? body?.credentials;
	const accessToken = credentials?.AccessToken ?? credentials?.access_token;
	if (typeof accessToken !== "string" || accessToken.length === 0) {
		throw new PlanError("AUTH_INVALID_RESPONSE", "device/token: complete without a token");
	}
	const user = credentials?.User ?? credentials?.user;
	return {
		status,
		accessToken,
		expireAt: typeof credentials?.ExpireTime === "string" ? credentials.ExpireTime
			: typeof credentials?.expire_time === "string" ? credentials.expire_time
			: undefined,
		user: user
			? {
				aliyunId: typeof user.AliyunId === "string" ? user.AliyunId
					: typeof user.aliyunId === "string" ? user.aliyunId
					: typeof user.Organization === "string" ? user.Organization
					: undefined,
				email: typeof user.Email === "string" ? user.Email
					: typeof user.email === "string" ? user.email
					: undefined
			}
			: undefined
	};
}

/** Resolve the signed-in account label; best-effort, used for display only. */
export async function fetchAccount({ apiUrl, accessToken, userAgent, timeoutMs = DEFAULT_TIMEOUT_MS }) {
	const response = await fetch(`${trimBase(apiUrl)}/api/account/info.json`, {
		headers: { "user-agent": userAgent, authorization: `Bearer ${accessToken}`, accept: "application/json" },
		signal: AbortSignal.timeout(timeoutMs)
	});
	const body = await readJsonResponse(response, "account/info");
	const data = body?.data ?? body?.Data;
	const aliyunId = typeof data?.aliyunId === "string" ? data.aliyunId
		: typeof data?.AliyunId === "string" ? data.AliyunId
		: undefined;
	if (aliyunId === undefined) throw new PlanError("UPSTREAM_INVALID", "account/info returned no identity");
	return { aliyunId };
}

/** Exchange the account token for the short-lived token the cs-data gateway accepts. */
export async function issueCliAccessToken({ apiUrl, accessToken, userAgent, timeoutMs = DEFAULT_TIMEOUT_MS }) {
	const response = await fetch(`${trimBase(apiUrl)}/data/v2/api.json`, {
		method: "POST",
		headers: {
			"user-agent": userAgent,
			"content-type": "application/json",
			authorization: `Bearer ${accessToken}`
		},
		body: JSON.stringify({
			product: "ModelStudioRegional",
			action: "GenerateCLIAccessToken",
			version: "2026-02-10",
			region: "cn-beijing",
			params: {}
		}),
		signal: AbortSignal.timeout(timeoutMs)
	});
	const body = await readJsonResponse(response, "GenerateCLIAccessToken");
	const code = String(body?.code ?? "");
	if (code !== "200") {
		throw new PlanError(
			code === "401" || code === "403" ? "SIGN_IN_REQUIRED" : `UPSTREAM_${code || "UNKNOWN"}`,
			`GenerateCLIAccessToken: code ${code || "missing"}`
		);
	}
	const token = body?.data?.cliAccessToken;
	if (typeof token !== "string" || token.length === 0 || token === accessToken) {
		throw new PlanError("UPSTREAM_INVALID", "GenerateCLIAccessToken returned no usable token");
	}
	return token;
}