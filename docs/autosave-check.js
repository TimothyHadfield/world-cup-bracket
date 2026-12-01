// Autosave checks: every reload starts a new jsdom page with the same stored data.
// Run from the repo root with jsdom available: NODE_PATH=<folder>/node_modules node docs/autosave-check.js [html]
const fs = require('fs'), { JSDOM, VirtualConsole } = require('jsdom');
const html = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
let store = {}, n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
function open(broken) {
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'http://localhost/', virtualConsole: new VirtualConsole(), beforeParse(w) {
    if (broken) Object.defineProperty(w, 'localStorage', { get() { throw new Error('blocked'); } });
    else for (const k in store) w.localStorage.setItem(k, store[k]); } });
  const w = dom.window;
  return new Promise(res => w.addEventListener('load', () => res({ w, $: id => w.document.getElementById(id), ev: s => w.eval(s),
    type(id, v) { const i = w.document.getElementById(id); i.value = v; i.dispatchEvent(new w.Event('input', { bubbles: true })); },
    close() { store = {}; for (let i = 0; i < w.localStorage.length; i++) store[w.localStorage.key(i)] = w.localStorage.getItem(w.localStorage.key(i)); w.close(); } })));
}
const score = (p, id, a, b) => { p.type('score1-' + id, a); p.type('score2-' + id, b); };
const part = (p, k) => JSON.stringify(p.ev('gameState.' + k));
(async () => {
  // a whole tournament survives a reload, with no Save press
  let p = await open();
  for (const x of ['Ann', "O'Brien"]) { p.$('new-player-name').value = x; p.ev('addPlayer()'); }
  const ids = p.ev('Object.keys(gameState.groupMatches)');
  ids.forEach((id, i) => { p.ev(`updateMatchPlayer('${id}',1,'Ann')`); score(p, id, (i * 7) % 4 + 1, i % 2); p.ev(`submitMatch('${id}')`); });
  const ko = ['R32_1', 'R32_2'];
  for (const id of ko) { p.ev(`openKnockoutModal('${id}')`); p.$('modal-score1').value = 2; p.$('modal-score2').value = 1; p.ev(`submitKnockoutMatch('${id}')`); }
  const all = p.ev('JSON.stringify(gameState)');
  p.close(); p = await open();
  ok(p.ev('JSON.stringify(gameState)') === all, `${ids.length} group + 2 knockout results come back after a reload`);
  // each kind of edit saves on its own
  p.ev("resetKnockoutMatch('R32_2')"); p.close(); p = await open();
  ok(p.ev("gameState.knockoutMatches.R32_2.completed") === false && p.ev("gameState.knockoutMatches.R32_1?.completed"), 'knockout reset kept');
  p.ev(`resetMatch('${ids[0]}')`); p.close(); p = await open();
  ok(p.ev(`gameState.groupMatches['${ids[0]}'].completed`) === false && p.ev(`gameState.groupMatches['${ids[1]}'].completed`), 'group reset kept');
  p.ev("removePlayer('Ann')"); p.close(); p = await open();
  ok(part(p, 'players') === `["O'Brien"]`, 'player removal kept');
  p.ev(`updateMatchPlayer('${ids[0]}',2,"O'Brien")`); p.close(); p = await open();
  ok(p.ev(`gameState.groupMatches['${ids[0]}'].player2`) === "O'Brien", 'player pick kept');
  p.type('score1-' + ids[0], '4'); p.close(); p = await open();
  ok(p.$('score1-' + ids[0]).value === '4', 'typed but unsubmitted score kept');
  // Save / Load still go back to the last Save
  p.ev('saveData()'); const saved = p.ev('JSON.stringify(gameState)');
  p.ev("removePlayer(\"O'Brien\")"); p.close(); p = await open();
  ok(part(p, 'players') === '[]', 'newer autosave wins on reload');
  p.ev('loadProgress()'); ok(p.ev('JSON.stringify(gameState)') === saved, 'Load Progress goes back to the last Save');
  p.close(); p = await open(); ok(p.ev('JSON.stringify(gameState)') === saved, 'and stays after a reload');
  // Reset All clears everything
  const r = p.ev('resetAll()'); p.$('confirm-ok').click(); await r; p.close(); p = await open();
  ok(p.ev('gameState.players.length') === 0 && !p.ev('Object.values(gameState.groupMatches).some(m=>m.completed)') && !store.worldcup2026, 'Reset All stays reset');
  p.close();
  // an old save (only the Save button's key) loads, and is not changed until Save is pressed
  store = { worldcup2026: all }; p = await open();
  ok(p.ev('JSON.stringify(gameState)') === all, 'old save loads'); p.$('new-player-name').value = 'New'; p.ev('addPlayer()'); p.close();
  ok(store.worldcup2026 === all, 'old save left alone by autosave'); p = await open(); ok(p.ev('gameState.players.length') === 3, 'edit on an old save kept'); p.close();
  // damaged or half-written data, and blocked storage
  for (const badSave of ['{"players":["An', 'null', '[]', '7', '{"players":null,"groupMatches":null}']) {
    store = { 'worldcup2026-auto': badSave, worldcup2026: all }; p = await open();
    ok(p.ev('Object.keys(gameState.groupMatches).length') === 72, 'page opens with a bad autosave ' + badSave);
    if (!badSave.startsWith('{"players":n')) ok(p.ev('JSON.stringify(gameState)') === all, 'falls back to the last Save ' + badSave);
    p.close();
  }
  store = { worldcup2026: JSON.stringify({ players: ['Ann'] }) }; p = await open();
  ok(p.ev('gameState.players.length') === 1 && p.ev('Object.keys(gameState.knockoutMatches).length') > 20, 'partial old save loads'); p.close();
  p = await open(true); ok(p.ev('Object.keys(gameState.groupMatches).length') === 72, 'storage blocked: page still opens');
  p.$('new-player-name').value = 'A'; p.ev('addPlayer()'); ok(p.ev('gameState.players.length') === 1, 'storage blocked: still usable');
  console.log(`${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
