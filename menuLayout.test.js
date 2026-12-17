const assert = require('node:assert/strict');
const { test } = require('node:test');
const { menuLayout } = require('./menuLayout');

test('menu cells keep two-player dimensions and the last row can scroll fully into view', () => {
  for (const height of [640, 800]) {
    const table = { width: 390, height };
    const layout = (w, h) => menuLayout(table, w, h, 7, 6, 4, 20);
    const reference = layout(386, height / 2 - 24);
    assert.equal(reference.columns, 2);
    assert.equal(reference.limit, 0);
    for (const width of [400, 240]) {
      const menu = layout(width, 170);
      assert.equal(menu.columns, width === 400 ? 2 : 1);
      assert.equal(menu.cellWidth, reference.cellWidth);
      assert.equal(menu.cellHeight, reference.cellHeight);
      assert.equal(menu.rows * (menu.cellHeight + 6) + 6 - menu.limit, 170);
    }
  }
});
