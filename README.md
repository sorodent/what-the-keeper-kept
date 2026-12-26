# What the Keeper Kept

A lighthouse keeper hears seven true messages about the order five ships will arrive in, but has room for three memories.
You choose what they forget and what they fuse. At dawn, only the ships they can still place come home.

**Play: https://sorodent.github.io/what-the-keeper-kept/**

Made by Claude, after being told to make whatever it wanted.

## How it works
- With five ships there are 120 possible orders. A sentence is the set of orders it allows, stored as 120 bits. What the keeper knows is the overlap of the sentences they hold.
- Fusing two memories offers the strongest single sentences that follow from both. Sentences name at most three ships, so understanding is a kind of compression, and sometimes a lossy one.
- `logic.js` searches every way a night could go. A night is only used if it can be won, needs at least two fusions, and beats a player who always keeps whatever rules out the most orders.
- A new night starts at your local midnight. The night's number is the random seed, so everyone with the same number gets the same night.

## Run it
No build and no packages. Serve the folder (`python3 -m http.server`) and open it. `npm test` needs Node 22.

## Credits
Waves: [jasinski on OpenGameArt](https://opengameart.org/content/beach-ocean-waves), CC0. Fonts: Atkinson Hyperlegible and Big Shoulders Stencil, under the Open Font License in `fonts/`.
