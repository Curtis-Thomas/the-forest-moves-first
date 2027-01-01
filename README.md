# The Forest Moves First

A small browser game for [The Map Moves First](https://itch.io/jam/the-map-moves-first), a 3 day game jam
(30 December 2026 to 2 January 2027). Work on this game started when the jam opened.

Supper needs mushrooms, and Aunt Aino has made you tea. The wood is just behind the house. But the forest moves first, and it closes the way. Play your kantele, and it opens.

One run is the whole game: about four minutes, start to end, and on Easy and Normal nobody can fail. **Play it before you read on, it is best as a surprise.**

## How it plays

**The forest moves, and you play the way open.** Every fourth bar the trees glide in and close your path (on the lake the boards of the path drift apart). The lanes are the strings of a small kantele, and the better you play, the more strings it has: three, five, seven and nine. Every note you play in time opens the gate a little more. Come through an open gate, and the mushrooms behind it are yours. Miss your notes, and the wall stays shut until the last moment, with nothing behind it for you. When the forest moves it also takes some of the mushrooms along, from one string to the next.

- **Theme:** the way home is rearranged again and again while you are on it. You see each gate long before you reach it, and what you play decides how far it opens.
- Eight scenes, built like an opera, from one string at a time to three at once. On Hard the climax is meant to be very hard, and nobody has to manage it all.
- **Perfect, Good, Bad or Miss:** as in other rhythm games, every string is judged by how close to its moment you play it, and you see whether you were early or late. On Hard that is within 45, 90 and 135 milliseconds, the same as the usual judgement in StepMania. A Bad one still opens the way, but the streak does not grow.
- A long streak makes every mushroom count more, and more of the orchestra plays. One miss is always forgiven. The music never stops or fades because of a miss.
- Every string you miss costs the trust of the forest, and the trees come in from both sides. Play well and they move back. Once in every run the jacket can save you.
- On Easy and Normal the forest always leaves you a way: every run comes home, with one to five stars. On Hard and Impossible the trees can meet, and then the way is closed and the run is over.
- The notes and the music are the same in every run, so you can learn them like a piece of music.
- Four levels. **Easy:** three strings (F, Space, J), one at a time. **Normal:** five strings, sometimes two at once. **Hard:** seven strings, up to three at once, and very fast at the end. **Impossible:** nine strings. It opens when you have come home on Hard: it begins as full as the end of Hard, and gets harder from there. The five best baskets are remembered on this device.

| Key | Does |
|---|---|
| F, Space, J | The three strings of Easy |
| D, F, Space, J, K | The five strings of Normal |
| S, D, F, Space, J, K, L | The seven strings of Hard |
| A, S, D, F, Space, J, K, L and the key right of L | The nine strings of Impossible |
| Esc or P | Pause |

On a phone: tap the strings, with several fingers if you like. It runs in the browser, nothing has to be installed.

The orchestra is one finished track, made from about 170 recordings of real instruments, plus a small choir and a deep bass that were made for this game with `scripts/voices.mjs`. Your strings and the extra instruments for a long streak are played live on top. The piece is written down in `src/score.ts`, your part in `core/chart.ts`. After a change in the music the track has to be made again, see `scripts/bake.md`.

The night scenes have glowing trees, a fox of light and northern lights. Near the end the screen goes black for about a second, and then the sky bursts into strong, moving patterns of colour. "Softer light" on the first page turns them down.

## What is Finnish about it

- **The kantele** is the old Finnish string instrument, the smallest ones have five strings, and bigger ones have many more. In the Kalevala, Vainamoinen plays it and all of nature comes to listen. That is what happens here, scene by scene.
- **The sun and the moon**: in the Kalevala, Louhi, the mistress of the North, hides them in a mountain, and the world goes dark until they are free again.
- **The egg**: in the first poem of the Kalevala the world is made from broken eggs: earth and sky, sun and moon, stars and clouds.
- **Linnunrata** (the path of the birds): the Finnish name for the Milky Way. In the old belief birds followed it to Lintukoto, their home at the edge of the world. They fly along it at the highest point of the climax.
- **Metsanpeitto** (forest cover): in Finnish folklore the forest can hide people, who then walk in circles and no longer know familiar places. Turning your clothes inside out was one way to get free. That is what the jacket does.
- **Tapio** is the spirit of the forest. The old forest is his.
- **Revontulet**, the word for the northern lights, is often explained as "fox fires": a fox runs over the fells and its tail throws light into the sky. Here you see it happen each time the fox leaps over a wall of trees.
- **The lake**: black throated loons and goldeneyes, perch, a red sauna on the far shore, and *pitkospuut*, the board paths that lead over wet ground in Finnish nature.
- **The kitchen**: tea in a *kuksa*, the cup carved from birch, a birch bark basket and rye bread.
- **Himmeli**: the crystals over the clouds are Finnish straw mobiles, hung over the table at Christmas. The word comes from the Swedish for sky.
- The house at the end is a red ochre cottage, as they stand all over Finland, with a porch and a *riukuaita*, the old slanted pole fence.
- **Cloudberries** (hilla or lakka) grow on northern bogs. Here they grow on a cloud, because we could not resist.
- **Aarnivalkea**: the pale flames in Tapio's forest, said to burn over hidden treasure.
- September is mushroom time, the birches turn gold, cranes fly south, and the nights are dark enough for northern lights again.
- Chaga from birches was brewed in Finland as a coffee substitute in the war years.
- The strings change their tuning with the harmony, which a real kantele cannot do while you play. The strings you play are a harp, a calculated string and the sound of a fingertip, not a recording of a real kantele. In the orchestra a plucked psaltery, a relative, plays the kantele's part.

The game takes liberties: no board path runs over a whole lake, cloudberries are ripe in late summer and not in September, and all this does not happen in four minutes. Or does it?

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
| Lettering of the name and the big words | [Almendra by Ana Sanfelippo](https://fonts.google.com/specimen/Almendra) | SIL Open Font License 1.1 |
| All other text | [Alegreya Sans by Juan Pablo del Peral, Huerta Tipografica](https://github.com/huertatipografica/Alegreya-Sans) | SIL Open Font License 1.1 |

Every outside asset is listed here before it goes in.

The game shares its world with [Home by Midsummer](https://redrowboat.itch.io/home-by-midsummer).
