// Changing a knockout result clears the later matches that depended on it, and nothing else.
// NODE_PATH=<folder with jsdom>/node_modules node docs/knockout-check.js [html]
const fs = require('fs'), { JSDOM, VirtualConsole } = require('jsdom');
const html = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
function open(store) {
  const w = new JSDOM(html, { runScripts: 'dangerously', url: 'http://localhost/', virtualConsole: new VirtualConsole(), beforeParse(w) { for (const k in store) w.localStorage.setItem(k, store[k]); } }).window;
  return new Promise(r => w.addEventListener('load', () => r({ w, ev: s => w.eval(s), ko: () => JSON.parse(w.eval('JSON.stringify(gameState.knockoutMatches)')) })));
}
const play = (p, id, a, b) => { p.ev(`openKnockoutModal('${id}')`); p.w.document.getElementById('modal-score1').value = a; p.w.document.getElementById('modal-score2').value = b; p.ev(`submitKnockoutMatch('${id}')`); };
(async () => {
  let p = await open({});
  p.ev("Object.keys(gameState.groupMatches)").forEach((id, i) => { p.w.document.getElementById('score1-' + id).value = 3 - i % 6 % 3; p.w.document.getElementById('score2-' + id).value = 1 + (i % 5 === 0); p.ev(`submitMatch('${id}')`); });
  const order = Object.keys(p.ko());
  for (let k = 0; k < 6; k++) for (const id of order) { const m = p.ko()[id]; if (!m.completed && m.team1 && m.team2) play(p, id, 2, 1); }
  const full = p.ev('JSON.stringify(gameState)'), before = JSON.parse(full).knockoutMatches;
  ok(Object.values(before).every(m => m.completed), 'whole bracket played: ' + order.length);
  // what each match leads to, worked out from the save alone
  const next = id => order.filter(x => [before[x].team1Source, before[x].team2Source].some(s => s === 'W ' + id || s === 'L ' + id));
  const after = id => { const out = new Set(), go = x => next(x).forEach(y => { out.add(y); go(y); }); go(id); return out; };
  for (const id of order) for (const how of ['change', 'reset', 'same winner']) {
    p = await open({ worldcup2026: full });
    ok(p.ev('JSON.stringify(gameState)') === full, `${id}: a finished save loads unchanged`);
    if (how === 'reset') p.ev(`resetKnockoutMatch('${id}')`); else if (how === 'change') play(p, id, 0, 1); else play(p, id, 5, 1);
    const now = p.ko(), dep = how === 'same winner' ? new Set() : after(id);
    ok(order.every(x => x === id || (dep.has(x) ? !now[x].completed && now[x].score1 === null && now[x].score2 === null : JSON.stringify(now[x]) === JSON.stringify(before[x]))), `${how} ${id}: only its later matches are cleared`);
    for (const x of next(id)) for (const s of ['1', '2']) {
      const src = before[x]['team' + s + 'Source'];
      if (src !== 'W ' + id && src !== 'L ' + id) continue;
      const w = how !== 'change', t = how === 'reset' ? null : (src[0] === 'W') === w ? before[id].team1 : before[id].team2;
      ok(now[x]['team' + s] === t, `${how} ${id}: ${x} team ${s} is ${now[x]['team' + s]}, not ${t}`);
    }
    for (const x of dep) if (!next(id).includes(x)) for (const s of ['1', '2']) { const f = before[x]['team' + s + 'Source'].slice(2); if (dep.has(f)) ok(now[x]['team' + s] === null, `${how} ${id}: ${x} waits for ${f}`); }
    // the cleared bracket can be played to the end again
    if (how === 'change') { for (let k = 0; k < 6; k++) for (const x of order) { const m = p.ko()[x]; if (!m.completed && m.team1 && m.team2) play(p, x, 2, 1); } ok(Object.values(p.ko()).every(m => m.completed), `${id}: replayable`); }
    p.w.close();
  }
  // a save already damaged by the old bug loads as it was, and editing something unrelated leaves it alone
  const dmg = JSON.parse(full), sf = next('R32_1')[0]; dmg.knockoutMatches[sf].team1 = 'Somebody else';
  const raw = JSON.stringify(dmg); p = await open({ worldcup2026: raw });
  ok(p.ev('JSON.stringify(gameState)') === raw, 'old damaged save loads unchanged');
  play(p, 'FINAL', 4, 1); ok(JSON.stringify(p.ko()[sf]) === JSON.stringify(dmg.knockoutMatches[sf]), 'unrelated edit leaves it alone');
  console.log(`${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.stack); process.exit(1); });
