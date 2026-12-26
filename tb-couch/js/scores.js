// =========================================================
// SCORES.JS - the rules for a leaderboard, shared by all our games (Throttle Bots, Spare Parts Smash, Smashers).
// It doesn't draw or store anything: the game passes a list in and gets the new list back.
// Every run is stamped so it can go on a public board later without guessing where it came from.
// =========================================================
const Scores = {
  // id = tells two runs apart, at = when (ms), build = game build, phys = physics version the run was made with
  stamp(e, build, phys) { return Object.assign(e, { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), at: Date.now(), build, phys }); },
  // add a run: keeps the best `top` overall, and also the best `each` in every group (e.g. every bike),
  // so one fast bike can't push the others off the board
  add(list, e, cmp, group, top = 10, each = 5) {
    const all = [...list, e].sort(cmp), n = {};
    return all.filter((q, i) => { const g = q[group]; n[g] = (n[g] || 0) + 1; return i < top || n[g] <= each; });
  }
};
