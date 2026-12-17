function counterRows(items) {
  if (items.some(item => item.id === 'blessing')) {
    const markers = items.filter(isMarker);
    const rows = [[markers[0]], markers.slice(1)];
    for (const item of items) {
      if (isMarker(item)) continue;
      const [top, bottom] = rows;
      const singleRow = items.length <= 3 && markers.length === 1;
      const row = singleRow || top.length <= bottom.length ? top : bottom;
      row.push(item);
    }
    return rows;
  }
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

function isMarker(item) {
  return item.id === 'monarch' || item.id === 'blessing';
}

function updateBlessing(counters, action) {
  const marker = counters.blessing;
  if (action === 'cancel' && !marker?.armed) return counters;
  if (action === 'press' && !marker) return counters;
  if ((action === 'toggle' && marker) || (action === 'press' && marker.armed)) {
    const next = { ...counters };
    delete next.blessing;
    return next;
  }
  return { ...counters, blessing: { id: 'blessing', armed: action === 'press' } };
}

function counterCount(counters) {
  return Object.keys(counters).filter(id => id !== 'monarch' && id !== 'blessing').length;
}

function tileSize(width, height, count, gap) {
  return Math.min(64, height, (width - (count + 1) * gap) / count);
}

module.exports = { counterRows, rowLayout, tileSize, withMonarch, counterCount, updateBlessing };
