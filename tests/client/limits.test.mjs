import assert from 'node:assert/strict';
import test from 'node:test';
import { parseLimits } from '../../src/client/provider.js';

test('model dialog accepts positive capacities and clears blank overrides', () => {
  assert.deepEqual(parseLimits({ contextWindow: '64000', maxTokens: '' }), { contextWindow: 64000 });
  assert.deepEqual(parseLimits({ contextWindow: '', maxTokens: '' }), {});
  assert.deepEqual(parseLimits({ maxTokens: 4096 }), { maxTokens: 4096 });
  for (const n of [0, -1, 2.5, 'invalid', Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => parseLimits({ contextWindow: n }), RangeError);
  }
  assert.throws(() => parseLimits({ contextWindow: 1024, maxTokens: 2048 }), RangeError);
});
