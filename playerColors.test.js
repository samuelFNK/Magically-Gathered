const assert = require('node:assert/strict');
const { test } = require('node:test');
const { ink, palette, initialColors, assignColor, swapColor, pickerGrid } = require('./playerColors');

test('counter slots follow repeated swaps and reject competing player claims', () => {
  for (let count = 1; count <= 6; count++) {
    const changed = swapColor(palette, count, 0, palette[8]);
    assert.equal(changed[0], palette[8]);
    assert.equal(changed[8], palette[0]);
    assert.equal(swapColor(changed, count, count - 1, palette[8]), changed);
    const next = swapColor(changed, count, count - 1, palette[0]);
    assert.equal(next[8], changed[count - 1]);
    assert.equal(new Set(next).size, palette.length);
    assert.deepEqual(next.slice(count, 8), palette.slice(count, 8));
  }
});

test('picker titles have at least 7:1 contrast against player colors', () => {
  function luminance(hex) {
    const [r, g, b] = hex.slice(1).match(/../g).map(pair => {
      const channel = parseInt(pair, 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  for (const { name, color, foreground = ink } of palette) {
    const a = luminance(color);
    const b = luminance(foreground);
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    assert.ok(ratio >= 7, name + ' contrast is ' + ratio);
  }
});

test('menu color grids fit all ten options on compact and tall seats', () => {
  for (const [width, height, expected] of [[250, 150, 5], [390, 180, 5], [340, 360, 3], [760, 920, 3]]) {
    const { columns, size } = pickerGrid(width, height, 6);
    const rows = Math.ceil(palette.length / columns);
    assert.equal(columns, expected);
    assert.ok(size >= 42);
    assert.ok(columns * size + (columns + 1) * 6 <= width);
    assert.ok(rows * size + (rows + 1) * 6 <= height);
  }
});

test('all table sizes use the ten-color palette with Purple in seat six', () => {
  assert.deepEqual(palette.map(p => p.name),
    ['White', 'Emerald', 'Black', 'Red', 'Blue', 'Purple', 'Pink', 'Gold', 'Oak Brown', 'Light Blue']);
  assert.equal(palette[9].color, '#b8c5dc');
  assert.equal(new Set(palette.map(p => p.color)).size, 10);
  for (let count = 1; count <= 6; count++) {
    const players = initialColors(count);
    assert.equal(new Set(players.map(p => p.color)).size, count);
    for (const identity of players) assert.ok(palette.includes(identity));
  }
  assert.deepEqual(initialColors(6).map(p => p.name),
    ['White', 'Emerald', 'Black', 'Red', 'Blue', 'Purple']);
  for (const identity of palette.slice(6)) {
    assert.equal(assignColor(initialColors(6), 5, identity)[5], identity);
  }
});

test('a color can only be claimed once and the previous one becomes available', () => {
  const start = initialColors(4);
  const blue = palette[4];
  const changed = assignColor(start, 0, blue);
  assert.equal(changed[0], blue);
  assert.equal(assignColor(changed, 1, blue), changed);
  assert.equal(assignColor(changed, 1, start[0])[1], start[0]);
  assert.deepEqual(initialColors(4), start);
});
