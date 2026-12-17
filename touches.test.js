const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createTouches } = require('./touches');

function seat(touches, player, rotate, open = false) {
  const left = player * 100;
  const node = { measure: hit => hit(0, 0, 100, 100, left, 0) };
  const panel = {
    player, node, rotate, open, width: 100, height: 100, page: { current: node },
    busy: { current: false }, taps: 0,
    slide(value) { panel.progress = value; },
    settle(value) {
      panel.open = value;
      panel.progress = Number(value);
      panel.busy.current = false;
    },
  };
  touches.panels.set(player, panel);
  const button = { measureLayout: (_, hit) => hit(0, 0, 100, 100) };
  touches.targets.set(player, { player, node: button, repeat: true, activate: () => panel.taps++ });
  return { panel, point: (x = 0, y = 0) => ({ identifier: player, pageX: left + 50 + x, pageY: 50 + y }) };
}

test('only another control in the same seat cancels blessing removal', () => {
  const touches = createTouches();
  const local = seat(touches, 0, '90deg');
  const other = seat(touches, 1, '0deg');
  let cancelled = 0;
  local.panel.cancelBlessing = () => cancelled++;
  touches.targets.get(0).blessing = true;
  for (const { point } of [other, local]) {
    touches.start(point());
    touches.end(point());
  }
  assert.equal(cancelled, 0);
  touches.targets.get(0).blessing = false;
  touches.start(local.point());
  touches.end(local.point());
  assert.equal(cancelled, 1);
  assert.equal(local.panel.taps, 2);
});

test('a scrolled menu button remains tappable up to the seat edge', () => {
  const touches = createTouches();
  const { panel, point } = seat(touches, 0, '0deg', true);
  panel.scroll = { offset: 30, limit: 100, set() {} };
  touches.targets.get(0).node.measureLayout = (_, hit) => hit(0, -20, 100, 25);
  touches.start(point(0, -49));
  touches.end(point(0, -49));
  assert.equal(panel.taps, 1);
});

test('a flick coasts, a touch brakes without selecting, and a pause stops momentum', t => {
  let now = 0;
  t.mock.method(Date, 'now', () => now);
  let frame;
  const touches = createTouches(null, {
    requestAnimationFrame(callback) { frame = callback; return 1; },
    cancelAnimationFrame() { frame = null; },
  });
  const { panel, point } = seat(touches, 0, '0deg', true);
  let offset = 0;
  function flick(pause) {
    panel.scroll = { offset, limit: 600, set: value => { offset = value; } };
    touches.start(point());
    now += 40;
    touches.move(point(0, -40));
    now += pause;
    touches.end(point(0, -40));
  }
  flick(0);
  assert.equal(offset, 40);
  now += 50;
  frame();
  assert.ok(offset > 40);
  touches.start(point());
  touches.end(point());
  assert.equal(frame, null);
  assert.equal(panel.taps, 0);
  const before = offset;
  flick(100);
  assert.equal(offset, before + 40);
  assert.equal(frame, null);
  flick(0);
  now += 700;
  frame();
  assert.ok(Math.abs(offset - (before + 400)) < 0.001);
  panel.scroll = { ...panel.scroll, offset: 60 };
  touches.start(point());
  now += 40;
  touches.end(point(0, 40));
  now += 100;
  frame();
  assert.equal(offset, 0);
  assert.equal(panel.open, true);

  // A gentle drag with a brief pause at release still coasts.
  panel.scroll = { ...panel.scroll, offset: 0 };
  touches.start(point());
  now += 120;
  touches.move(point(0, -18));
  now += 40;
  touches.end(point(0, -18));
  now += 100;
  frame();
  assert.ok(offset > 18 && offset < 45);
});

test('one hard swipe reaches the bottom of a long menu with a smooth slowdown', t => {
  let now = 0;
  let frame;
  t.mock.method(Date, 'now', () => now);
  const touches = createTouches(null, {
    requestAnimationFrame(callback) { frame = callback; return 1; },
  });
  const { panel, point } = seat(touches, 0, '0deg', true);
  let offset = 0;
  panel.scroll = { offset, limit: 510, set: value => { offset = value; } };
  touches.start(point(0, 40));
  now += 50;
  touches.end(point(0, -40));
  let lastStep = Infinity;
  while (offset < 510 && now < 850) {
    const previous = offset;
    now += 50;
    frame();
    assert.ok(offset > previous && offset - previous < lastStep);
    lastStep = offset - previous;
  }
  assert.equal(offset, 510);
  assert.equal(panel.open, true);
});

test('scrolling to the top requires a separate swipe to close at every seat rotation', t => {
  t.mock.method(Date, 'now', () => 0);
  for (const [rotate, x, y] of [['0deg', 0, 1], ['180deg', 0, -1], ['90deg', -1, 0], ['-90deg', 1, 0]]) {
    const touches = createTouches();
    const { panel, point } = seat(touches, 0, rotate, true);
    let offset = 0;
    function drag(...distances) {
      panel.scroll = { offset, limit: 70, set: value => { offset = value; } };
      touches.start(point());
      for (const d of distances) touches.move(point(x * d, y * d));
      const end = distances.at(-1);
      touches.end(point(x * end, y * end));
      assert.equal(panel.busy.current, false);
    }
    drag(-100);
    assert.equal(offset, 70);
    drag(30, 15);
    assert.equal(offset, 55);
    drag(70, 120);
    assert.equal(offset, 0);
    assert.equal(panel.open, true);
    drag(45);
    assert.equal(panel.open, false);
    assert.equal(panel.taps, 0);
  }
});

test('opponent buttons include all edges and corners on each rotated page', () => {
  for (const rotate of ['0deg', '180deg', '90deg', '-90deg']) {
    const touches = createTouches();
    const { panel, point } = seat(touches, 1, rotate, true);
    panel.width = 96;
    panel.height = 76;
    const yellow = { measureLayout(page, hit) {
      assert.equal(page, panel.page.current);
      hit(54, 41, 32, 24);
    } };
    touches.targets.set(1, { player: 1, node: yellow, activate: () => panel.taps++ });
    for (const x of [6, 22, 38]) {
      for (const y of [3, 15, 27]) {
        const coords = {
          '0deg': [x, y], '180deg': [-x, -y], '90deg': [-y, x], '-90deg': [y, -x],
        }[rotate];
        const tap = point(...coords);
        touches.start(tap);
        touches.end(tap);
      }
    }
    assert.equal(panel.taps, 9, rotate);
  }
});

function event(...changedTouches) {
  return { nativeEvent: { changedTouches } };
}

test('the full color square accepts taps and a swipe cancels selection', () => {
  const touches = createTouches();
  const { point, panel } = seat(touches, 0, '90deg', true);
  let selections = 0;
  touches.targets.set(0, {
    player: 0,
    node: { measureLayout: (_, hit) => hit(32, 32, 36, 36) },
    activate: () => selections++,
  });
  const { onTouchStart, onTouchEnd } = touches.handlers;
  for (const x of [-18, 0, 18]) {
    for (const y of [-18, 0, 18]) {
      onTouchStart(event(point(x, y)));
      onTouchEnd(event(point(x, y)));
    }
  }
  assert.equal(selections, 9);
  onTouchStart(event(point()));
  onTouchEnd(event(point(-40)));
  assert.equal(panel.open, false);
  assert.equal(selections, 9);
});

test('all nine color buttons hit across their full area with a shifted viewport', () => {
  for (const rotate of ['0deg', '90deg', '180deg', '-90deg']) {
    const touches = createTouches();
    const { panel } = seat(touches, 0, rotate, true);
    const sideways = rotate === '90deg' || rotate === '-90deg';
    const w = sideways ? 180 : 260;
    const h = sideways ? 260 : 180;
    const left = 183;
    const top = 295;
    panel.width = 256;
    panel.height = 176;
    panel.node = {
      measure: hit => hit(0, 0, w, h, left, top),
      getBoundingClientRect: () => ({
        left: left + 18, top: top - 24, right: left + w + 18, bottom: top + h - 24,
      }),
    };
    const hits = [];
    const cells = Array.from({ length: 9 }, (_, i) => {
      const x = i < 5 ? 30 + i * 40 : 50 + (i - 5) * 40;
      const y = i < 5 ? 84 : 124;
      touches.targets.set(i, {
        player: 0, node: { measureLayout: (_, hit) => hit(x, y, 36, 36) },
        activate: () => hits.push(i),
      });
      return { x, y };
    });
    cells.forEach(({ x, y }, i) => {
      for (const u of [0, 1, 18, 35, 36]) {
        for (const v of [0, 1, 18, 35, 36]) {
          const a = x + u - 128;
          const b = y + v - 88;
          const [dx, dy] = {
            '0deg': [a, b], '90deg': [-b, a], '180deg': [-a, -b], '-90deg': [b, -a],
          }[rotate];
          const tap = event({ identifier: 3, pageX: left + w / 2 + dx, pageY: top + h / 2 + dy });
          touches.handlers.onTouchStart(tap);
          touches.handlers.onTouchEnd(tap);
          assert.deepEqual(hits.splice(0), [i], rotate + ' cell ' + i);
        }
      }
    });
  }
});

test('color taps follow the measured button after the palette wraps', () => {
  const touches = createTouches();
  const { point, panel } = seat(touches, 0, '0deg', true);
  let bounds = [60, 10, 30, 30];
  touches.targets.set(0, {
    player: 0,
    node: { measureLayout(page, hit) {
      assert.equal(page, panel.page.current);
      hit(...bounds);
    } },
    activate: () => panel.taps++,
  });
  function tap(x, y) {
    touches.start(point(x, y));
    touches.end(point(x, y));
  }
  tap(25, -25);
  bounds = [10, 60, 30, 30];
  tap(25, -25);
  assert.equal(panel.taps, 1);
  tap(-40, 10);
  tap(-10, 40);
  assert.equal(panel.taps, 3);
});

test('four seats select colors in one batch or staggered, in either release order', () => {
  const { initialColors, assignColor, palette } = require('./playerColors');
  for (const batched of [true, false]) {
    for (const reverse of [true, false]) {
      const touches = createTouches();
      let players = initialColors(4);
      const taps = ['90deg', '-90deg', '0deg', '180deg'].map((angle, player) => {
        const { point } = seat(touches, player, angle, true);
        touches.targets.set(player, {
          player,
          node: { measureLayout: (_, hit) => hit(50, 62, 30, 30) },
          activate: () => { players = assignColor(players, player, palette[5 + player]); },
        });
        const coords = [[-27, 15], [27, -15], [15, 27], [-15, -27]];
        return { ...point(...coords[player]), identifier: 17 - player * 3 };
      });
      const { onTouchStart, onTouchEnd } = touches.handlers;
      if (batched) onTouchStart(event(...taps));
      else taps.forEach(tap => onTouchStart(event(tap)));
      if (reverse) taps.reverse();
      if (batched) onTouchEnd(event(...taps));
      else taps.forEach(tap => onTouchEnd(event(tap)));
      assert.deepEqual(players, palette.slice(5, 9));
    }
  }
});

test('canceling one finger leaves other players and exit independent', () => {
  let exits = 0;
  const ref = { current: { measure: hit => hit(0, 0, 20, 20, 90, 40) } };
  let armed = false;
  const touches = createTouches({ ref, activate: () => exits++, setArmed: value => { armed = value; } });
  const a = seat(touches, 0, '0deg');
  const b = seat(touches, 1, '180deg');
  const exit = { identifier: 7, pageX: 100, pageY: 50 };
  const { onTouchStart, onTouchEnd, onTouchCancel } = touches.handlers;
  onTouchStart(event(a.point(), b.point(), exit));
  onTouchCancel(event(a.point()));
  onTouchEnd(event(a.point(), b.point(), { ...exit, pageY: 70 }));
  assert.deepEqual([a.panel.taps, b.panel.taps, exits], [0, 1, 0]);
  onTouchStart(event(exit));
  onTouchEnd(event(exit));
  assert.equal(armed, true);
  assert.equal(exits, 0);
  onTouchStart(event(exit));
  onTouchEnd(event(exit));
  assert.equal(exits, 1);
});

test('exit needs separate presses and any outside touch disarms it without eating the tap', () => {
  const ref = { current: { measure: hit => hit(0, 0, 48, 48, 26, 26) } };
  const states = [];
  const touches = createTouches({ ref, setArmed: v => states.push(v), activate: () => states.push('exit') });
  const { point, panel } = seat(touches, 0, '0deg');
  const { onTouchStart, onTouchEnd } = touches.handlers;
  const x = point();
  const second = { ...x, identifier: 1 };
  onTouchStart(event(x, second));
  onTouchEnd(event(x, second));
  assert.deepEqual(states, [true]);
  const outside = point(-40);
  onTouchStart(event(outside));
  assert.deepEqual(states, [true, false]);
  onTouchEnd(event(outside));
  assert.equal(panel.taps, 1);
  touches.start(x);
  touches.end(x);
  touches.start(second);
  touches.start(point(0, -60));
  touches.end(second);
  assert.deepEqual(states, [true, false, true, false]);
});

test('menu pickers dismiss only on outside taps in the same seat', () => {
  const touches = createTouches();
  const a = seat(touches, 0, '0deg', true);
  const b = seat(touches, 1, '180deg', true);
  let dismissed = 0;
  a.panel.dismissPicker = () => dismissed++;
  const selections = [];
  for (const [id, left, disabled] of [[0, 10, false], [2, 55, true]]) {
    touches.targets.set(id, {
      player: 0, node: { measureLayout: (_, hit) => hit(left, 30, 39, 40) },
      disabled, activate: () => selections.push(id),
    });
  }
  function tap(point) {
    touches.start(point);
    touches.end(point);
  }
  tap(b.point());
  tap(a.point(20));
  tap(a.point(-1));
  assert.equal(b.panel.taps, 1);
  assert.deepEqual(selections, [0]);
  assert.equal(dismissed, 0);
  tap(a.point());
  assert.equal(dismissed, 1);
  assert.equal(a.panel.open, true);
  assert.deepEqual(selections, [0]);
});

test('the entire numbered square opens the editor and surrounding taps change HP', () => {
  const touches = createTouches();
  const { point } = seat(touches, 0, '0deg');
  const hits = [];
  for (const lifeDelta of [-1, 1]) {
    touches.targets.set('life' + lifeDelta, {
      player: 0, lifeDelta, repeat: true, activate: () => hits.push(lifeDelta),
    });
  }
  touches.targets.set(0, {
    player: 0, node: { measureLayout: (_, hit) => hit(30, 5, 40, 40) },
    activate: () => hits.push('edit'),
  });
  for (const x of [-21, -20, -9, 0, 9, 20, 21]) {
    touches.start(point(x, -25));
    touches.end(point(x, -25));
  }
  assert.deepEqual(hits, [-1, 'edit', 'edit', 'edit', 'edit', 'edit', 1]);
});

test('equal square editor targets adjust on their edges and close outside in every orientation', () => {
  for (const rotate of ['0deg', '180deg', '90deg', '-90deg']) {
    const touches = createTouches();
    const { point, panel } = seat(touches, 1, rotate);
    const hits = [];
    panel.closeEditor = () => hits.push('background');
    touches.targets.set(1, {
      player: 1, node: { measureLayout: (_, hit) => hit(35, 35, 30, 30) },
      activate: () => hits.push('close'),
    });
    for (const delta of [-1, 1]) {
      touches.targets.set('side' + delta, {
        player: 1, node: { measureLayout: (_, hit) => hit(35 + delta * 33, 35, 30, 30) },
        repeat: true, activate: () => hits.push(delta),
      });
    }
    for (const [x, y] of [[-48, -15], [48, 15], [0, 0], [-33, 16], [33, -16], [17, 0], [-49, 0]]) {
      const tap = point(...{
        '0deg': [x, y], '180deg': [-x, -y], '90deg': [-y, x], '-90deg': [y, -x],
      }[rotate]);
      touches.start(tap);
      touches.end(tap);
    }
    assert.deepEqual(hits, [-1, 1, 'close', 'background', 'background', 'background', 'background']);
  }
});

test('leaving the editor stops repeats only for that player', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const touches = createTouches();
  const a = seat(touches, 0, '0deg');
  const b = seat(touches, 1, '0deg');
  a.panel.closeEditor = () => assert.fail('holding a sign should keep the editor open');
  touches.start(a.point());
  touches.start(b.point());
  t.mock.timers.tick(350);
  touches.cancelPlayer(0);
  t.mock.timers.tick(100);
  touches.end(a.point());
  touches.end(b.point());
  assert.deepEqual([a.panel.taps, b.panel.taps], [1, 2]);
});

test('empty areas beside both rows use the rotated life controls', () => {
  const touches = createTouches();
  const { point, panel } = seat(touches, 0, '90deg');
  touches.targets.clear();
  const hits = [];
  for (const lifeDelta of [-1, 1]) {
    touches.targets.set(lifeDelta, {
      player: 0, lifeDelta, repeat: true, activate: () => hits.push(lifeDelta),
    });
  }
  for (const x of [-45, 45]) {
    for (const y of [-40, 40]) {
      touches.start(point(x, y));
      touches.end(point(x, y));
    }
  }
  panel.open = true;
  touches.start(point());
  touches.end(point());
  assert.deepEqual(hits, [-1, 1, -1, 1]);
});

test('counter order rebalances at four and alternates thereafter', () => {
  const { counterRows } = require('./counterRows');
  const items = [1, 2, 3, 4, 5, 6];
  assert.deepEqual(counterRows(items.slice(0, 3)), [[1, 2, 3], []]);
  assert.deepEqual(counterRows(items.slice(0, 4)), [[1, 2], [3, 4]]);
  assert.deepEqual(counterRows(items.slice(0, 5)), [[1, 2, 5], [3, 4]]);
  assert.deepEqual(counterRows(items), [[1, 2, 5], [3, 4, 6]]);
  assert.deepEqual(counterRows([2, 4, 6]), [[2, 4, 6], []]);
});

test('simultaneous swipes use each seat orientation and suppress taps', () => {
  const touches = createTouches();
  const seats = ['0deg', '180deg', '90deg', '-90deg'].map((angle, i) => seat(touches, i, angle));
  const up = [[0, -40], [0, 40], [40, 0], [-40, 0]];
  for (const direction of [1, -1]) {
    seats.forEach(({ point }) => touches.start(point()));
    seats.forEach(({ point, panel }, i) => {
      const drag = point(...up[i].map(n => n * direction));
      touches.move(drag);
      assert.equal(panel.progress, direction === 1 ? 0.4 : 0.6);
      assert.equal(panel.open, direction !== 1);
      touches.end(drag);
      assert.equal(panel.open, direction === 1);
      assert.equal(panel.taps, 0);
    });
  }
});

test('drag follows reversals, clamps at the edge and resets on cancellation', () => {
  const touches = createTouches();
  const { panel, point } = seat(touches, 0, '0deg');
  touches.start(point());
  touches.move(point(0, -120));
  assert.equal(panel.progress, 1);
  touches.move(point(0, -5));
  assert.equal(panel.progress, 0.05);
  touches.end(point(0, -5));
  assert.equal(panel.progress, 0);
  touches.start(point());
  touches.move(point(0, -45));
  touches.cancel(0);
  assert.equal(panel.progress, 0);
  assert.equal(panel.busy.current, false);
  assert.equal(panel.taps, 0);
});

test('release taps once, drags and cancellations do nothing', () => {
  const touches = createTouches();
  const { panel, point } = seat(touches, 0, '0deg');
  touches.start(point());
  assert.equal(panel.taps, 0);
  touches.end(point(2, 4));
  for (const drag of [[0, -24], [45, -40], [0, 42]]) {
    touches.start(point());
    touches.move(point(...drag));
    touches.end(point());
  }
  touches.start(point());
  touches.stopAll();
  touches.end(point());
  assert.equal(panel.taps, 1);
  assert.equal(panel.open, false);
});

test('holding repeats until movement without opening a menu', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const touches = createTouches();
  const { panel, point } = seat(touches, 0, '0deg');
  touches.start(point());
  t.mock.timers.tick(350);
  t.mock.timers.tick(100);
  touches.move(point(0, -40));
  t.mock.timers.tick(200);
  touches.end(point());
  assert.equal(panel.taps, 2);
  assert.equal(panel.open, false);
});
