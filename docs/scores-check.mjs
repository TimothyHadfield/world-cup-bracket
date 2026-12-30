// Impossible scores are refused (group and knockout), old saves stay as they are, and team names are readable.
//   node docs/scores-check.mjs [index.html] [screenshot folder]      (needs Playwright: PW=<folder with node_modules>)
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { readFileSync } from "node:fs";
const pw = createRequire(join(process.env.PW || join(homedir(), ".claude/tools"), "x.js"))("playwright");
const html = readFileSync(resolve(process.argv[2] || "index.html"), "utf8"), shots = process.argv[3];
let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) bad++; console.log(c ? "ok  " : "FAIL", m); };
const browser = await pw.webkit.launch({ headless: true });
try {
  for (const [size, opts] of [["phone", pw.devices["iPhone 15"]], ["laptop", { viewport: { width: 1440, height: 900 } }]]) {
    const ctx = await browser.newContext(opts), page = await ctx.newPage(), errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await ctx.route("**/*", (r) => r.request().url() === "http://app.test/" ? r.fulfill({ contentType: "text/html", body: html }) : r.fulfill({ status: 404, body: "" }));
    await page.goto("http://app.test/");
    await page.click(".tab-btn:nth-child(2)");
    const score = async (a, b, boxes, button) => { await page.fill(boxes[0], a); await page.fill(boxes[1], b); await page.click(button); return page.textContent("#notification"); };
    const group = (a, b) => score(a, b, ["#score1-G1", "#score2-G1"], "[onclick=\"submitMatch('G1')\"]");
    const g1 = () => page.evaluate(() => [gameState.groupMatches.G1.score1, gameState.groupMatches.G1.score2, gameState.standings.A.find((t) => t.team === "USA").goalsFor].join());
    for (const [a, b] of [["-3", "250"], ["1", "100"], ["2.5", "1"], ["-1", "0"]]) {
      const said = await group(a, b);
      ok(await g1() === ",,0" && /0 to 99/.test(said), `${size}: group ${a} : ${b} is refused (${await g1()} "${said}")`);
      if (await g1() !== ",,0") await page.evaluate(() => resetMatch("G1"));
    }
    if (shots) await page.screenshot({ path: join(shots, `wcb-refused-${size}.png`) });
    ok(/both scores/.test(await group("", "2")), `${size}: a missing score still asks for both`);
    await group("0", "99"); ok(await g1() === "0,99,0", `${size}: 0 : 99 is saved (${await g1()})`);
    await group("3", "1"); ok(await g1() === "3,1,3", `${size}: a correction is saved`);

    // table with realistic results: every team name and every number fits
    await page.evaluate(() => { for (const id in gameState.groupMatches) { document.getElementById("score1-" + id).value = +id.slice(1) % 6 ? 2 : 13; document.getElementById("score2-" + id).value = +id.slice(1) % 4; submitMatch(id); } });
    // measured on a free-standing copy: scrollWidth rounds, and missed a "-11" cut to "-…"
    const cut = await page.evaluate(() => [...document.querySelectorAll(".group-table th, .group-table td")].filter((c) => {
      const s = getComputedStyle(c), t = document.body.appendChild(document.createElement("span"));
      t.innerHTML = c.innerHTML; t.style.cssText = `position:absolute;white-space:nowrap;font:${s.font}`;
      const need = t.getBoundingClientRect().width; t.remove();
      return need > c.getBoundingClientRect().width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) + 0.01;
    }).map((c) => c.textContent));
    ok(!cut.length, `${size}: nothing cut in the group tables (${cut.length} cut: ${cut.slice(0, 5)})`);
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${size}: no sideways scroll`);
    if (shots) { await page.locator("#group-standings").scrollIntoViewIfNeeded(); await page.evaluate(() => document.getElementById("group-standings").scrollIntoView()); await page.screenshot({ path: join(shots, `wcb-table-${size}.png`) }); }

    // knockout form
    const ko = async (a, b) => { await page.evaluate(() => openKnockoutModal("R32_1")); return score(a, b, ["#modal-score1", "#modal-score2"], "[onclick=\"submitKnockoutMatch('R32_1')\"]"); };
    const r32 = () => page.evaluate(() => [gameState.knockoutMatches.R32_1.score1, gameState.knockoutMatches.R32_1.score2].join());
    for (const [a, b] of [["-3", "250"], ["1.5", "0"]]) { const said = await ko(a, b); ok(await r32() === "," && /0 to 99/.test(said), `${size}: knockout ${a} : ${b} is refused (${await r32()})`); await page.evaluate(() => resetKnockoutMatch("R32_1")); }
    await ko("2", "1"); ok(await r32() === "2,1", `${size}: knockout 2 : 1 is saved`);

    // an impossible result saved before this check existed loads and stays
    const save = await page.evaluate(() => { gameState.groupMatches.G2.score1 = -3; gameState.groupMatches.G2.score2 = 250; saveData(); autosave(); return JSON.stringify(gameState); });
    await page.reload();
    ok(await page.evaluate(() => JSON.stringify(gameState)) === save, `${size}: an old save with -3 : 250 is left alone`);
    ok(!errors.length, `${size}: no page errors ${errors}`);
    await ctx.close();
  }
} catch (e) { ok(false, "crashed: " + e.message); }
await browser.close();
console.log(`${n} checks, ${bad} failed`);
process.exit(bad ? 1 : 0);
