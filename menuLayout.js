function menuLayout(table, width, height, count, gap, divider, inset) {
  // Use the two-player seat as the reference even when this seat is rotated.
  const cellWidth = Math.min(width - 2 * gap, (table.width - divider - 3 * gap) / 2);
  const referenceRows = Math.ceil(count / 2);
  const cellHeight = Math.min(80,
    (table.height / 2 - divider - inset - (referenceRows + 1) * gap) / referenceRows);
  const columns = width >= 2 * cellWidth + 3 * gap ? 2 : 1;
  const rows = Math.ceil(count / columns);
  const contentWidth = columns * cellWidth + (columns - 1) * gap;
  const overflow = rows * (cellHeight + gap) + gap - height;
  return { cellWidth, cellHeight, columns, rows, contentWidth, limit: overflow > 1 ? overflow : 0 };
}

module.exports = { menuLayout };
