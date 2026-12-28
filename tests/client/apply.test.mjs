import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { compactPlanMask } from '../../src/client/icons.js';

function loadClient() {
  const code = fs.readFileSync(new URL('../../lib/client.js', import.meta.url), 'utf8');
  let factory;
  const styles = [];
  const document = {
    querySelector: () => null,
    getElementById: () => null,
    createElement: () => ({ dataset: {}, textContent: '', remove() {} }),
    head: { appendChild: (tag) => styles.push(tag) },
  };
  const sandbox = {
    console,
    document,
    window: { __ModuleLoader__: { load: (entry) => { factory = entry.factory; } } },
    navigator: { language: 'zh-CN' },
    fetch: async () => ({ ok: true, json: async () => ({}) }),
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    URL,
    AbortSignal,
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox);
  return { module: factory((name) => (name === 'react'
    ? { createElement() {}, useState: (value) => [value, () => {}], useEffect() {}, useRef: (value) => ({ current: value }), useCallback: (fn) => fn }
    : { createPortal() {} })), styles };
}

test('client activation registers the provider key card and compact Qwen model icon', () => {
  const { module: client, styles } = loadClient();
  const slots = [];
  const ctx = {
    effect: (fn) => fn(),
    locale: { register: () => () => {}, bind: () => (key) => key },
    slots: {
      inject: (_name, callback) => callback(),
      register: (spec, component) => {
        slots.push([spec, component]);
        return () => {};
      },
    },
    remote: { settings: {}, credentials: {}, $on: () => () => {} },
    layout: {},
    get: () => undefined,
  };
  client.apply(ctx);
  assert.deepEqual([...client.inject], [
    'slots', 'locale', 'layout', 'remote', 'remote.settings', 'remote.credentials',
  ]);
  const card = slots.find(([spec]) => spec.name === 'settings.models.provider-card');
  assert.equal(card?.[0]?.key, 'qwenplan-usage');
  assert.equal(card?.[1]?.name, 'ProviderKeyCard');
  assert.equal(slots.filter(([spec]) => spec.name === 'settings.models.provider-card').length, 1);

  // Installed profiles execute the committed bundle. Check that its icon
  // follows DSH's compact state and only targets the active Qwen provider.
  const css = styles.find(tag => tag.id === 'dsh-qwenplan-usage-selector-accent')?.textContent;
  const iconRule = css?.split('}').find(rule => rule.includes(compactPlanMask));
  assert.ok(iconRule);
  assert.match(iconRule, /\[data-provider-id="qwenai-cloud-cn"\]/);
  assert.match(iconRule, /display:\s*var\(--dsh-composer-model-icon-display,\s*none\)/);
});
