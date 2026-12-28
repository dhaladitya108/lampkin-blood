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

Measured on an Apple M5, middle of several runs. Smaller is faster.

| Job | JavaScript | Blood |
| --- | --- | --- |
| Open the game | 878 ms | 628 ms |
| Load a garden | 103 ms | 53 ms |
| Paint the 3 textures | 750 ms | 423 ms |
| Work out the lamp light | 54 ms | 25 ms |
| Grow 60 mazes | 55 ms | 5.9 ms |
| Play 12 minutes of rules | 347 ms | 193 ms |
| Get one frame ready | 0.50 ms | 0.48 ms |
| Download, gzipped code | 173 KB | 229 KB |

Both play at a full 60 frames a second, because drawing is the big job and both draw the same way.

## What is where

| Place | What it does |
| --- | --- |
| `blood/` | Mazes, rules, chasers, computer player, lamp light, textures, world shapes, camera, movement, sparks and which notes to play |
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
