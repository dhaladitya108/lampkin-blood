# Lampkin in Blood

The same game as [Lampkin](https://github.com/dhaladitya108/lampkin), with its own code rewritten in [Blood](https://github.com/anomalyco/blood).

**[Play it in your browser](https://dhaladitya108.github.io/lampkin-blood/)**

## Run it

```sh
npm install
npm run dev
npm test
npm run speed
```

`npm run speed` and most of the tests compare against the JavaScript game. Clone [lampkin](https://github.com/dhaladitya108/lampkin) next to this folder and run `npm install` in it first. Without it, those tests are skipped and the speed check cannot run.

## How fast it is

Blood opens and starts faster. Once you are playing, it is a tie.

### Playing the whole game

Both games ran locally on an Apple M5. Each number is the middle of 5 rounds, with a brand-new Chrome (no window, 1280 pixels wide) every round and the two games taking turns. The built-in computer player did the walking. These were taken before both games got the phone speed-up and the 100 gardens.

| What | JavaScript | Blood | Better |
| --- | --- | --- | --- |
| Open the game, until the first picture | 941 ms | 717 ms | Blood, by 24% |
| Press start, until the garden shows | 175 ms | 139 ms | Blood, by 21% |
| Frames a second | 60 | 60 | Tie |
| Frames a second, no speed limit | 314 | 316 | Tie |
| Memory | 234 MB | 255 MB | JavaScript, but this varied a lot between rounds |
| Download, gzipped code | 173 KB | 229 KB | JavaScript |

It is a tie while playing because almost all the work is drawing, and both draw the same way.

### Only the thinking part

These have no picture. They come from `npm run speed`, and show the first run of each job in a fresh process.

| Job | JavaScript | Blood |
| --- | --- | --- |
| Paint the 3 textures | 847 ms | 479 ms |
| Work out the lamp light | 52 ms | 28 ms |
| Grow 60 mazes | 57 ms | 7.4 ms |
| Play 12 minutes of rules | 367 ms | 191 ms |

## What is where

| Place | What it does |
| --- | --- |
| `blood/` | The 100 gardens, mazes, rules, chasers, computer player, lamp light, textures, world shapes, camera, movement, sparks and which notes to play |
| `src/` | JavaScript that draws with Three.js, plays the notes and handles buttons and keys |
| `src/lampkin.wasm` | The Blood code, built for the browser |

Blood cannot reach the page, the graphics card or the speakers by itself, so that part stays in JavaScript. The drawing effects are the same GLSL as before.

## Change the Blood code

You need Blood 0.0.25 and `wasm-ld`.

```sh
npm run blood
```

The script looks for `wasm-ld` in `BLOOD_WASM_LD`, then on your PATH, then in `.tools/bin`. The copy in `.tools` comes from [wasi-sdk 35](https://github.com/WebAssembly/wasi-sdk/releases/tag/wasi-sdk-35) and is not saved in git.

Blood is very new and changes often, so a later version may need small fixes here.
