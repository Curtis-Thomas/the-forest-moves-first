# The Forest Moves First

A small browser game for [The Map Moves First](https://itch.io/jam/the-map-moves-first), a 3 day game jam
(30 December 2026 to 2 January 2027). Work on this game started when the jam opened.

Supper needs mushrooms, and Aunt Aino has made you tea. The wood is just behind the house. But the forest moves first.

One run is the whole game: about four minutes, start to end, and nobody can fail. **Play it before you read on, it is best as a surprise.**

## How it plays

**Boom: the forest moves. Clap: you move.** Every strip that moves does so on the same boom, so you can always count on it.

- Eight scenes, built like an opera: calm, wonder, joy, awe, euphoria, the climax, a cloud, and home again. Each one adds something.
- The safe way has few mushrooms. The risky way has many. Every mushroom plays the next note of the tune.
- Moves on the beat and mushrooms build a streak. The longer the streak, the more mushrooms count and the more the orchestra plays. One miss is forgiven. Two in a row end the streak.
- The tempo grows by itself, the same for everybody, up to the climax. There the forest opens: nothing to avoid, only a sky to look at.
- Nobody loses. Every run comes home, with one to five stars.
- The five best baskets are remembered on this device.

| Key | Does |
|---|---|
| Left and right, or A and D | Change lane |
| Esc or P | Pause |

On a phone: swipe. The orchestra is one finished track, made from about 170 recordings of real instruments, plus a small choir and a deep bass that were made for this game with `scripts/voices.mjs`. The mushrooms and the extra instruments for a long streak are played live on top. After a change in the music the track has to be made again, see `scripts/bake.md`. The whole piece is written down in `src/score.ts`.

The night scenes have glowing trees, a fox of light and northern lights. Near the end the screen goes black for about five seconds, and then the sky bursts into strong, moving patterns of colour. "Softer light" on the first page turns them down.

## What is Finnish about it

- **Metsanpeitto** (forest cover): in Finnish folklore the forest can hide people, who then walk in circles and no longer know familiar places. Turning your clothes inside out was one way to get free. That is what the jacket does.
- **Tapio** is the spirit of the forest. The old forest is his.
- **Revontulet**, the word for the northern lights, is often explained as "fox fires": a fox runs over the fells and its tail throws light into the sky.
- **Himmeli**: the crystals over the clouds are Finnish straw mobiles, hung over the table at Christmas. The word comes from the Swedish for sky.
- The house at the end is a red ochre cottage, as they stand all over Finland, with a porch and a *riukuaita*, the old slanted pole fence.
- **Cloudberries** (hilla or lakka) grow on northern bogs. Here they grow on a cloud, because we could not resist.
- **Aarnivalkea**: the pale flames in Tapio's forest, said to burn over hidden treasure.
- September is mushroom time, the birches turn gold, cranes fly south, and the nights are dark enough for northern lights again.
- Chaga from birches was brewed in Finland as a coffee substitute in the war years.
- The melody uses the five notes D E F sharp G A, like a five string kantele. The instrument you hear is a plucked psaltery, a relative, not a real kantele.

The game takes liberties: nobody can run over a lake, cloudberries are ripe in late summer and not in September, and all this does not happen in four minutes. Or does it?

## Working on it

    npm install
    npm run dev     # play it
    npm test        # check the rules
    npm run sim     # how far do players of different skill get?

`public/pack/` holds three sounds whose licence does not allow sharing the files, so it is not in this repo. Without them the game uses other sounds.

## Made with AI

Claude, an AI, writes the code and helps with the design and the words. Curtis decides what goes in and plays it again and again.

## Credits

| What | Source | Licence |
|---|---|---|
| Three.js (3D in the browser) | [threejs.org](https://threejs.org) | MIT |
| Drum, clap, shaker, psaltery, frame drum, recorder, tubular bells, hand chimes | [Versilian Community Sample Library](https://github.com/sgossner/VCSL) | CC0 |
| Strings, solo violin, harp, flute, clarinet, horn, trumpet, trombone, tuba, timpani, glockenspiel, great drum, cymbals, gong | [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) | CC0 |
| Cranes | [Grus grus on Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Grus_grus.ogg) | CC0 |
| Rain | [Rain (loopable) by Ylmir](https://opengameart.org/content/rain-loopable) | CC0 |
| Pop, chime, whoosh | [Free Game Sound Effects Sampler by Wood Between Studio](https://woodbetweenstudio.itch.io/free-sampler) | Royalty free, files not to be shared |

Every outside asset is listed here before it goes in.

The game shares its world with [Home by Midsummer](https://redrowboat.itch.io/home-by-midsummer).
