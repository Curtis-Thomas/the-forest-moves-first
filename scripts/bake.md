# Baking the orchestra

After a change in `src/score.ts`, in the tempo or in the instruments, `public/audio/music.mp3` has to be made again:

1. Run the game with `npm run dev` and open it in a browser.
2. For every 12 bars from -1 on, up to the last bar, call `bake(from, 12)` in the console, and save left and right interleaved as `piece-FROM.f32`. `bake(0, 0)` is `last.f32`.
3. `node scripts/bake.mjs FOLDER` adds the pieces up, with a click at the start that the game uses to find the exact beginning.

The recordings that only the baked track needs are in `orchestra/`.
