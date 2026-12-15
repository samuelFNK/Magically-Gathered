const palette = [
  { name: 'White', color: '#fff9e9' },
  { name: 'Green', color: '#78d5a1' },
  { name: 'Black', color: '#34343e', foreground: '#ffffff' },
  { name: 'Red', color: '#ff8177' },
  { name: 'Blue', color: '#80c6ff' },
  { name: 'Purple', color: '#bc9aff' },
  { name: 'Pink', color: '#ffadd8' },
  { name: 'Orange', color: '#ffae50' },
  { name: 'Brown', color: '#895638', foreground: '#ffffff' },
];

function initialColors(count) {
  return palette.slice(0, count);
}

function assignColor(players, player, identity) {
  // Check again when applying simultaneous selections from different seats.
  if (players.includes(identity) || !palette.includes(identity)) return players;
  return players.map((current, i) => i === player ? identity : current);
}

// Size both menu pickers against the full palette so switching between
// Color and Commander Damage never changes the button size.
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

module.exports = { palette, initialColors, assignColor, pickerGrid };
