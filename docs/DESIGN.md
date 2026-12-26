# Germline

Two lines of descent on one microscope slide. One of them is yours.

A living chain winds towards your egg. Its tail pushes, and nothing holds the front back but the gaps you make in it.

## The rules a player has to know

1. Tap a cell of the chain: it takes on the kind you have loaded. **Three alike in a row burst.** What bursts something reloads at once, what does not takes a moment.
2. The gap pulls everything in front of it back. **Where the ends meet alike, it goes on.**
3. After each chain your egg divides. **You choose what the new cell becomes.**
4. The next chain descends from the cells that survived you longest. **It adapts to how you play.**
5. If the head gets in, one of your cells is lost. What got in stays in: **from then on two of its kind are enough.**
   And the next chain carries one of your lost cells with it: burst a cell right beside it and it comes home. It holds out for half a minute, then it is one of them.
6. Hold out for ten generations and it hatches: a medusa shaped by your choices. It lays the next egg, and the line goes on.

Nothing is bought, nothing is rerolled. What is lost comes back only if you go and get it.

## Why it is called that

The germline is the line of cells that carries life from one generation to the next. What gets into it is inherited by everyone after. About eight per cent of the human genome is what is left of
viruses that got in. Some of it was put to use: syncytin, a protein the placenta cannot do without, was once a virus's. In animals the germline guards itself with small pieces of what got in before
(piRNA), and bacteria do the same with CRISPR: the memory of an invasion is the weapon against the next.

## Balance

- Skill decides, not numbers that grow. No cell of the chain ever has more than two walls.
- Made-up players run through the rules in the test bench: a newcomer (slow, takes any good spot), a beginner, a decent one, a sharp one (looks two bursts ahead). Wanted, of their first lines: one in ten hatches,
  one in three, two in three, nearly all. Hardly anybody loses the first two chains. Nobody wins by not playing.
- And nobody wins by not aiming. The first public version could be beaten by hammering one spot (38 % of such lines hatched, against 2 % of a beginner's), because a wasted shot cost nothing. Three more players watch over
  that now: one who hammers behind the head, one who does it with a finger, one who aims half and shoots very fast. They have to come less far than whoever takes the time to aim.
- The chain answers both ways: more vigorous after it was beaten far out (less so in the first generations, or an easy beginning would punish itself), weaker after it got in.
- The first two generations show two or three good places by themselves, until somebody has made a dozen good shots.
- It gets harder without a cliff: a new kind and a second chain never arrive in the same generation, and the tenth is the hardest of all.
- Every single shot should do something one can see. A burst every one to two shots. A reaction of two or more every ten seconds or so, a big one once a chain.
- Losing a cell hurts and helps: the comeback has to be worth it, never worth aiming for.
- A chain takes 40 to 70 seconds, a line of ten generations about ten minutes.

## Parts

- `src/game/` the rules, no picture, no sound, the same everywhere: `path` (the groove), `chain` (cells that push, pull and burst), `strain` (how the enemy inherits and adapts), `brood` (your cells
  and what they do), `run` (generations, tags, what happens when), `bot` (players made of code).
- `src/render/` the slide: fluid, cells, egg, light.
- `src/sound/` everything synthesized.
- `src/ui/` words over the picture.
- `test/` node's own test runner. `tools/` pictures, films, players.
