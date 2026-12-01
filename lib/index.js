// @ts-check
/**
 * dsh-qwenplan-usage — Host half.
 *
 * Shows the Qwen AI Platform Token Plan remaining quota in the sidebar. The
 * account token comes from the official CLI's device flow (phone-friendly, no
 * browser on the host), and every quota read goes through the same cs-data
 * gateway the console uses — see docs/design/qwenplan-usage.zh-CN.md.
 *
 * Routes (same-origin + connection access fence):
 *   GET  /qwenplan-usage/status[?refresh=1]
 *   POST /qwenplan-usage/connect
 *   POST /qwenplan-usage/cancel
 *   POST /qwenplan-usage/sign-out
 */

import z from "@deepseek-ai/schemastery";
import { createSession } from "./session.js";
import { createUsageClient } from "./api.js";
import { PlanError, safeMessage } from "./errors.js";
import { renderConnectText, renderErrorText, renderUsageText } from "./text.js";

export const name = "dsh-qwenplan-usage";
export const inject = ["webServer", "connection", "commands", "credentials"];

const CREDENTIAL_KEY = "qwenplan-usage/session";
const ROUTE_PREFIX = "/qwenplan-usage";

/** Protocol endpoints, defaults aligned with the ported CLI v1.12.0. */
export const Config = z.object({
	authUrl: z.string().default("https://t.qianwenai.com"),
	apiUrl: z.string().default("https://cli.qianwenai.com"),
	csDataUrl: z.string().default("https://cs-data.qianwenai.com"),
	region: z.string().default("cn-beijing"),
	commodityCode: z.string().default("sfm_tokenplansolo_public_cn"),
	addonCode: z.string().default("sfm_tokenplanteamsaddon_dp_cn"),
	cacheMs: z.number().default(60_000),
	pollMs: z.number().default(15_000),
	timeoutMs: z.number().default(20_000),
	userAgent: z.string().default("qwen-cli/1.12.0")
});

/** The UI language, read from DSH's locale settings when present. */
function readLanguage(ctx) {
	try {
		const preference = ctx.get?.("settings")?.get?.("locale")?.preference;
		return preference === "en" ? "en" : "zh";
	} catch {
		return "zh";
	}
}

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {Record<string, unknown>} rawConfig
 */
export function apply(ctx, rawConfig = {}) {
	const config = Config(rawConfig ?? {});
	const usage = createUsageClient(config, ctx.logger);
	const session = createSession({
		config,
		usage,
		logger: ctx.logger,
		credentials: {
			async read() {
				const record = await ctx.credentials.readRecord(CREDENTIAL_KEY);
				if (record?.kind !== "grant") return undefined;
				const payload = record.payload;
				return payload !== null && typeof payload === "object" && !Array.isArray(payload) ? payload : undefined;
			},
			async write(payload) {
				// The credential store rejects values JSON cannot represent (undefined),
				// and any rejection here would escape a background flow.
				const safe = JSON.parse(JSON.stringify(payload));
				await ctx.credentials.modifyRecord(CREDENTIAL_KEY, async () => ({ kind: "grant", payload: safe }));
			}
		}
	});

	const sendJson = (response, status, body) => {
		const payload = JSON.stringify(body);
		response.writeHead(status, {
			"content-type": "application/json; charset=utf-8",
			"content-length": Buffer.byteLength(payload),
			"cache-control": "no-store"
		});
		response.end(payload);
	};

	const originAllowed = (request) => {
		const origin = request.headers.origin;
		if (typeof origin !== "string" || origin.length === 0) return true;
		const host = request.headers.host;
		if (typeof host !== "string" || host.length === 0) return false;
		try {
			return new URL(origin).host === host;
		} catch {
			return false;
		}
	};

	const rejected = (request, response) => {
		const refusal = ctx.connection.requestRejection(request);
		if (refusal === undefined) return false;
		sendJson(response, refusal, { ok: false, error: refusal === 401 ? "unauthorized" : "forbidden" });
		return true;
	};

	const route = (path, method, run) => ctx.webServer.register({
		kind: "exact",
		path: `${ROUTE_PREFIX}${path}`,
		handler: async (request, response) => {
			if (rejected(request, response)) return;
			if (!originAllowed(request)) {
				sendJson(response, 403, { ok: false, error: "forbidden" });
				return;
			}
			if ((request.method ?? "GET").toUpperCase() !== method) {
				sendJson(response, 405, { ok: false, error: "method not allowed" });
				return;
			}
			try {
				const body = await run(request);
				sendJson(response, 200, { ok: true, ...body });
			} catch (error) {
				ctx.logger?.warn?.(`qwenplan-usage: ${path} failed (${safeMessage(error)})`);
				const code = error instanceof PlanError ? error.code : "UPSTREAM_FAILED";
				sendJson(response, 502, { ok: false, error: code, message: safeMessage(error) });
			}
		}
	});

	ctx.effect(() => {
		const disposers = [
			route("/status", "GET", async (request) => {
				const force = new URL(request.url ?? "/", "http://localhost").searchParams.get("refresh") === "1";
				const current = await session.status(force);
				return { ...current, pollMs: config.pollMs };
			}),
			route("/connect", "POST", async () => session.connect()),
			route("/cancel", "POST", async () => session.cancel()),
			route("/sign-out", "POST", async () => session.signOut())
		];
		return () => {
			for (const dispose of disposers) dispose();
		};
	}, "qwenplan-usage: host routes");

	ctx.effect(() => ctx.commands.register({
		name: "qwenplan-usage",
		description: "show Qwen Token Plan remaining quota",
		handler: async () => {
			const lang = readLanguage(ctx);
			try {
				const current = await session.status(true);
				if (current.auth.state === "ready") {
					return { kind: current.usage?.error ? "error" : "success", text: renderUsageText(current.usage, lang) };
				}
				const started = current.auth.verificationUrl && current.auth.state === "authorizing"
					? current
					: await session.connect();
				const url = started.auth.verificationUrl;
				if (typeof url === "string" && url.length > 0) {
					return { kind: "success", text: renderConnectText(url, lang, started.auth.expiresAt) };
				}
				return { kind: "error", text: renderErrorText("SIGN_IN_REQUIRED", lang) };
			} catch (error) {
				const code = error instanceof PlanError ? error.code : "UPSTREAM_FAILED";
				return { kind: "error", text: renderErrorText(code, lang) };
			}
		}
	}), "qwenplan-usage: usage command");
}