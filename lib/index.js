// @ts-check
/**
 * dsh-qwenplan-usage — Host half.
 *
 * Shows the Qwen AI Platform Token Plan remaining quota in the sidebar, and
 * registers the Qwen AI Cloud (China) Token Plan provider on the `llm` seam
 * with its model settings, Auto review checks, and subscription web search.
 * See docs/design/qwenplan-usage.zh-CN.md.
 *
 * Same-origin routes (every route requires the owner Peer and a same-origin
 * request):
 *   GET  /qwenplan-usage/status[?refresh=1]
 *   GET  /qwenplan-usage/history[?day=YYYY-MM-DD&hour=HH&cycle=1&refresh=1]
 *   POST /qwenplan-usage/forecast
 *   POST /qwenplan-usage/connect
 *   POST /qwenplan-usage/cancel
 *   POST /qwenplan-usage/sign-out
 *   GET  /qwenplan-usage/provider/settings
 *   GET  /qwenplan-usage/provider/models[?refresh=1]
 *   POST /qwenplan-usage/provider/review-check
 */

import { providerConfig } from "./host/llm/config.js";
import { createLlmModule } from "./host/llm/module.js";
import { recordProbe } from "./host/persist.js";
import { registerProviderRoutes, registerUsageRoutes } from "./host/routes.js";
import { createWebSearch } from "./host/websearch.js";
import z from "@deepseek-ai/schemastery";
import { createSession } from "./host/session.js";
import { createForecast, forecastDomain } from "./host/forecast.js";
import { createUsageClient } from "./host/api.js";

export const name = "dsh-qwenplan-usage";
export const inject = ["webServer", "credentials"];

const CREDENTIAL_KEY = "qwenplan-usage/session";

/** Protocol endpoints and default User-Agent for QianWen CLI v1.15.0. */
const usageConfig = {
	authUrl: z.string().default("https://t.qianwenai.com"),
	apiUrl: z.string().default("https://cli.qianwenai.com"),
	csDataUrl: z.string().default("https://cs-data.qianwenai.com"),
	region: z.string().default("cn-beijing"),
	commodityCode: z.string().default("sfm_tokenplansolo_public_cn"),
	addonCode: z.string().default("sfm_tokenplanteamsaddon_dp_cn"),
	cacheMs: z.number().default(60_000),
	pollMs: z.number().default(15_000),
	timeoutMs: z.number().default(20_000),
	userAgent: z.string().default("qianwen-cli/1.15.0")
};
const UsageConfig = z.object(usageConfig);
export const Config = z.object({ ...usageConfig, ...providerConfig });

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {Record<string, unknown>} rawConfig
 */
export function apply(ctx, rawConfig = {}) {
	const config = UsageConfig(Object.fromEntries(Object.keys(usageConfig)
    .filter((key) => rawConfig?.[key] !== undefined).map((key) => [key, rawConfig[key]])));
	const providerRuntime = rawConfig.providers?.get && rawConfig.webSearch?.get ? rawConfig : Config(rawConfig);
	const settingsNs = ctx.fiber?.entry?.options?.id ?? "qwenplan-usage";
	const logger = {
		info: (message) => ctx.logger?.info?.(`qwenplan-usage: ${message}`),
		warn: (message) => ctx.logger?.warn?.(`qwenplan-usage: ${message}`),
		debug: (message) => ctx.logger?.debug?.(`qwenplan-usage: ${message}`)
	};

	// Expose this plugin's config as a user-settings namespace, keyed by its
	// loader entry id, so the sidebar and Settings → Models can edit the
	// provider profiles and the model list.
	ctx.inject?.(["settings"], (settingsCtx) => {
		settingsCtx.effect(
			() => settingsCtx.settings.configure({ auto: false }, ctx.fiber),
			"qwenplan-usage: settings namespace"
		);
	});

	const forecast = createForecast(logger);
	// DSH publishes this notification after committing the assistant message.
	// The observer has no access to the adapter, stream or review decision.
	ctx.on?.("session/event", forecast.observe);
	ctx.inject?.(["storageDomain"], (storageCtx) => {
		storageCtx.effect(async () => {
			let domain;
			try {
				domain = await storageCtx.storageDomain.open(forecastDomain);
				forecast.bind(domain.global);
			} catch (error) {
				logger.warn("Forecast storage unavailable. Using the cycle average.");
			}
			return async () => {
				forecast.bind(undefined);
				await domain?.close();
			};
		}, "qwenplan-usage: forecast history");
	});

	const llm = createLlmModule({
		logger,
		settingsNs,
		// A probe result becomes the badge: the most recent measurement wins over
		// the seed table's build-time flag.
		onProbeResult: (route, model, outcome) => recordProbe(ctx.get?.("settings"), settingsNs, route, model, outcome)
	});
	// The Loader emits `loader/volatile-update` only on the updated fiber's own
	// context, not on contexts created by `ctx.inject`; listen here so a saved
	// model selection/naming/endpoint update re-registers the adapter and
	// refreshes the chat selector without a restart.
	ctx.on?.("loader/volatile-update", () => {
		llm.handle.refresh();
	});
	ctx.inject?.(["llm"], (llmCtx) => {
		llmCtx.effect(() => {
			llm.apply(llmCtx, providerRuntime);
			return () => llm.handle.dispose();
		}, "qwenplan-usage: llm adapter");
		llmCtx.effect(
			() => registerProviderRoutes({ webServer: ctx.webServer, llm }),
			"qwenplan-usage: provider routes"
		);
		// Subscription web search is registered once the web seam exists. The
		// settings gate lives in `available()`, which the seam consults per search,
		// so a settings save applies to the next search without re-registration.
		llmCtx.inject?.(["web"], (webCtx) => {
			const search = createWebSearch({
				profiles: () => llm.profiles(),
				resolveCredential: (route, profile) => llm.resolveCredential(route, profile),
				settings: () => providerRuntime.webSearch.get(),
				sessionRoute: () => webCtx.get("agents")?.currentInitiator()?.session.requestContext()?.provider,
				requestFetch: globalThis.fetch,
				logger
			});
			webCtx.effect(
				() => webCtx.web.registerSearchProvider(search),
				"qwenplan-usage: web search provider"
			);
		});
	});

	const usage = createUsageClient(config, ctx.logger);
	const session = createSession({
		config,
		usage,
		forecast,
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

	ctx.effect(() => registerUsageRoutes({
		webServer: ctx.webServer,
		session,
		pollMs: config.pollMs,
		logger: ctx.logger
	}), "qwenplan-usage: usage routes");
}
