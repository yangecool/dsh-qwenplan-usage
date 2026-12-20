// @ts-check
/**
 * Authorization state machine and quota cache.
 *
 * Kept free of DSH services so `node --test` can drive it against a local fake
 * upstream: the caller supplies `credentials` (read/write one record) and the
 * quota client.
 */

import { randomUUID } from "node:crypto";
import { PlanError, errorCode, safeMessage } from "./errors.js";
import { createPkce, fetchAccount, startDeviceFlow, pollDeviceToken } from "./auth.js";
import { loadHistory } from "./history.js";

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isoAt(millis) {
	return Number.isFinite(millis) ? new Date(millis).toISOString() : undefined;
}

/**
 * @param {object} options
 * @param {object} options.config resolved plugin configuration
 * @param {{read: () => Promise<object | undefined>, write: (record: object) => Promise<void>}} options.credentials
 * @param {{fetch: (token: string) => Promise<object>, history: Function, invalidate: () => void}} options.usage
 * @param {object} [options.logger]
 * @param {object} [options.forecast] Optional local plan estimator.
 * @param {() => number} [options.now]
 * @param {(ms: number) => Promise<unknown>} [options.sleep]
 */
export function createSession({ config, credentials, usage, forecast, logger, now = () => Date.now(), sleep = defaultSleep }) {
	/** @type {'unknown' | 'unauthorized' | 'authorizing' | 'ready'} */
	let state = "unknown";
	/** @type {string | undefined} */
	let lastError;
	/** @type {{verificationUrl: string, expiresAt: number, interval: number, cancelled: boolean} | undefined} */
	let flow;
	/** @type {{at: number, hash: string, data: object} | undefined} */
	let cache;
	/** @type {Promise<object> | undefined} */
	let inflight;
	let identityChecked = false;
	const historyCache = new Map();

	async function read() {
		try {
			return (await credentials.read()) ?? {};
		} catch (error) {
			logger?.warn?.(`qwenplan-usage: cannot read the credential record (${safeMessage(error)})`);
			return {};
		}
	}

	async function write(record) {
		await credentials.write(record);
	}

	async function ensureClientId() {
		const record = await read();
		if (typeof record.clientId === "string" && record.clientId.length > 0) return record.clientId;
		const clientId = randomUUID();
		await write({ ...record, clientId });
		return clientId;
	}

	async function clearAccessToken() {
		const record = await read();
		if (record.accessToken === undefined) return;
		await write({ clientId: record.clientId });
		await forecast?.clear();
	}

	async function probe() {
		const record = await read();
		// `ExpireTime` is a hint, not a deadline: the account token keeps
		// exchanging for a CLI token after it, so only the account endpoint
		// decides that a stored grant is dead.
		state = typeof record.accessToken === "string" && record.accessToken.length > 0 ? "ready" : "unauthorized";
		if (state === "unauthorized") lastError = undefined;
	}

	function failFlow(current, code) {
		if (flow !== current) return;
		flow = undefined;
		state = "unauthorized";
		lastError = code === "access_denied" ? "authorization denied"
			: code === "expired_token" ? "authorization expired"
			: code === "AUTH_INVALID_RESPONSE" ? "authorization returned no token"
			: safeMessage(code);
	}

	async function runFlow(clientId, deviceCode, codeVerifier, current) {
		let interval = current.interval;
		let failures = 0;
		while (flow === current && !current.cancelled && now() < current.expiresAt) {
			await sleep(interval * 1000);
			if (flow !== current || current.cancelled) return;
			if (now() >= current.expiresAt) break;
			let poll;
			try {
				poll = await pollDeviceToken({
					authUrl: config.authUrl,
					clientId,
					deviceCode,
					codeVerifier,
					userAgent: config.userAgent,
					timeoutMs: config.timeoutMs
				});
			} catch (error) {
				failures += 1;
				if (failures >= 3) {
					logger?.warn?.(`qwenplan-usage: device polling failed (${safeMessage(error)})`);
					failFlow(current, errorCode(error));
					return;
				}
				continue;
			}
			failures = 0;
			if (poll.status === "complete") {
				if (typeof poll.accessToken !== "string" || poll.accessToken.length === 0) {
					failFlow(current, "AUTH_INVALID_RESPONSE");
					return;
				}
				const record = await read();
				let user = poll.user;
				if (user === undefined) user = await resolveIdentity(poll.accessToken);
				await write({ ...record, clientId, accessToken: poll.accessToken, expireAt: poll.expireAt, user });
				if (flow !== current) return;
				flow = undefined;
				state = "ready";
				lastError = undefined;
				cache = undefined;
				historyCache.clear();
				return;
			}
			if (poll.status === "slow_down") {
				interval += 5;
				continue;
			}
			if (poll.status === "authorization_pending") continue;
			failFlow(current, poll.status);
			return;
		}
		if (flow === current && !current.cancelled) failFlow(current, "expired_token");
	}

	/** Ask the account endpoint for a display identity; never fails the flow. */
	async function resolveIdentity(accessToken) {
		try {
			return await fetchAccount({
				apiUrl: config.apiUrl,
				accessToken,
				userAgent: config.userAgent,
				timeoutMs: config.timeoutMs
			});
		} catch (error) {
			logger?.warn?.(`qwenplan-usage: account lookup failed (${safeMessage(error)})`);
			return undefined;
		}
	}

	/**
	 * Whether the account endpoint refuses the stored token. A quota gateway
	 * that answers `NotLogined` can be momentary, so the grant is dropped only
	 * after this second, account-level rejection.
	 */
	async function accountRejects(record) {
		if (typeof record.accessToken !== "string" || record.accessToken.length === 0) return true;
		try {
			await fetchAccount({
				apiUrl: config.apiUrl,
				accessToken: record.accessToken,
				userAgent: config.userAgent,
				timeoutMs: config.timeoutMs
			});
			return false;
		} catch (error) {
			return errorCode(error) === "SIGN_IN_REQUIRED";
		}
	}

	async function usageView(record, force = false) {
		const hash = typeof record.accessToken === "string" ? record.accessToken : "";
		if (!force && cache && cache.hash === hash && now() - cache.at < config.cacheMs) return cache.data;
		if (inflight) return inflight;
		const run = (async () => {
			try {
				const snapshot = await usage.fetch(record.accessToken);
				const data = { ...snapshot, error: null };
				cache = { at: now(), hash, data };
				state = "ready";
				return data;
			} catch (error) {
				const code = errorCode(error);
				const fallback = cache?.hash === hash && Number.isFinite(cache.data.percent)
					? { cachedPercent: cache.data.percent } : {};
				if (code === "SIGN_IN_REQUIRED") {
					if (await accountRejects(record)) {
						await clearAccessToken().catch(() => {});
						state = "unauthorized";
						cache = undefined;
						historyCache.clear();
						return { subscribed: false, error: code, message: safeMessage(error), fetchedAt: now() };
					}
					// A momentary gateway refusal: keep the grant and retry on the
					// next poll instead of forcing a fresh authorization.
					return { ...fallback, subscribed: false, error: "UPSTREAM_RETRY", message: safeMessage(error), fetchedAt: now() };
				}
				return { ...fallback, subscribed: false, error: code, message: safeMessage(error), fetchedAt: now() };
			} finally {
				inflight = undefined;
			}
		})();
		inflight = run;
		return run;
	}

	// A separate cache keeps the composer and quota polling independent of
	// telemetry. Closed periods can be reused during automatic refreshes.
	async function historyView(query = {}, force = false) {
		if (state === "unknown") await probe();
		const record = await read();
		const { accessToken } = record;
		if (state !== "ready" || !accessToken) throw new PlanError("SIGN_IN_REQUIRED");
		// A tab can survive a host hot reload and request history before /status.
		// Share its quota lookup so the first response includes the billing cycle.
		if ((query.day == null || query.cycle) && (cache?.hash !== accessToken || now() - cache.at >= config.cacheMs)) {
			await usageView(record);
			if (state !== "ready" || (await read()).accessToken !== accessToken) throw new PlanError("SIGN_IN_REQUIRED");
		}
		const at = now();
		for (const [key, item] of historyCache) {
			if (item.token !== accessToken || item.expires <= at) historyCache.delete(key);
		}
		const fetchRange = async range => {
			const key = [range.startTime, range.endTime, range.step].join("/");
			const cached = historyCache.get(key);
			if (cached && (!force || cached.pending)) return cached.promise;
			const entry = { token: accessToken, expires: Infinity, pending: true };
			historyCache.set(key, entry);
			entry.promise = (async () => {
				try {
					const data = await usage.history(accessToken, range);
					entry.expires = now() + (range.endTime < at - 86400000 ? 3600000 : 300000);
					entry.pending = false;
					return data;
				} catch {
					if (historyCache.get(key) === entry) historyCache.delete(key);
					// Never forward gateway errors or signed download URLs.
					throw new PlanError("HISTORY_UNAVAILABLE", "Personal usage history unavailable");
				}
			})();
			return entry.promise;
		};
		const plan = cache?.hash === accessToken ? cache.data : undefined;
		const result = await loadHistory(query, at, plan, fetchRange);
		if (state !== "ready" || (await read()).accessToken !== accessToken) throw new PlanError("SIGN_IN_REQUIRED");
		if (result.cycle && forecast) {
			let estimate;
			try {
				estimate = await forecast.sample(plan, result, accessToken);
			} catch (error) {
				logger?.warn?.("qwenplan-usage: calibration failed. Using the cycle average.");
			}
			if (state !== "ready" || (await read()).accessToken !== accessToken) throw new PlanError("SIGN_IN_REQUIRED");
			if (estimate) return { ...result, estimate };
		}
		return result;
	}

	return {
		history: historyView,

		async configureForecast(enabled) {
			if (state === "unknown") await probe();
			const { accessToken } = await read();
			if (state !== "ready" || !accessToken) throw new PlanError("SIGN_IN_REQUIRED");
			if (!forecast) throw new PlanError("FORECAST_UNAVAILABLE");
			const setting = await forecast.configure(accessToken, enabled);
			if (state !== "ready" || (await read()).accessToken !== accessToken) {
				await forecast.clear();
				throw new PlanError("SIGN_IN_REQUIRED");
			}
			return { forecast: setting };
		},

		async status(force = false) {
			if (state === "unknown") await probe();
			if (state === "authorizing") {
				return {
					auth: {
						state,
						verificationUrl: flow?.verificationUrl,
						expiresAt: isoAt(flow?.expiresAt)
					},
					usage: null
				};
			}
			const record = await read();
			if (state !== "ready") {
				return {
					auth: {
						state,
						user: record.user,
						expireAt: record.expireAt,
						...(lastError === undefined ? {} : { error: lastError })
					},
					usage: null
				};
			}
			if (record.user === undefined && identityChecked === false) {
				identityChecked = true;
				const user = await resolveIdentity(record.accessToken);
				if (user !== undefined) await write({ ...record, user }).catch(() => {});
			}
			const usageData = await usageView(record, force);
			return {
				auth: {
					state,
					user: record.user,
					expireAt: record.expireAt,
					...(lastError === undefined || state === "ready" ? {} : { error: lastError })
				},
				forecast: forecast?.status(state === "ready" ? record.accessToken : undefined),
				usage: usageData
			};
		},

		async connect() {
			if (state === "unknown") await probe();
			if (state === "ready") return { auth: { state: "already_connected" } };
			if (flow && !flow.cancelled && now() < flow.expiresAt) {
				return { auth: { state: "authorizing", verificationUrl: flow.verificationUrl, expiresAt: isoAt(flow.expiresAt) } };
			}
			const clientId = await ensureClientId();
			const pkce = createPkce();
			const init = await startDeviceFlow({
				authUrl: config.authUrl,
				clientId,
				codeChallenge: pkce.challenge,
				userAgent: config.userAgent,
				timeoutMs: config.timeoutMs
			});
			const current = {
				verificationUrl: init.verificationUrl,
				expiresAt: now() + init.expiresIn * 1000,
				interval: Math.max(1, init.interval || 5),
				cancelled: false
			};
			flow = current;
			state = "authorizing";
			lastError = undefined;
			void runFlow(clientId, init.deviceCode, pkce.verifier, current).catch((error) => {
				logger?.warn?.(`qwenplan-usage: authorization flow failed (${safeMessage(error)})`);
				failFlow(current, errorCode(error));
			});
			return { auth: { state: "authorizing", verificationUrl: current.verificationUrl, expiresAt: isoAt(current.expiresAt) } };
		},

		cancel() {
			if (flow) {
				flow.cancelled = true;
				flow = undefined;
			}
			if (state === "authorizing") {
				state = "unauthorized";
				lastError = undefined;
			}
			return { auth: { state } };
		},

		async signOut() {
			const record = await read();
			flow = undefined;
			await write({ clientId: record.clientId });
			usage.invalidate();
			cache = undefined;
			historyCache.clear();
			inflight = undefined;
			state = "unauthorized";
			lastError = undefined;
			await forecast?.clear();
			return { auth: { state } };
		}
	};
}
