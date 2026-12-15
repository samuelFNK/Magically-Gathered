function counterRows(items) {
  if (items.length <= 3) return [items, []];

  const top = items.slice(0, 2);
  const bottom = items.slice(2, 4);
  for (let i = 4; i < items.length; i++) {
    (i % 2 === 0 ? top : bottom).push(items[i]);
  }
  return [top, bottom];
}

function rowLayout(panelHeight, lifeFontSize, maxHeight, clearance = 0) {
  // Numerals occupy roughly the cap height of the system font.
  const space = (panelHeight - lifeFontSize * 0.76) / 2;
  const height = Math.min(maxHeight, Math.max(0, space - clearance));
  const centered = (space - height) / 2;
  const offset = centered >= clearance ? centered : (space - height + clearance) / 2;
  return { height, offset };
}

// Keep the crown in activation order without counting it against numeric capacity.
function withMonarch(counters, active) {
  if (active === !!counters.monarch) return counters;
  if (active) return { ...counters, monarch: { id: 'monarch' } };
  const next = { ...counters };
  delete next.monarch;
  return next;
}

function counterCount(counters) {
  return Object.keys(counters).filter(id => id !== 'monarch').length;
}

function tileSize(width, height, count, gap) {
  return Math.min(64, height, (width - (count + 1) * gap) / count);
}

module.exports = { counterRows, rowLayout, tileSize, withMonarch, counterCount };
