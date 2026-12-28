// Races the JavaScript game against the Blood game. Each round is a fresh process, and the two take turns.
//   npm run speed
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const who = process.argv[2], here = f => new URL(f, import.meta.url), old = f => here(`../../lampkin/src/${f}`)
const STEPS = 60 * 60 * 12

if (who) {
  const out = {}
  // `first` is what a player feels on load; `warm` is the middle of a few repeats.
  const time = (name, again, f) => {
    const runs = []
    for (let i = 0; i <= again; i++) { const a = performance.now(); f(i); runs.push(performance.now() - a) }
    out[name] = { first: runs[0], warm: again ? middle(runs.slice(1)) : runs[0] }
  }
  if (who === 'js') {
    const { growGarden } = await import(old('garden.js')), { Game } = await import(old('game.js')), { pilot } = await import(old('pilot.js'))
    const { buildWorld } = await import(old('world.js')), { bakeLight } = await import(old('light.js')), tex = await import(old('textures.js'))
    time('textures', 1, () => { tex.flagstones(); tex.foliage(); tex.carvedStone() })
    const g = growGarden(1)
    time('light', 6, () => bakeLight(g))
    buildWorld(g)
    time('world', 6, () => buildWorld(g))
    time('mazes', 6, () => { for (let l = 1; l <= 60; l++) growGarden(l) })
    time('rules', 3, () => {
      const game = new Game()
      game.start(); game.lives = 60
      for (let i = 0; i < STEPS; i++) { if (game.state === 'play') pilot(game); game.update(1 / 60) }
      out.score = game.score
    })
  } else {
    const { openBlood } = await import(here('../src/blood.js')), { buildWorld } = await import(here('../src/world.js')), tex = await import(here('../src/textures.js'))
    const blood = await openBlood(readFileSync(here('../src/lampkin.wasm'))), { e, read } = blood
    blood.random = (seed, n) => { const v = read(Float64Array, n, (at, c) => e.lk_random(seed, at, c)); let i = 0; return () => v[i++] }
    const h = blood.h = e.lk_new(1, 0, 0)
    const [level, size, centre, , , , lamps] = read(Float64Array, 7, (at, n) => e.lk_garden(h, at, n))
    const l = read(Float64Array, lamps * 4, (at, n) => e.lk_tiles(h, 4, at, n))
    const garden = { level, size, centre, lamps: Array.from({ length: lamps }, (_, i) => ({ x: l[i * 4], z: l[i * 4 + 1], lx: l[i * 4 + 2], lz: l[i * 4 + 3] })) }
    time('textures', 1, () => { tex.flagstones(blood); tex.foliage(blood); tex.carvedStone(blood) })
    time('light', 6, () => read(Uint16Array, (size * 14) ** 2 * 4, (at, n) => e.lk_light(h, at, n)))
    buildWorld(blood, garden)
    time('world', 6, () => buildWorld(blood, garden))
    time('mazes', 6, () => { for (let k = 1; k <= 60; k++) e.lk_set(h, k, 0) })
    time('rules', 3, () => {
      e.lk_start(h); e.lk_set(h, 0, 60)
      e.lk_run(h, STEPS, 1 / 60, 1)
      out.score = read(Float64Array, 64, (at, n) => e.lk_peek(h, at, n))[2]
    })
  }
  console.log(JSON.stringify(out))
} else {
  const rounds = { js: [], blood: [] }
  for (let i = 0; i < 7; i++) for (const v of i % 2 ? ['js', 'blood'] : ['blood', 'js'])
    rounds[v].push(JSON.parse(execFileSync(process.execPath, [fileURLToPath(import.meta.url), v], { encoding: 'utf8' })))
  const label = { textures: 'Paint 3 textures', light: 'Work out the lamp light', world: 'Build a whole garden', mazes: 'Grow 60 mazes', rules: `Play ${STEPS / 3600} minutes of rules` }
  const table = {}
  for (const k in label) for (const w of ['first', 'warm']) {
    const [a, b] = ['js', 'blood'].map(v => rounds[v].map(r => r[k][w])), ja = middle(a), jb = middle(b)
    table[`${label[k]}, ${w}`] = { 'JavaScript ms': +ja.toFixed(1), 'Blood ms': +jb.toFixed(1), 'Blood is': `${(ja / jb).toFixed(2)}x`, spread: [a, b].map(x => `${Math.min(...x).toFixed(0)}-${Math.max(...x).toFixed(0)}`).join(' / ') }
  }
  console.table(table)
  console.log('Same score at the end:', new Set([...rounds.js, ...rounds.blood].map(r => r.score)).size === 1)
}

function middle(v) { const s = [...v].sort((a, b) => a - b); return s[s.length >> 1] }
