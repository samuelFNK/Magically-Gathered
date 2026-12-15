const initialMonarch = { owner: null, choosing: false };

function monarchReducer(state, { type, player, recipient }) {
  if (type === 'toggle') {
    return state.owner === player ? initialMonarch : { owner: player, choosing: false };
  }
  // Ignore pending taps if another seat has already claimed the crown.
  if (state.owner !== player) return state;
  if (type === 'choose') return { owner: player, choosing: true };
  if (type === 'dismiss') return { owner: player, choosing: false };
  if (type === 'transfer' && state.choosing && recipient !== player) {
    return { owner: recipient, choosing: false };
  }
  return state;
}

module.exports = { initialMonarch, monarchReducer };
