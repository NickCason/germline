# Germline

Two lines of descent on one microscope slide. One of them is yours.

**Play it: https://nickcason.github.io/germline/** (it can be put on the home screen of a phone and works without a connection)

A living chain of cells winds towards your egg. Tap one of its cells and it turns into the kind you have loaded; three alike in a row burst. The gap pulls everything in front of it back, and nothing else holds it. Where the ends that meet are alike, it goes on. What bursts something reloads at once; what does not takes a moment, so aiming beats hammering.

- **Your egg divides** after every chain you hold, and you decide what the new cell becomes: a stinger, cilia, an eater, light, ink. What you have built is what you see.
- **The others adapt.** Each chain descends from the cells of the one before that outlived their neighbours. Nothing in the code knows how you play; whoever uses stingers a lot will meet slime.
- **What gets in stays in.** If the head gets through, you lose cells. But from then on your line knows its kind.
- **They take one of yours with them.** The next chain carries a cell you have lost. Burst something right beside it and it swims home; leave it too long and it is one of them.
- **After ten generations it hatches:** a young jellyfish, shaped by what you chose. It lays the next egg, and the line goes on. Whoever has hatched stays in the family, can be looked at again, and leaves a plate to keep.
- **A line that ends early** shows what it was becoming.

Nothing is bought and nothing is rolled again. What is lost comes back only if you go and get it.

It began as a clone of a game that only existed in an advertisement. This is what it was meant to be.

## How it works

- **The rules** are plain JavaScript without picture or sound (`src/game/`): the groove (`path.js`), the chain as a row of masses with rubber joints, so that a closing gap runs through it as a wave (`chain.js`), inheritance and selection (`strain.js`), your cells (`brood.js`), and what happens when (`run.js`).
- **The balance is measured.** Players made of code (`bot.js`) play dozens of lines: `node tools/players.mjs`. Of a newcomer's lines about one in eight hatches, of a beginner's one in three, of a decent player's two in three, of a sharp one's nearly all. Whoever does nothing loses at once, and whoever just hammers one spot as fast as it goes comes less far than a newcomer who aims; a test keeps it that way. The other line grows more vigorous where it is beaten far out, and less where it gets through.
- **It really adapts.** `node tools/adapt.mjs` plays the same player with one kind of organ only and counts which genes spread, compared with a line bred without selection.
- **The picture** is WebGL 2 without libraries (`src/render/`): every cell is a shape worked out in its shader, the water is a small fluid simulation that carries dust and colour, light spills in six steps. On a weak card the picture gets coarser before it gets slower, and sharp again when there is time (`src/pace.js`).
- **The sound** is made on the spot (`src/sound/`): every kind has its note, every step of a reaction climbs, and all of it is taken from the chord that is just sounding.
- **It can be played** with a mouse, a finger, or the keyboard alone (arrows, Enter, Space). Where the system asks for less motion, nothing shakes or flashes. Every kind can be told by its shape, not only by its colour.
- No server, no accounts, nothing is sent anywhere. About 40 kB of code and one typeface.

## Running it

```
npm install
npm run dev        # http://127.0.0.1:5340, no build step
npm test
npm run players    # how far the players made of code come
npm run build      # into dist/
```

## What is true

That about eight per cent of the human genome is what is left of retroviruses (International Human Genome Sequencing Consortium, [Nature 409, 2001](https://doi.org/10.1038/35057062)); that a protein which helps to build the placenta was once a virus's (Mi and others, [Nature 403, 2000](https://doi.org/10.1038/35001608)); that a virus can carry off a gene of its host (Stehelin and others, [Nature 260, 1976](https://doi.org/10.1038/260170a0)); that bacteria keep pieces of viruses to know them again (Barrangou and others, [Science 315, 2007](https://doi.org/10.1126/science.1138140)); that small RNAs made from old intruders guard the germline of animals (Brennecke and others, [Cell 128, 2007](https://doi.org/10.1016/j.cell.2007.01.043)); and that a virus is on its way into the germline of koalas now (Tarlinton and others, [Nature 442, 2006](https://doi.org/10.1038/nature04841)). The six kinds of the chain are real freshwater organisms. That they would travel in one chain behind a virus is not true, and neither is the rest.

Typeface: [Literata](https://github.com/googlefonts/literata), SIL Open Font License.
