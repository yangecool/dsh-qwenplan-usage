/**
 * Same-origin routes of the Host half.
 *
 * Usage routes serve the sidebar quota widget; provider routes serve the
 * model picker (unfiltered offer, forced refetch, Auto review probe) and the
 * endpoint setting in the sidebar. Every route requires the owner Peer
 * admitted by the Web server and a same-origin request.
 */

import { PlanError, safeMessage } from './errors.js';
import { isMethod, readBody, sameOrigin, sendJson } from './http.js';
import { DEFAULT_API_KEY_ENV } from './llm/constants.js';
import { LEGACY_SPLIT_BASE_URL, TOKEN_PLAN_ENDPOINTS } from './llm/endpoints.js';

/** Stable prefix for every route this plugin owns. */
const ROUTE_PREFIX = '/qwenplan-usage';

/**
 * Register the quota widget routes.
 * @param {object} options - wiring.
 * @param {object} options.webServer - Host web server service.
 * @param {object} options.session - usage authorization/status session.
 * @param {number} options.pollMs - ready-state polling interval reported to the widget.
 * @param {object} [options.logger] - optional logger.
 * @returns {() => void} disposer removing every route.
 */
export function registerUsageRoutes({ webServer, session, pollMs, logger }) {
  const disposers = [];

  const route = (path, method, run) => {
    disposers.push(webServer.register({
      kind: 'exact',
      path: `${ROUTE_PREFIX}${path}`,
      handler: async (request, response, peer) => {
        if (peer?.principal?.kind !== 'owner' || !sameOrigin(request)) {
          sendJson(response, 403, { ok: false, error: 'forbidden' });
          return;
        }
        if (!isMethod(request, method)) {
          sendJson(response, 405, { ok: false, error: 'method not allowed' });
          return;
        }
        try {
          const body = await run(request);
          sendJson(response, 200, { ok: true, ...body });
        } catch (error) {
          logger?.warn?.(`qwenplan-usage: ${path} failed (${safeMessage(error)})`);
          const code = error instanceof PlanError ? error.code : 'UPSTREAM_FAILED';
          const status = code === 'INVALID_DAY' || code === 'INVALID_FORECAST' ? 400 : code === 'SIGN_IN_REQUIRED' ? 401 : 502;
          sendJson(response, status, { ok: false, error: code, message: safeMessage(error) });
        }
      },
    }));
  };

  route('/status', 'GET', async (request) => {
    const force = new URL(request.url ?? '/', 'http://localhost').searchParams.get('refresh') === '1';
    const current = await session.status(force);
    return { ...current, pollMs };
  });
  route('/history', 'GET', async (request) => {
    const params = new URL(request.url ?? '/', 'http://localhost').searchParams;
    const query = { day: params.get('day'), hour: params.get('hour'), cycle: params.get('cycle') === '1' };
    return session.history(query, params.get('refresh') === '1');
  });
  route('/forecast', 'POST', async request => {
    const body = await readBody(request);
    if (typeof body?.enabled !== 'boolean') throw new PlanError('INVALID_FORECAST');
    return session.configureForecast(body.enabled);
  });
  route('/connect', 'POST', async () => session.connect());
  route('/cancel', 'POST', async () => session.cancel());
  route('/sign-out', 'POST', async () => session.signOut());

  return () => {
    for (const dispose of disposers.reverse()) dispose();
  };
}

/**
 * Register the provider settings and model-picker routes.
 * @param {object} options - wiring.
 * @param {object} options.webServer - Host web server service.
 * @param {object} options.llm - plugin LLM module.
 * @param {string} [options.route] - provider route id.
 * @returns {() => void} disposer removing every route.
 */
export function registerProviderRoutes({ webServer, llm, route = 'qwenai-cloud-cn' }) {
  const disposers = [];

  const route4 = (path, handler) => {
    disposers.push(webServer.register({
      kind: 'exact',
      path: `${ROUTE_PREFIX}/provider${path}`,
      handler: async (request, response, peer) => {
        if (peer?.principal?.kind !== 'owner' || !sameOrigin(request)) {
          sendJson(response, 403, { error: { code: 'forbidden', message: 'owner peer required' } });
          return;
        }
        await handler(request, response);
      },
    }));
  };

  route4('/settings', async (request, response) => {
    if (!isMethod(request, 'GET')) {
      sendJson(response, 405, { error: { code: 'method_not_allowed' } });
      return;
    }
    const profile = llm.profiles().get(route);
    const options = TOKEN_PLAN_ENDPOINTS.map(({ id, baseURL, defaultApiKeyEnv }) => ({
      id,
      baseURL,
      apiKeyEnv: defaultApiKeyEnv,
      custom: false,
    }));
    if (profile?.tokenPlanEndpoint === 'split') {
      options.push({
        id: 'split',
        baseURL: LEGACY_SPLIT_BASE_URL,
        apiKeyEnv: profile.apiKeyEnv ?? DEFAULT_API_KEY_ENV,
        custom: false,
        legacy: true,
      });
    }
    for (const entry of profile?.customEndpoints ?? []) {
      options.push({
        id: entry.id,
        name: entry.name,
        baseURL: entry.baseURL,
        apiKeyEnv: entry.apiKeyEnv ?? profile.apiKeyEnv ?? DEFAULT_API_KEY_ENV,
        custom: true,
      });
    }
    sendJson(response, 200, {
      endpoint: profile?.tokenPlanEndpoint ?? null,
      endpointManaged: profile?.endpointManaged ?? true,
      endpointExplicit: profile?.endpointExplicit ?? false,
      endpointCustom: profile?.endpointCustom ?? false,
      baseURL: profile?.baseURL ?? null,
      apiKeyEnv: profile?.apiKeyEnv ?? DEFAULT_API_KEY_ENV,
      configured: profile !== undefined,
      modelNames: profile?.modelNames ?? {},
      brandRules: profile?.brandRules ?? [],
      options,
    });
  });

  route4('/models', async (request, response) => {
    if (!isMethod(request, 'GET')) {
      sendJson(response, 405, { error: { code: 'method_not_allowed', message: 'GET only' } });
      return;
    }
    const url = new URL(request.url ?? '/', 'http://localhost');
    const refresh = url.searchParams.get('refresh') === '1';
    const configured = llm.profiles();
    if (!configured.has(route)) {
      sendJson(response, 200, {
        models: [],
        visible: [],
        configured: false,
        endpoint: null,
        endpointManaged: true,
        modelNames: {},
        modelLimits: {},
        brandRules: [],
      });
      return;
    }
    try {
      const models = refresh ? await llm.refreshOffered(route) : await llm.offeredModels(route);
      const visible = configured.get(route).visibleModels;
      sendJson(response, 200, {
        models,
        visible: [...visible],
        configured: true,
        endpoint: configured.get(route).tokenPlanEndpoint,
        endpointManaged: configured.get(route).endpointManaged,
        modelNames: configured.get(route).modelNames,
        modelLimits: configured.get(route).modelLimits ?? {},
        brandRules: configured.get(route).brandRules,
      });
    } catch (error) {
      sendJson(response, 502, { error: { code: 'listing_failed', message: String(error?.message ?? error) } });
    }
  });

  route4('/review-check', async (request, response) => {
    if (!isMethod(request, 'POST')) {
      sendJson(response, 405, { error: { code: 'method_not_allowed', message: 'POST only' } });
      return;
    }
    const body = await readBody(request);
    const model = typeof body?.model === 'string' ? body.model : '';
    if (model === '') {
      sendJson(response, 400, { error: { code: 'invalid_request', message: 'model is required' } });
      return;
    }
    const profile = llm.profiles().get(route);
    if (profile === undefined) {
      sendJson(response, 409, { error: { code: 'not_configured', message: 'the provider route is not configured' } });
      return;
    }
    if (typeof body?.endpoint === 'string' && body.endpoint !== profile.tokenPlanEndpoint) {
      sendJson(response, 409, { error: { code: 'endpoint_changed', message: 'the model endpoint changed; retry the check' } });
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 120_000);
    try {
      const outcome = await llm.reviewProbe(route, model, controller.signal);
      sendJson(response, 200, outcome);
    } catch (error) {
      sendJson(response, 502, { error: { code: 'probe_failed', message: String(error?.message ?? error) } });
    } finally {
      clearTimeout(timer);
    }
  });

  route4('/endpoint-test', async (request, response) => {
    if (!isMethod(request, 'POST')) {
      sendJson(response, 405, { error: { code: 'method_not_allowed', message: 'POST only' } });
      return;
    }
    const body = await readBody(request);
    const target = typeof body?.baseURL === 'string' ? body.baseURL.trim() : '';
    let parsed;
    try {
      parsed = new URL(target);
    } catch {
      sendJson(response, 400, { error: { code: 'invalid_request', message: 'an absolute HTTP(S) baseURL is required' } });
      return;
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      sendJson(response, 400, { error: { code: 'invalid_request', message: 'baseURL must use HTTP or HTTPS' } });
      return;
    }
    if (typeof llm.testEndpoint !== 'function') {
      sendJson(response, 502, { error: { code: 'endpoint_test_failed', message: 'endpoint testing is unavailable' } });
      return;
    }
    const apiKeyEnv = typeof body?.apiKeyEnv === 'string' && body.apiKeyEnv.trim() !== ''
      ? body.apiKeyEnv.trim()
      : undefined;
    try {
      const outcome = await llm.testEndpoint({
        baseURL: target.replace(/\/+$/u, ''),
        apiKeyEnv,
      });
      sendJson(response, 200, outcome);
    } catch (error) {
      sendJson(response, 502, { error: { code: 'endpoint_test_failed', message: String(error?.message ?? error) } });
    }
  });

  return () => {
    for (const dispose of disposers.reverse()) dispose();
  };
}
