const engines = {
  id: 'engines', name: 'Ready Engines', icon: '\u26A1\uFE0E',
  min: 0, max: 4, color: '#c0c0c0', maxColor: '#ff174d',
};

function nextValue(item, delta) {
  return Math.min(item.max ?? Infinity, Math.max(item.min ?? -Infinity, item.value + delta));
}

function counterColor(item) {
  return item.maxColor && item.value === item.max ? item.maxColor : item.color;
}

module.exports = { engines, nextValue, counterColor };
