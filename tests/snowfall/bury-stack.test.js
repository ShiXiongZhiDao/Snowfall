'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  MAX_STACK,
  nextStack,
  depthCaps,
  depositScale,
} = require('../../src/snowfall/weather/bury-stack');

test('repeated blizzards increase the stack level up to the limit', () => {
  assert.equal(nextStack(0), 1);
  assert.equal(nextStack(1), 2);
  assert.equal(nextStack(MAX_STACK), MAX_STACK);
  assert.equal(nextStack(undefined), 1);
  // A blizzard started while the old drift is still melting begins a fresh stack.
  assert.equal(nextStack(4, { clearing: true }), 1);
});

test('the first blizzard keeps the original ground and window caps', () => {
  const caps = depthCaps(1000, 1);
  assert.equal(caps.maxGroundSnow, Math.min(1000 * 0.08, 64) + (1000 * 0.36 - Math.min(1000 * 0.08, 64)) * 1);
  assert.equal(caps.maxWindowSnow, 24 + 22);
});

test('stacked blizzards raise the ground cap until the whole screen can be covered', () => {
  const height = 1000;
  const first = depthCaps(height, 1);
  const second = depthCaps(height, 2);
  const full = depthCaps(height, MAX_STACK);
  assert.ok(second.maxGroundSnow > first.maxGroundSnow);
  // the ground cap undulates to 70% of maxH, so full coverage needs headroom above 100%.
  assert.ok(full.maxGroundSnow * 0.7 >= height);
  assert.equal(depthCaps(height, MAX_STACK + 5).maxGroundSnow, full.maxGroundSnow);
  assert.ok(depthCaps(height, MAX_STACK).maxWindowSnow > first.maxWindowSnow);
});

test('no blizzard keeps the ambient caps and a single deposit multiplier', () => {
  const caps = depthCaps(1000, 0);
  assert.equal(caps.maxGroundSnow, Math.min(1000 * 0.08, 64));
  assert.equal(caps.maxWindowSnow, 24);
  assert.equal(depositScale(0), 1);
  assert.equal(depositScale(1), 1);
  assert.equal(depositScale(3), 3);
});
