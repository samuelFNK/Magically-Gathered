const { test } = require('node:test');
const assert = require('node:assert/strict');
const { engines, nextValue, counterColor } = require('./counters');

test('Ready Engines stays within 0–4 and turns red only at maximum speed', () => {
  const item = { ...engines, value: 0 };
  for (const [delta, expected] of [[-1, 0], [1, 1], [1, 2], [1, 3], [1, 4], [1, 4], [-1, 3]]) {
    item.value = nextValue(item, delta);
    assert.equal(item.value, expected);
    assert.equal(counterColor(item), expected === 4 ? '#ff174d' : '#c0c0c0');
  }
});

test('other counters retain unrestricted values', () => {
  assert.equal(nextValue({ value: 4 }, 1), 5);
  assert.equal(nextValue({ value: 0 }, -1), -1);
});
