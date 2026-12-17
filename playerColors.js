const ink = '#101522';
const lightBlue = '#b8c5dc';
const palette = [
  { name: 'White', color: '#fff9e9' },
  { name: 'Emerald', color: '#095844', foreground: '#ffffff' },
  { name: 'Black', color: '#34343e', foreground: '#ffffff' },
  { name: 'Red', color: '#891e38', foreground: '#ffffff' },
  { name: 'Blue', color: '#105784', foreground: '#ffffff' },
  { name: 'Purple', color: '#593382', foreground: '#ffffff' },
  { name: 'Pink', color: '#df95af' },
  { name: 'Gold', color: '#cda632' },
  { name: 'Oak Brown', color: '#533526', foreground: '#ffffff' },
  { name: 'Light Blue', color: lightBlue },
];

function initialColors(count) {
  return palette.slice(0, count);
}

function assignColor(players, player, identity) {
  // Check again when applying simultaneous selections from different seats.
  if (players.includes(identity) || !palette.includes(identity)) return players;
  return players.map((current, i) => i === player ? identity : current);
}

// Player seats occupy the first slots. Counters keep their slot across swaps.
function swapColor(slots, count, player, identity) {
  const target = slots.indexOf(identity);
  if (target < count) return slots;
  const next = slots.slice();
  next[target] = slots[player];
  next[player] = identity;
  return next;
}

// Keep button sizes consistent across all pickers.
function pickerGrid(width, height, gap) {
  const fit = columns => {
    const rows = Math.ceil(palette.length / columns);
    const size = Math.floor(Math.min(80,
      (width - (columns + 1) * gap) / columns,
      (height - (rows + 1) * gap) / rows));
    return { columns, size };
  };
  const square = fit(3);
  const wide = fit(5);
  return wide.size > square.size || (wide.size === square.size && width > height) ? wide : square;
}

module.exports = { ink, lightBlue, palette, initialColors, assignColor, swapColor, pickerGrid };
