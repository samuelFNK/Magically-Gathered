const assert = require('node:assert/strict');
const { test } = require('node:test');
const { initialMonarch, monarchReducer } = require('./monarch');
const { createTouches } = require('./touches');
const { counterRows, tileSize, withMonarch, counterCount, updateBlessing } = require('./counterRows');

test('blessing and monarch occupy opposite rows in activation order', () => {
  const counters = { poison: { id: 'poison', value: 3 } };
  const blessed = updateBlessing(counters, 'toggle');
  const crowned = withMonarch(counters, true);
  for (const [both, first, second] of [
    [withMonarch(blessed, true), 'blessing', 'monarch'],
    [updateBlessing(crowned, 'toggle'), 'monarch', 'blessing'],
  ]) {
    const [top, bottom] = counterRows(Object.values(both));
    assert.equal(top[0].id, first);
    assert.equal(bottom[0].id, second);
    assert.equal(counterCount(both), 1);
    assert.deepEqual(withMonarch(both, false), blessed);
    assert.deepEqual(updateBlessing(both, 'toggle'), crowned);
  }
});

test('blessing requires two uninterrupted presses to remove from the life screen', () => {
  const blessed = updateBlessing({}, 'toggle');
  const armed = updateBlessing(blessed, 'press');
  assert.equal(armed.blessing.armed, true);
  assert.deepEqual(updateBlessing(armed, 'cancel'), blessed);
  assert.deepEqual(updateBlessing(armed, 'press'), {});
});

test('Monarch joins the current row order and leaves numeric values and sizing intact', () => {
  const counters = { poison: { id: 'poison', value: 7 }, a: { id: 'a', value: 3 } };
  const crowned = withMonarch(counters, true);
  const before = tileSize(260, 55, Object.keys(counters).length, 6);
  const after = tileSize(260, 55, Object.keys(crowned).length, 6);
  assert.equal(after, before);
  assert.ok(after * 3 + 12 <= 260);
  const next = { ...crowned, b: { id: 'b' } };
  const rows = counterRows(Object.values(next)).map(row => row.map(item => item.id));
  assert.deepEqual(rows, [['poison', 'a'], ['monarch', 'b']]);
  assert.equal(counterCount(crowned), 2);
  assert.deepEqual(withMonarch(crowned, false), counters);
});

test('only one seat owns Monarch and each recipient can pass it on or toggle it off', () => {
  let state = monarchReducer(initialMonarch, { type: 'toggle', player: 0 });
  for (let player = 0; player < 5; player++) {
    state = monarchReducer(state, { type: 'choose', player });
    state = monarchReducer(state, { type: 'transfer', player, recipient: player + 1 });
    assert.deepEqual(state, { owner: player + 1, choosing: false });
  }
  assert.deepEqual(monarchReducer(state, { type: 'toggle', player: 5 }), initialMonarch);
});

test('a late selection cannot transfer a crown claimed by another player', () => {
  const state = monarchReducer({ owner: 0, choosing: true }, { type: 'toggle', player: 1 });
  assert.deepEqual(state, { owner: 1, choosing: false });
  assert.equal(monarchReducer(state, { type: 'transfer', player: 0, recipient: 2 }), state);
});

test('only a recipient tap transfers the crown and outside taps dismiss only in the owning seat', () => {
  const touches = createTouches();
  let state = { owner: 0, choosing: true };
  const act = (type, recipient) => { state = monarchReducer(state, { type, player: 0, recipient }); };
  touches.panels.set(0, {
    player: 0, width: 100, height: 100, rotate: '0deg', page: { current: {} }, busy: { current: false },
    node: { measure: hit => hit(0, 0, 100, 100, 0, 0) },
    dismissPicker: () => act('dismiss'),
  });
  touches.targets.set(1, {
    player: 0, node: { measureLayout: (_, hit) => hit(30, 30, 40, 40) },
    activate: () => act('transfer', 1),
  });
  function tap(pageX) {
    const finger = { identifier: 0, pageX, pageY: 50 };
    touches.start(finger);
    touches.end(finger);
  }
  tap(150);
  assert.deepEqual(state, { owner: 0, choosing: true });
  tap(10);
  assert.deepEqual(state, { owner: 0, choosing: false });
  act('choose');
  tap(50);
  assert.deepEqual(state, { owner: 1, choosing: false });
});
