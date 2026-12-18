/**
 * Configuration for the Qwen AI Cloud (China) Token Plan route.
 *
 * One plugin instance may own several routes; each route is an independent
 * profile because the plan is sold per platform region and a deployment may
 * hold more than one subscription.
 */

import z from '@deepseek-ai/schemastery';
import { credentialRef } from '@deepseek-ai/dsh-credentials';
import { resolveRetryPolicy, RetryPolicySchema } from '@deepseek-ai/dsh-llm';
import { MAX_TIMER_DELAY_MS } from '@deepseek-ai/dsh-timeout';
import {
  DERIVED_API_KEY_ENV,
  DEFAULT_API_KEY_ENV,
  DEFAULT_CONTEXT_WINDOW,
  MODEL_MODALITIES,
} from './constants.js';
import { BUILT_IN_MODELS, fallbackModel } from './catalog.js';
import {
  DEFAULT_ENDPOINT_ID,
  endpointByBaseURL,
  endpointById,
  isTokenPlanEndpoint,
  LEGACY_SPLIT_BASE_URL,
  TOKEN_PLAN_ENDPOINTS,
} from './endpoints.js';

const modelProfile = z.object({
  id: z.string().required(),
  name: z.string(),
  contextWindow: z.number().step(1).min(1),
  maxTokens: z.number().step(1).min(1),
  input: z.array(z.union([...MODEL_MODALITIES])),
  reasoningEfforts: z.array(z.string()),
  defaultEffort: z.string(),
  toggleOnly: z.boolean(),
  canDisable: z.boolean(),
  disableField: z.union(['reasoning_effort', 'enable_thinking']),
  replayField: z.union(['reasoning', 'reasoning_content']),
  release: z.string(),
});

const credentialSource = z.object({
  apiKeyEnv: z.string().required().role('credential-ref'),
  baseURL: z.string().required(),
});

const providerProfile = z.object({
  displayName: z.string(),
  baseURL: z.string(),
  apiKeyEnv: z.string().role('credential-ref'),
  tokenPlanEndpoint: z.string(),
  customEndpoints: z.array(z.object({
    id: z.string().required(),
    name: z.string(),
    baseURL: z.string().required(),
    apiKeyEnv: z.string().role('credential-ref'),
  })),
  credentialSources: z.array(credentialSource),
  visibleModels: z.array(z.string()),
  // Per-model display overrides, keyed by the raw model id. Missing fields use
  // the id-based recommendation; an explicit empty displayVersion hides the badge.
  modelNames: z.dict(z.object({
    displayName: z.string(),
    displayVersion: z.string(),
  })),
  // Local naming rules only; they never add models or call the endpoint.
  brandRules: z.array(z.object({
    prefix: z.string().required(),
    label: z.string().required(),
    style: z.union(['dash', 'space']),
  })),
  // Latest live probe per model id; the badge follows this over the seed flag.
  reviewStatus: z.dict(z.object({
    ok: z.boolean().required(),
    verdict: z.string().required(),
    latencyMs: z.number(),
    at: z.string(),
  })),
  models: z.array(modelProfile),
  modelLimits: z.dict(z.object({
    contextWindow: z.number().step(1).min(1),
    maxTokens: z.number().step(1).min(1),
  })),
  defaultContextWindow: z.number().step(1).min(1).default(DEFAULT_CONTEXT_WINDOW),
  defaultInput: z.array(z.union([...MODEL_MODALITIES])).default(['text', 'image']),
  headers: z.dict(z.string()),
  timeoutMs: z.number().min(Number.MIN_VALUE).max(MAX_TIMER_DELAY_MS),
  retryPolicy: RetryPolicySchema,
});

export const providerConfig = {
  providers: z.dict(providerProfile).default({}).volatile(),
  webSearch: z.object({
    enabled: z.boolean().default(true),
    model: z.string().default('qwen3.8-flash'),
  }).default({}).volatile(),
};
export const Config = z.object(providerConfig);

/** Reject a non-positive-integer capability field. */
function positiveInteger(value, field, label) {
  if (!Number.isInteger(value) || value <= 0) throw new Error(`${label}: ${field} must be a positive integer`);
}

/** Reject a timer field outside Node's scheduling range. */
function timer(value, field, label) {
  if (value === undefined) return;
  if (!Number.isFinite(value) || value <= 0 || value > MAX_TIMER_DELAY_MS) {
    throw new Error(`${label}: ${field} must be positive and no greater than ${MAX_TIMER_DELAY_MS}`);
  }
}

/** Normalize and validate one absolute HTTP(S) base URL. */
function endpoint(value, label) {
  const normalized = value.replace(/\/+$/u, '');
  let parsed;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error(`${label}: baseURL must be an absolute HTTP(S) URL`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`${label}: baseURL must use HTTP or HTTPS`);
  }
  return normalized;
}

/**
 * Merge one declared model over the built-in table.
 * Declared fields win; undeclared ones keep the seed shape, which is what
 * keeps `qwen3.8-max` a tiered Qwen model when a deployment only corrects its
 * context window.
 * @param {object} declared - configured model entry.
 * @param {object | undefined} base - built-in or fallback entry with the same id.
 * @returns {object} the resolved model.
 */
function mergeModel(declared, base) {
  // Schemastery materializes an omitted nested array as `[]`; at model level
  // that means "inherit", not "declare nothing", so an empty list must fall
  // back instead of winning.
  const declaredEfforts = declared.reasoningEfforts ?? [];
  const declaresReasoning = declaredEfforts.length > 0
    || declared.defaultEffort !== undefined
    || declared.toggleOnly === true;
  const reasoning = declaresReasoning
    ? {
      ...(declaredEfforts.length === 0 ? {} : { efforts: declaredEfforts }),
      ...(declared.defaultEffort === undefined ? {} : { defaultEffort: declared.defaultEffort }),
      ...(declared.toggleOnly === true ? { toggleOnly: true } : {}),
      ...(declared.canDisable === undefined ? {} : { canDisable: declared.canDisable }),
      ...(declared.disableField === undefined ? {} : { disableField: declared.disableField }),
    }
    : base?.reasoning;
  const declaredInput = declared.input ?? [];
  const release = declared.release ?? base?.release;
  return Object.freeze({
    id: declared.id,
    name: declared.name ?? base?.name ?? declared.id,
    contextWindow: declared.contextWindow ?? base?.contextWindow ?? DEFAULT_CONTEXT_WINDOW,
    input: Object.freeze([...(declaredInput.length > 0 ? declaredInput : (base?.input ?? ['text', 'image']))]),
    ...(reasoning === undefined ? {} : { reasoning: Object.freeze(reasoning) }),
    replayField: declared.replayField ?? base?.replayField ?? 'reasoning_content',
    ...(base?.requiresReasoningContent === true ? { requiresReasoningContent: true } : {}),
    // A declared entry overrides a seed field it names; review readiness is
    // not a field a deployment can assess, so it stays inherited.
    ...(declared.reviewVerified === true || base?.reviewVerified === true ? { reviewVerified: true } : {}),
    ...(release === undefined ? {} : { release }),
    ...(declared.maxTokens === undefined ? {} : { maxTokens: declared.maxTokens }),
  });
}

/**
 * Resolve one route's model catalog.
 * @param {object} source - configured provider profile.
 * @param {string} label - diagnostic owner.
 * @returns {readonly object[]} resolved models in picker order.
 */
function resolveModels(source, label) {
  const models = [...BUILT_IN_MODELS];
  const index = new Map(models.map((model) => [model.id, models.indexOf(model)]));
  for (const declared of source.models ?? []) {
    if (typeof declared.id !== 'string' || declared.id.trim().length === 0) {
      throw new Error(`${label}: a model entry has an empty id`);
    }
    const at = index.get(declared.id);
    if (at === undefined) {
      index.set(declared.id, models.length);
      models.push(mergeModel(declared, undefined));
    } else {
      models[at] = mergeModel(declared, models[at]);
    }
  }
  for (const model of models) {
    positiveInteger(model.contextWindow, 'contextWindow', `${label}: model "${model.id}"`);
    if (model.maxTokens !== undefined) {
      positiveInteger(model.maxTokens, 'maxTokens', `${label}: model "${model.id}"`);
    }
    if (model.input.length === 0) throw new Error(`${label}: model "${model.id}" has an empty input list`);
  }
  return Object.freeze(models);
}

/**
 * Normalize per-model display overrides keyed by raw model id.
 * @param {Record<string, object> | undefined} source - configured overrides.
 * @returns {Record<string, object>} frozen normalized overrides.
 */
function resolveModelNames(source) {
  const names = {};
  for (const [id, entry] of Object.entries(source ?? {})) {
    if (typeof id !== 'string' || id.trim() === '') continue;
    const out = {};
    if (typeof entry?.displayName === 'string') out.displayName = entry.displayName;
    if (typeof entry?.displayVersion === 'string') out.displayVersion = entry.displayVersion;
    if (Object.keys(out).length > 0) names[id] = Object.freeze(out);
  }
  return Object.freeze(names);
}

/**
 * Normalize and validate local brand naming rules.
 * @param {Array<object> | undefined} source - configured rules.
 * @param {string} label - diagnostic owner.
 * @returns {readonly object[]} frozen rules.
 */
function resolveBrandRules(source, label) {
  const defaults = new Set(['qwen', 'glm', 'deepseek']);
  const seen = new Set();
  const rules = [];
  for (const entry of source ?? []) {
    const prefix = typeof entry.prefix === 'string'
      ? entry.prefix.trim().toLowerCase().replace(/[-_]+$/u, '')
      : '';
    const name = typeof entry.label === 'string' ? entry.label.trim() : '';
    if (prefix === '' || name === '') {
      throw new Error(`${label}: a brand rule needs a non-empty prefix and label`);
    }
    if (prefix === 'auto' || defaults.has(prefix)) {
      throw new Error(`${label}: brand rule prefix "${prefix}" conflicts with a built-in rule`);
    }
    if (!/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/.test(prefix)) {
      throw new Error(`${label}: brand rule prefix "${prefix}" is invalid`);
    }
    if (seen.has(prefix)) throw new Error(`${label}: duplicate brand rule prefix "${prefix}"`);
    seen.add(prefix);
    rules.push(Object.freeze({
      prefix,
      label: name,
      style: entry.style === 'space' ? 'space' : 'dash',
    }));
  }
  return Object.freeze(rules);
}

/**
 * Resolve every configured route.
 * @param {Record<string, object> | undefined} providers - route-keyed profiles.
 * @param {string} [label] - diagnostic owner.
 * @returns {Map<string, object>} resolved profiles by route id.
 */
export function resolveProfiles(providers, label = 'qwenai-cloud-cn') {
  if (Array.isArray(providers)) throw new Error(`${label}: providers must be a route-keyed object`);
  const resolved = new Map();
  for (const [provider, source] of Object.entries(providers ?? {})) {
    const routeLabel = `${label}: provider "${provider}"`;
    if (provider.trim().length === 0) throw new Error(`${label}: a provider route has an empty id`);
    if (source.displayName !== undefined && source.displayName.trim().length === 0) {
      throw new Error(`${routeLabel} has an empty displayName`);
    }
    timer(source.timeoutMs, 'timeoutMs', routeLabel);
    const customEndpoints = resolveCustomEndpoints(source, routeLabel);
    const explicitBase = source.baseURL === undefined ? undefined : endpoint(source.baseURL, routeLabel);
    const resolvedEndpoint = resolveEndpoint(source, explicitBase, customEndpoints, routeLabel);
    const defaultContextWindow = source.defaultContextWindow ?? DEFAULT_CONTEXT_WINDOW;
    positiveInteger(defaultContextWindow, 'defaultContextWindow', routeLabel);
    const defaultInput = source.defaultInput ?? ['text', 'image'];
    if (defaultInput.length === 0) throw new Error(`${routeLabel}: defaultInput must not be empty`);
    const sources = credentialSourcesOf(source, resolvedEndpoint, routeLabel);
    resolved.set(provider, Object.freeze({
      provider,
      displayName: source.displayName ?? 'Qwen AI Cloud (China)',
      baseURL: resolvedEndpoint.pinned ?? sources[0].baseURL,
      ...(explicitBase === undefined ? {} : { pinnedBaseURL: resolvedEndpoint.pinned ?? sources[0].baseURL }),
      apiKeyEnv: sources[0].apiKeyEnv,
      sources: Object.freeze(sources),
      endpointExplicit: resolvedEndpoint.explicit,
      tokenPlanEndpoint: resolvedEndpoint.choice.id,
      endpointManaged: resolvedEndpoint.managed,
      endpointCustom: resolvedEndpoint.choice.custom === true,
      endpointLegacy: resolvedEndpoint.choice.legacy === true,
      customEndpoints: Object.freeze(customEndpoints.map((entry) => Object.freeze({ ...entry }))),
      models: resolveModels(source, routeLabel),
      modelLimits: Object.freeze(Object.fromEntries(Object.entries(source.modelLimits ?? {}).map(([id, limits]) => {
        for (const key of ['contextWindow', 'maxTokens']) {
          if (limits[key] !== undefined) positiveInteger(limits[key], key, routeLabel);
        }
        if (limits.maxTokens > limits.contextWindow) throw new Error(`${routeLabel}: maxTokens exceeds contextWindow for ${id}`);
        return [id, Object.freeze({ ...limits })];
      }))),
      // Ids the deployment declared itself; the picker offers these even when
      // the endpoint listing omits them.
      declaredModelIds: Object.freeze((source.models ?? []).map((model) => model.id)),
      // An explicit chat-selector subset; empty means every offered model.
      visibleModels: Object.freeze([...(source.visibleModels ?? [])]),
      modelNames: resolveModelNames(source.modelNames),
      brandRules: resolveBrandRules(source.brandRules, routeLabel),
      reviewStatus: Object.freeze({ ...source.reviewStatus }),
      defaultContextWindow,
      defaultInput: Object.freeze([...defaultInput]),
      headers: Object.freeze({ ...source.headers }),
      ...(source.timeoutMs === undefined ? {} : { timeoutMs: source.timeoutMs }),
      retryPolicy: resolveRetryPolicy(source.retryPolicy, `${routeLabel} retryPolicy`),
    }));
  }
  return resolved;
}

/**
 * Normalize the profile's custom endpoint cards.
 * @param {object} source - configured provider profile.
 * @param {string} label - diagnostic owner.
 * @returns {Array<{id: string, name: string, baseURL: string, apiKeyEnv?: string}>} custom endpoints.
 */
function resolveCustomEndpoints(source, label) {
  const seen = new Set();
  const list = [];
  for (const entry of source.customEndpoints ?? []) {
    const id = typeof entry.id === 'string' ? entry.id.trim() : '';
    if (id === '') throw new Error(`${label}: a custom endpoint has an empty id`);
    if (endpointById(id) !== undefined) {
      throw new Error(`${label}: custom endpoint id "${id}" collides with a built-in endpoint`);
    }
    if (seen.has(id)) throw new Error(`${label}: duplicate endpoint id "${id}"`);
    seen.add(id);
    const baseURL = endpoint(entry.baseURL, `${label}: custom endpoint "${id}"`);
    if (isTokenPlanEndpoint(baseURL)) {
      throw new Error(`${label}: custom endpoint "${id}" duplicates a built-in endpoint`);
    }
    list.push({
      id,
      name: typeof entry.name === 'string' ? entry.name.trim() : '',
      baseURL,
      ...(entry.apiKeyEnv === undefined ? {} : { apiKeyEnv: credentialRef(entry.apiKeyEnv) }),
    });
  }
  return list;
}

/**
 * Resolve the selected endpoint and which parts the sidebar may manage.
 * @param {object} source - configured provider profile.
 * @param {string | undefined} explicitBase - normalized explicit baseURL.
 * @param {Array<object>} customEndpoints - resolved custom endpoint cards.
 * @param {string} label - diagnostic owner.
 * @returns {{choice: object, pinned: string | undefined, explicit: boolean, managed: boolean, declared: Array<object>}} endpoint facts.
 */
function resolveEndpoint(source, explicitBase, customEndpoints, label) {
  const declared = source.credentialSources ?? [];
  let choice;
  const selectedId = typeof source.tokenPlanEndpoint === 'string' ? source.tokenPlanEndpoint.trim() : '';
  if (selectedId !== '') {
    const builtin = endpointById(selectedId);
    if (builtin !== undefined) {
      choice = { ...builtin, custom: false, legacy: false };
    } else if (selectedId === 'split') {
      choice = {
        id: 'split',
        name: '',
        baseURL: LEGACY_SPLIT_BASE_URL,
        defaultApiKeyEnv: source.apiKeyEnv ?? DEFAULT_API_KEY_ENV,
        requiresTokenPlanKey: true,
        custom: false,
        legacy: true,
      };
    } else {
      const custom = customEndpoints.find((entry) => entry.id === selectedId);
      if (custom === undefined) throw new Error(`${label}: unknown tokenPlanEndpoint "${selectedId}"`);
      choice = {
        id: custom.id,
        name: custom.name,
        baseURL: custom.baseURL,
        defaultApiKeyEnv: custom.apiKeyEnv ?? source.apiKeyEnv ?? DEFAULT_API_KEY_ENV,
        requiresTokenPlanKey: isTokenPlanEndpoint(custom.baseURL),
        custom: true,
        legacy: false,
      };
    }
  } else if (explicitBase !== undefined) {
    const builtin = endpointByBaseURL(explicitBase);
    const custom = customEndpoints.find((entry) => entry.baseURL === explicitBase);
    if (builtin !== undefined) {
      choice = { ...builtin, custom: false, legacy: false };
    } else if (custom !== undefined) {
      choice = {
        id: custom.id,
        name: custom.name,
        baseURL: custom.baseURL,
        defaultApiKeyEnv: custom.apiKeyEnv ?? source.apiKeyEnv ?? DEFAULT_API_KEY_ENV,
        requiresTokenPlanKey: false,
        custom: true,
        legacy: false,
      };
    } else {
      choice = {
        id: source.tokenPlanEndpoint ?? 'custom',
        name: '',
        baseURL: explicitBase,
        defaultApiKeyEnv: source.apiKeyEnv ?? DEFAULT_API_KEY_ENV,
        requiresTokenPlanKey: isTokenPlanEndpoint(explicitBase),
        custom: true,
        legacy: true,
        override: true,
      };
    }
  } else {
    choice = { ...endpointById(DEFAULT_ENDPOINT_ID), custom: false, legacy: false };
  }

  // A legacy custom baseURL remains pinned even when an endpoint id is set;
  // only built-in or saved custom card URLs follow the selected endpoint.
  if (explicitBase !== undefined
    && endpointByBaseURL(explicitBase) === undefined
    && !customEndpoints.some((entry) => entry.baseURL === explicitBase)) {
    choice = {
      id: selectedId !== '' ? selectedId : 'custom',
      name: '',
      baseURL: explicitBase,
      defaultApiKeyEnv: source.apiKeyEnv ?? DEFAULT_API_KEY_ENV,
      requiresTokenPlanKey: isTokenPlanEndpoint(explicitBase),
      custom: true,
      legacy: true,
      override: true,
    };
  }

  if (declared.length > 0 && explicitBase === undefined) {
    return {
      choice: { ...choice, id: source.tokenPlanEndpoint ?? choice.id },
      pinned: undefined,
      explicit: true,
      managed: false,
      declared,
    };
  }

  const pinned = choice.baseURL;
  const managed = choice.override !== true && !(declared.length > 0 && explicitBase !== undefined);
  return {
    choice,
    pinned,
    explicit: source.tokenPlanEndpoint !== undefined || explicitBase !== undefined,
    managed,
    declared: [],
  };
}

/**
 * Resolve the credential/endpoint pairs a route tries, in order.
 *
 * The selected endpoint pins the host. Explicit credential sources replace the
 * default reference; otherwise the profile's reference (or the endpoint's
 * default) is tried first, then the Settings-derived reference on the same
 * host. Keys never cross hosts automatically.
 * @param {object} source - configured provider profile.
 * @param {object} endpointFacts - resolved endpoint facts.
 * @param {string} label - diagnostic owner.
 * @returns {Array<{apiKeyEnv: string, baseURL: string, requiresTokenPlanKey: boolean}>} sources in order.
 */
function credentialSourcesOf(source, endpointFacts, label) {
  const entries = endpointFacts.declared.length > 0
    ? endpointFacts.declared.slice()
    : (() => {
      const baseURL = endpointFacts.pinned ?? endpointFacts.choice.baseURL;
      const first = source.apiKeyEnv ?? endpointFacts.choice.defaultApiKeyEnv ?? DEFAULT_API_KEY_ENV;
      const list = [{ apiKeyEnv: first, baseURL }];
      if (first !== DERIVED_API_KEY_ENV) list.push({ apiKeyEnv: DERIVED_API_KEY_ENV, baseURL });
      return list;
    })();
  const seen = new Set();
  const sources = [];
  for (const entry of entries) {
    const baseURL = endpoint(entry.baseURL, label);
    const key = `${baseURL}\u0000${entry.apiKeyEnv}`;
    if (seen.has(key)) continue;
    seen.add(key);
    sources.push({
      apiKeyEnv: credentialRef(entry.apiKeyEnv),
      baseURL,
      requiresTokenPlanKey: entry.requiresTokenPlanKey ?? isTokenPlanEndpoint(baseURL),
    });
  }
  if (sources.length === 0) throw new Error(`${label}: credentialSources must not be empty`);
  return sources;
}

/**
 * Resolve and validate every configured route without side effects.
 * @param {{providers: {get(): object}}} config - plugin configuration.
 * @param {string} [label] - diagnostic owner.
 */
export function assertServiceable(config, label = 'qwenai-cloud-cn') {
  resolveProfiles(structuredClone(config.providers.get()), label);
}

/**
 * Resolve one model against a route profile, falling back to a conservative
 * view for an id only discovery knows.
 * @param {object} profile - resolved provider profile.
 * @param {string} model - model id.
 * @returns {object} the resolved model.
 */
export function modelOf(profile, model) {
  return profile.models.find((candidate) => candidate.id === model) ?? fallbackModel(model, profile);
}
