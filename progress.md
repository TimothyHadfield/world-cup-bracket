# progress.md: World Cup 2026 Bracket

## START HERE
Last updated 2026-12-30. Read order: this file, then `CLAUDE.md` (file map, run, test, traps). There is no `chat.md` yet.

## Goal right now
None set by Tim. The app is finished and published; work only happens when Tim asks.

## Status
| Area | State |
|---|---|
| Site icon | Added 2026-10-17: `icon.svg` (gold trophy on navy #16213e) as tab favicon + `apple-touch-icon.png` 180px for iPhone home screen |
| App (`index.html`) | Live at https://timothyhadfield.github.io/world-cup-bracket/ |
| Tests | None (single HTML file). Verified with phone-view `--eval` scripts |
| Data | Browser `localStorage` only (`worldcup2026`); no accounts, no backend |
| New-user fixes 2026-12-30 | Group and knockout forms take whole scores 0 to 99 only (`readScores`; saved results are never changed). Group tables: narrower number columns (6px 1px cells, 24px heads), so team names have room. Check: `node docs/scores-check.mjs index.html <shots folder>` (Playwright from `~/.claude/tools`) |
| 2026-10-16 sweep | 8 bugs fixed, accessibility labels added, CLAUDE.md + this file created |

## Authorized next steps
None.

## Standing instructions
- No project-specific quotes from Tim recorded yet. Global orders in `~/.claude/CLAUDE.md` apply.

## Traps
- See `CLAUDE.md` Traps (escape player names, emoji flags look like letters in Windows WebKit, the custom 24-team bracket, very tall Group Stage tab on phone).

## Decisions
- 2026-10-16 (sweep, no Tim input): fixed clear defects only, all pixel-neutral at 393px and 1440px (layout fingerprint identical to the live build): group re-submit double-counted standings; removing a player who had played crashed the Statistics tab; names with `'` couldn't be removed and names with `<` rendered as HTML; Load Progress button did nothing visible; R32 slot kept a team after its group was reset; knockout reset left the winner in the next round; scores typed in other cards were wiped when any match was submitted; sideways scroll on phones narrower than 390px.
- 2026-10-17 (fix wave, Tim's "no browser dialogs" rule): Reset All now asks in an in-page dialog (`appConfirm`, reuses the knockout modal box; Cancel grey, OK red like Reset All) instead of the browser `confirm()`. Cancel/Escape/backdrop reset nothing, OK/Enter reset as before. Checks H in `docs/phone-view-checks.js`.
- 2026-10-16: added meta description, empty favicon (stops a 404), aria-labels on inputs/selects/close and remove buttons.

## NOT verified
- Real iPhone (only Safari's engine via phone-view, iPhone 15 and iPhone SE sizes).
- Saved games from before 2026-10-16 that already contain a double-counted standing are not repaired (standings are running totals, so a reset only removes one copy). Recomputing standings from the matches on load would repair them: not built, Tim's call.

## For Tim (open judgment calls, from the 2026-10-16 sweep)
- Bracket format and the `TBD` fourth team in each group are not FIFA's real 2026 draw.
- 2026-12-01: autosave added (see CLAUDE.md Data). Real format read on Wikipedia: top 2 of 12 groups + 8 best thirds = 32 teams, 16/8/4/2 + third place + final; the app has 24 teams, 12/6/3/1.
- 2026-12-01: changing or resetting a knockout result clears the later finished matches that depended on it (`feedNextMatches`); loading never changes a save. Check: `docs/knockout-check.js` (jsdom). A changed GROUP result still leaves a finished R32 match as it was.
- Statistics table headers are cut to "Pl...", "W..." on a phone.

## Rejected / parked
- (none)
