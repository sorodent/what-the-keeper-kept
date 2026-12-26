# What the Keeper Kept: spec

A lighthouse keeper hears true messages about the order ships will arrive at dawn, one at a time,
but can only hold a few memories. The player chooses what to let go and what to fuse.
At dawn the keeper knows only what the kept memories prove. The player's own memory does not count.

## Rules
- N ships arrive in some order. Every message is true.
- The keeper holds K memories. A new message waits at the window; with full hands, something must give.
- Let go: one memory is gone for good.
- Fuse: two memories become one sentence that follows from both together. It may say less than they did.
- A sentence names at most three ships. That limit is the whole game.
- At dawn, a ship comes home if the kept memories fix its place.

## Done means
1. Every generated night has a full solution, found by exhaustive search and replayed as a check.
2. No generated night can be won by only letting go, or with a single fusion.
3. The obvious strategy (always keep whatever rules out most orders) loses every generated night.
4. The same night number gives the same night in every browser.
5. A new player can finish the first night without outside help.
6. Playable by keyboard, on a phone, and with reduced motion. Ships differ by pattern, not only colour.
7. No packages, no server, no tracking. No console errors.

## Not doing
Accounts, streaks, leaderboards, sound, difficulty settings.
