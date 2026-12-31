# Baking the orchestra

After a change in `src/score.ts`, in the tempo or in the instruments, `public/audio/music.mp3` has to be made again:

1. Run the game with `npm run dev` and open it in a browser.
2. For every 6 bars from -1 on, up to the last bar, call `bake(from, 6)` in the console, and save left and right interleaved as `piece-FROM.f32`. `bake(0, 0)` is `last.f32`.
3. `node scripts/bake.mjs FOLDER` adds the pieces up, with a click at the start that the game uses to find the exact beginning.

It also measures the loudness of every four bars and leads the track along one long crescendo (`GROWS` in `scripts/bake.mjs`), so that no scene begins softer than the one before it.

How each instrument sounds is in `src/players.json`: which recordings play together, how they are coloured, which hall they stand in and how loud they are. `src/orchestra.ts` plays them.

Baking in pieces of 6 bars, three pieces at a time, takes about two minutes.

The recordings that only the baked track needs are in `orchestra/`.
