// Fabric's measure() returns page coordinates, matching pageX/pageY on each
// finger. getBoundingClientRect() also includes the viewport offset.
function pageBounds(node) {
  let bounds;
  node.measure((_, __, width, height, left, top) => {
    bounds = { left, top, right: left + width, bottom: top + height };
  });
  return bounds;
}

function contains(bounds, x, y) {
  if (!bounds) return false;
  const { left, right, top, bottom } = bounds;
  return x >= left && x < right && y >= top && y < bottom;
}

// Undo the seat rotation once. Button bounds are measured within the visible
// page so neither the slide translation nor the rotation affects hit testing.
function targetAt(targets, panel, bounds, x, y) {
  const page = panel.page.current;
  if (!page) return;
  const { left, right, top, bottom } = bounds;
  const dx = x - (left + right) / 2;
  const dy = y - (top + bottom) / 2;
  const [u, v] = {
    '0deg': [dx, dy], '180deg': [-dx, -dy],
    '90deg': [dy, -dx], '-90deg': [-dy, dx],
  }[panel.rotate];
  const px = panel.width / 2 + u;
  const py = panel.height / 2 + v;
  if (panel.scroll && (py < 0 || py >= panel.height)) return;
  let life;
  let nearest;
  let best = Infinity;
  for (const target of targets.values()) {
    if (target.player !== panel.player) continue;
    // Only the main life view uses the full halves outside explicit buttons.
    if (target.lifeDelta) {
      if (!panel.open && target.lifeDelta === (u < 0 ? -1 : 1)) life = target;
      continue;
    }
    function checkBounds(left, top, width, height) {
      const gap = Math.hypot(
        Math.max(left - px, px - left - width, 0),
        Math.max(top - py, py - top - height, 0),
      );
      if (gap <= (panel.open && !panel.dismissPicker ? 2 : 0) && gap < best) {
        best = gap;
        nearest = target;
      }
    }
    target.node.measureLayout(page, checkBounds);
    if (best === 0) break;
  }
  return nearest ?? (panel.closeEditor ? { activate: panel.closeEditor } : life);
}

function createTouches(exit, frames = globalThis) {
  const panels = new Map();
  const targets = new Map();
  const active = new Map();
  const glides = new Map();

  function stopGlide(player) {
    if (!glides.has(player)) return false;
    frames.cancelAnimationFrame(glides.get(player));
    glides.delete(player);
    return true;
  }

  const stopPause = 100;
  function glide({ panel: { player, scroll }, time, speed, distance }) {
    const start = Date.now();
    const pause = start - time;
    if (pause >= stopPause || Math.abs(speed) < 0.08) return;
    const velocity = Math.max(-2, Math.min(2, speed)) * (1 - (pause / stopPause) ** 2);
    const from = scroll.offset + distance;
    const duration = 480 + Math.min(1, Math.abs(velocity) / 1.5) * 240;
    const to = Math.max(0, Math.min(scroll.limit, from + velocity * duration / 2));
    if (to === from) return;
    // Preserve release speed while easing to a stop exactly at the list boundary.
    const travel = to - from;
    const glideTime = 2 * travel / velocity;
    function tick() {
      const t = Math.min(1, (Date.now() - start) / glideTime);
      const offset = from + travel * t * (2 - t);
      scroll.set(Math.max(0, Math.min(scroll.limit, offset)));
      if (t >= 1 || offset <= 0 || offset >= scroll.limit) glides.delete(player);
      else glides.set(player, frames.requestAnimationFrame(tick));
    }
    glides.set(player, frames.requestAnimationFrame(tick));
  }
  let armed = false;
  let exitFinger = null;

  function disarmExit() {
    if (exitFinger !== null) {
      active.delete(exitFinger);
      exitFinger = null;
    }
    if (!armed) return;
    armed = false;
    exit.setArmed(false);
  }

  function pressExit() {
    if (armed) {
      disarmExit();
      exit.activate();
    } else {
      armed = true;
      exit.setArmed(true);
    }
  }

  function finish(id, released = false) {
    const touch = active.get(id);
    if (!touch) return;
    clearTimeout(touch.timer);
    active.delete(id);
    if (id === exitFinger) {
      exitFinger = null;
      if (released) pressExit();
      else disarmExit();
    } else if (touch.scrolling) {
      touch.panel.busy.current = false;
      if (released) glide(touch);
    } else if (touch.sliding) {
      const { panel, distance, speed } = touch;
      const commit = released && distance >= 36;
      panel.settle(commit ? !panel.open : panel.open, distance, speed);
    } else if (released && !touch.held && !touch.dragged) {
      touch.target?.activate();
    }
  }

  const cancel = id => finish(id);
  function cancelPlayer(player, except) {
    stopGlide(player);
    for (const [id, touch] of active) {
      if (id !== except && touch.panel?.player === player) cancel(id);
    }
  }

  function start({ identifier: id, pageX: x, pageY: y }) {
    if (active.has(id)) return;
    if (exit?.ref.current && contains(pageBounds(exit.ref.current), x, y)) {
      // Two overlapping fingers on X count as a single press.
      if (exitFinger !== null) return;
      exitFinger = id;
      active.set(id, { x, y });
      return;
    }
    disarmExit();
    let bounds;
    const panel = [...panels.values()].find(p => {
      bounds = pageBounds(p.node);
      return contains(bounds, x, y);
    });
    if (!panel || panel.busy.current) return;
    // Touching a moving list brakes it without activating the button underneath.
    const target = stopGlide(panel.player) ? null : targetAt(targets, panel, bounds, x, y);
    if (!target?.blessing) panel.cancelBlessing?.();
    if (panel.dismissPicker && !target) {
      panel.dismissPicker();
      return;
    }
    const touch = { panel, target: target?.disabled ? null : target, x, y, time: Date.now(), distance: 0, speed: 0 };
    active.set(id, touch);
    if (touch.target?.repeat) {
      function repeat() {
        touch.held = true;
        target.activate();
        touch.timer = setTimeout(repeat, repeatInterval);
      }
      touch.timer = setTimeout(repeat, holdDelay);
    }
  }

  function move({ identifier: id, pageX, pageY }) {
    const touch = active.get(id);
    if (!touch) return;
    if (!touch.panel) {
      if (!exit.ref.current || !contains(pageBounds(exit.ref.current), pageX, pageY)) cancel(id);
      return;
    }
    const dx = pageX - touch.x;
    const dy = pageY - touch.y;
    if (!touch.sliding && !touch.scrolling && Math.hypot(dx, dy) < 12) return;
    if (touch.panel.dismissPicker) {
      cancel(id);
      touch.panel.dismissPicker();
      return;
    }
    clearTimeout(touch.timer);
    touch.dragged = true;
    if (touch.held || touch.panel.closeEditor) return;

    const { player, rotate, open, height, busy, slide, scroll } = touch.panel;
    // Project the drag onto the player's local vertical axis.
    const down = { '0deg': dy, '180deg': -dy, '90deg': -dx, '-90deg': dx }[rotate];
    const across = Math.abs(rotate === '0deg' || rotate === '180deg' ? dx : dy);
    const travel = open ? down : -down;
    if (!touch.sliding && !touch.scrolling) {
      // Lock the gesture so reaching the top never closes the menu mid-scroll.
      const scrolling = scroll && (scroll.offset > 0 || down < 0);
      if ((scrolling ? Math.abs(down) : travel) <= across * 1.25) return;
      if (touch.target?.blessing) touch.panel.cancelBlessing?.();
      busy.current = true;
      touch.scrolling = !!scrolling;
      touch.sliding = !scrolling;
      cancelPlayer(player, id);
    }
    if (touch.scrolling) {
      const offset = Math.max(0, Math.min(scroll.limit, scroll.offset - down));
      const distance = offset - scroll.offset;
      const now = Date.now();
      if (distance !== touch.distance) {
        const elapsed = now - touch.time;
        const delta = distance - touch.distance;
        if (elapsed > 0) {
          const speed = delta / Math.max(8, elapsed);
          // Smooth a short final movement without carrying speed through a stop or reversal.
          touch.speed = elapsed < stopPause && speed * touch.speed > 0
            ? 0.55 * speed + 0.45 * touch.speed : speed;
        }
        touch.time = now;
        touch.distance = distance;
        scroll.set(offset);
      }
      return;
    }
    const distance = Math.min(height, Math.max(0, travel));
    const now = Date.now();
    if (distance !== touch.distance || now - touch.time > 80) {
      touch.speed = Math.abs(distance - touch.distance) / Math.max(1, now - touch.time);
      touch.time = now;
      touch.distance = distance;
      slide(open ? 1 - distance / height : distance / height);
    }
  }

  function end(event) {
    move(event);
    finish(event.identifier, true);
  }

  // The table is the only native touch target. Each finger keeps the seat
  // and action it started on, even if another player changes the layout.
  const dispatch = handle => event => {
    for (const finger of event.nativeEvent.changedTouches) handle(finger);
  };
  const handlers = {
    onTouchStart: dispatch(start),
    onTouchMove: dispatch(move),
    onTouchEnd: dispatch(end),
    onTouchCancel: dispatch(finger => cancel(finger.identifier)),
  };
  function stopAll() {
    for (const player of glides.keys()) stopGlide(player);
    active.forEach((_, id) => cancel(id));
    disarmExit();
  }
  return { panels, targets, handlers, start, move, end, cancel, cancelPlayer, stopAll, pressExit, disarmExit };
}

const holdDelay = 350;
const repeatInterval = 100;
module.exports = { createTouches, holdDelay, repeatInterval };
