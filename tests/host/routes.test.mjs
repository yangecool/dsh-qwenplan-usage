import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { registerProviderRoutes, registerUsageRoutes } from '../../lib/host/routes.js';

/** A session stand-in for the usage routes. */
const session = {
  status: async () => ({ auth: { state: 'unauthorized' } }),
  history: async (query, force) => ({ query, force }),
  configureForecast: async enabled => ({ forecast: { enabled } }),
  connect: async () => ({ auth: { state: 'authorizing' } }),
  cancel: async () => ({ auth: { state: 'unauthorized' } }),
  signOut: async () => ({ auth: { state: 'unauthorized' } }),
};

/** Register routes against a fake web server and return the handler table. */
function setup(llm) {
  const handlers = new Map();
  const webServer = {
    register({ path, handler }) {
      handlers.set(path, handler);
      return () => handlers.delete(path);
    },
  };
  const disposeUsage = registerUsageRoutes({ webServer, session, pollMs: 15_000 });
  const disposeProvider = registerProviderRoutes({ webServer, llm });
  return {
    handlers,
    dispose: () => {
      disposeProvider();
      disposeUsage();
    },
  };
}

/** Minimal request/response pair. */
function invoke(handler, { method = 'GET', url = '/', body, headers = {}, peer = { principal: { kind: 'owner' } } } = {}) {
  const request = {
    method,
    url,
    headers,
    async *[Symbol.asyncIterator]() {
      if (body !== undefined) yield Buffer.from(JSON.stringify(body));
    },
  };
  const chunks = [];
  const response = {
    status: undefined,
    writeHead(status) { this.status = status; },
    end(chunk) { if (chunk !== undefined) chunks.push(chunk.toString()); },
  };
  return handler(request, response, peer).then(() => ({
    status: response.status,
    body: chunks.length === 0 ? undefined : JSON.parse(chunks.at(-1)),
  }));
}

const llm = {
  profiles: () => new Map([['qwenai-cloud-cn', { visibleModels: ['a'] }]]),
  offeredModels: async () => [{ id: 'a' }, { id: 'b' }],
  refreshOffered: async () => [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
  reviewProbe: async (route, model) => ({ ok: model === 'a', verdict: model === 'a' ? 'deny' : 'allow', latencyMs: 1 }),
  testEndpoint: async ({ baseURL }) => ({ ok: true, status: 200, latencyMs: 42, baseURL }),
};

describe('plugin routes', () => {
  it('restricts history to same-origin owner GETs and passes only supported filters', async () => {
    const { handlers } = setup(llm);
    const handler = handlers.get('/qwenplan-usage/history');
    assert.equal((await invoke(handler, { peer: null })).status, 403);
    assert.equal((await invoke(handler, { headers: { host: 'app', origin: 'https://other' } })).status, 403);
    assert.equal((await invoke(handler, { method: 'POST' })).status, 405);
    const result = await invoke(handler, { url: '/qwenplan-usage/history?day=2026-03-02&hour=04&cycle=1&refresh=1&url=x' });
    assert.deepEqual(result.body, { ok: true, query: { day: '2026-03-02', hour: '04', cycle: true }, force: true });
  });

  it('requires an explicit boolean from the same-origin owner to change sampling', async () => {
    const { handlers } = setup(llm);
    const handler = handlers.get('/qwenplan-usage/forecast');
    const request = { method: 'POST', body: { enabled: true } };
    assert.equal((await invoke(handler)).status, 405);
    assert.equal((await invoke(handler, { ...request, peer: null })).status, 403);
    assert.equal((await invoke(handler, { ...request, headers: { host: 'app', origin: 'https://other' } })).status, 403);
    assert.equal((await invoke(handler, { ...request, body: { enabled: 'false' } })).status, 400);
    assert.deepEqual((await invoke(handler, request)).body.forecast, { enabled: true });
  });

  it('serves the usage status under the plugin prefix', async () => {
    const { handlers } = setup(llm);
    const result = await invoke(handlers.get('/qwenplan-usage/status'));
    assert.equal(result.status, 200);
    assert.deepEqual(result.body, { ok: true, auth: { state: 'unauthorized' }, pollMs: 15_000 });
  });

  it('gives only the owner same-origin endpoint metadata', async () => {
    const { handlers } = setup({ ...llm, profiles: () => new Map([
      ['qwenai-cloud-cn', {
        tokenPlanEndpoint: 'official',
        endpointManaged: true,
        endpointExplicit: false,
        endpointCustom: false,
        baseURL: 'https://token-plan.maas.qianwenaiapi.com/compatible-mode/v1',
        apiKeyEnv: 'PRIVATE_TEST_REF',
        customEndpoints: [{ id: 'mirror', name: 'Mirror', baseURL: 'https://mirror.example/v1' }],
      }],
    ]) });
    const handler = handlers.get('/qwenplan-usage/provider/settings');
    assert.equal((await invoke(handler, { headers: { origin: 'https://outside.invalid', host: 'dsh.example' } })).status, 403);
    assert.equal((await invoke(handler, { peer: null })).status, 403);
    const { status, body } = await invoke(handler, { headers: { origin: 'https://dsh.example', host: 'dsh.example' } });
    assert.equal(status, 200);
    assert.equal(body.endpoint, 'official');
    assert.equal(body.endpointManaged, true);
    assert.equal(body.endpointExplicit, false);
    assert.equal(body.apiKeyEnv, 'PRIVATE_TEST_REF');
    assert.equal(body.configured, true);
    assert.deepEqual(body.options.map(({ id, baseURL }) => [id, baseURL]), [
      ['official', 'https://token-plan.maas.qianwenaiapi.com/compatible-mode/v1'],
      ['bailian-cn', 'https://token-plan.cn-beijing.maas.aliyuncs.com/compatible-mode/v1'],
      ['mirror', 'https://mirror.example/v1'],
    ]);
  });

  it('returns the offer and the saved subset', async () => {
    const { handlers } = setup(llm);
    const result = await invoke(handlers.get('/qwenplan-usage/provider/models'));
    assert.equal(result.status, 200);
    assert.deepEqual(result.body.models.map((model) => model.id), ['a', 'b']);
    assert.deepEqual(result.body.visible, ['a']);
  });

  it('rejects a non-owner peer', async () => {
    const { handlers } = setup(llm);
    const result = await invoke(handlers.get('/qwenplan-usage/provider/models'), {
      peer: { principal: { kind: 'viewer' } },
    });
    assert.equal(result.status, 403);
    assert.equal(result.body.error.code, 'forbidden');
  });

  it('refetches the listing when refresh=1', async () => {
    const { handlers } = setup(llm);
    const result = await invoke(handlers.get('/qwenplan-usage/provider/models'), {
      url: '/qwenplan-usage/provider/models?refresh=1',
    });
    assert.deepEqual(result.body.models.map((model) => model.id), ['a', 'b', 'c']);
  });

  it('probes one model', async () => {
    const { handlers } = setup(llm);
    const result = await invoke(handlers.get('/qwenplan-usage/provider/review-check'), {
      method: 'POST',
      body: { model: 'a' },
    });
    assert.equal(result.status, 200);
    assert.equal(result.body.ok, true);
  });

  it('returns model naming config and rejects a probe for a changed endpoint', async () => {
    const named = {
      ...llm,
      profiles: () => new Map([['qwenai-cloud-cn', {
        visibleModels: ['a'],
        tokenPlanEndpoint: 'official',
        endpointManaged: true,
        modelNames: { a: { displayName: 'Model A' } },
        modelLimits: { a: { contextWindow: 32000 } },
        brandRules: [{ prefix: 'nova', label: 'Nova AI', style: 'space' }],
      }]]),
    };
    const { handlers } = setup(named);
    const models = await invoke(handlers.get('/qwenplan-usage/provider/models'));
    assert.deepEqual(models.body.modelNames, { a: { displayName: 'Model A' } });
    assert.deepEqual(models.body.modelLimits, { a: { contextWindow: 32000 } });
    assert.deepEqual(models.body.brandRules, [{ prefix: 'nova', label: 'Nova AI', style: 'space' }]);
    const settings = await invoke(handlers.get('/qwenplan-usage/provider/settings'));
    assert.deepEqual(settings.body.modelNames, { a: { displayName: 'Model A' } });
    assert.deepEqual(settings.body.brandRules, [{ prefix: 'nova', label: 'Nova AI', style: 'space' }]);
    const mismatch = await invoke(handlers.get('/qwenplan-usage/provider/review-check'), {
      method: 'POST',
      body: { model: 'a', endpoint: 'bailian-cn' },
    });
    assert.equal(mismatch.status, 409);
    assert.equal(mismatch.body.error.code, 'endpoint_changed');
  });

  it('rejects a probe without a model', async () => {
    const { handlers } = setup(llm);
    const result = await invoke(handlers.get('/qwenplan-usage/provider/review-check'), { method: 'POST', body: {} });
    assert.equal(result.status, 400);
  });

  it('refuses a GET probe', async () => {
    const { handlers } = setup(llm);
    const result = await invoke(handlers.get('/qwenplan-usage/provider/review-check'));
    assert.equal(result.status, 405);
  });

  it('reports endpoint options for an unconfigured provider', async () => {
    const { handlers } = setup({ ...llm, profiles: () => new Map() });
    const { status, body } = await invoke(handlers.get('/qwenplan-usage/provider/settings'));
    assert.equal(status, 200);
    assert.equal(body.configured, false);
    assert.equal(body.endpoint, null);
    assert.deepEqual(body.options.map(({ id }) => id), ['official', 'bailian-cn']);
  });

  it('tests one endpoint and rejects malformed base URLs', async () => {
    const { handlers } = setup(llm);
    const handler = handlers.get('/qwenplan-usage/provider/endpoint-test');
    const ok = await invoke(handler, {
      method: 'POST',
      body: { baseURL: 'https://token-plan.maas.qianwenaiapi.com/compatible-mode/v1/', apiKeyEnv: 'TEST_KEY' },
    });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.ok, true);
    assert.equal(ok.body.latencyMs, 42);
    assert.equal((await invoke(handler, { method: 'POST', body: { baseURL: 'not-a-url' } })).status, 400);
    assert.equal((await invoke(handler, { method: 'POST', body: { baseURL: 'ftp://example.test' } })).status, 400);
    assert.equal((await invoke(handler)).status, 405);
    assert.equal((await invoke(handler, {
      method: 'POST', body: { baseURL: 'https://example.test' }, peer: null,
    })).status, 403);
  });
});
