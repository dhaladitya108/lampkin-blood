// Plays the JavaScript game and the Blood game side by side and checks every number agrees.
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { openBlood } from '../src/blood.js'

const old = new URL('../../lampkin/src/', import.meta.url)
const skip = existsSync(new URL('game.js', old)) ? false : 'the JavaScript game is not next door'
const blood = await openBlood(readFileSync(new URL('../src/lampkin.wasm', import.meta.url)))
const { e, read } = blood
const peek = h => read(Float64Array, 64, (p, n) => e.lk_peek(h, p, n))
const STATES = ['title', 'ready', 'play', 'lost', 'won', 'over'], MODES = ['well', 'roam', 'dazed', 'home']

test('all 100 gardens are the same, and so are the ones after', { skip }, async () => {
  const { grow } = await import(new URL('journey.js', old))
  const h = e.lk_new(1, 0, 0)
  for (let level = 1; level <= 130; level++) {
    const g = grow(level)
    e.lk_set(h, level, 0)
    const list = (k, want) => {
      const got = read(Float64Array, 4096, (p, n) => e.lk_tiles(h, k, p, n)).slice(0, want.length)
      assert.deepEqual([...got], want, `level ${level} list ${k}`)
    }
    list(0, g.open.flat()); list(1, g.drops.flat()); list(2, g.flares.flat()); list(3, g.hedge.flat())
    list(4, g.lamps.flatMap(l => [l.x, l.z, l.lx, l.lz]))
  }
  e.lk_free(h)
})

for (const auto of [true, false]) test(auto ? 'a long game goes the same way, step by step' : 'standing still goes the same way', { skip }, async () => {
  const { Game } = await import(new URL('game.js', old))
  const { pilot } = await import(new URL('pilot.js', old))
  const game = new Game(), h = e.lk_new(1, 0, 0)
  game.start(); e.lk_start(h, 1)
  if (auto) { game.lives = 60; e.lk_set(h, 0, 60) }
  let i = 0
  for (; i < 60 * 60 * 12 && game.state !== 'over'; i++) {
    if (auto && game.state === 'play') pilot(game)
    game.update(1 / 60)
    e.lk_run(h, 1, 1 / 60, auto ? 1 : 0)
    const o = game.hero, a = game.acorn, want = [
      STATES.indexOf(game.state), game.level, game.score, game.lives, game.items.size, game.timer ?? 0, game.clock, game.flare, game.chain,
      o.x, o.z, o.dir, o.t, ...(a ? [a.x, a.z, a.left] : [-1, -1, -1]),
      ...game.foes.flatMap(f => [MODES.indexOf(f.state), f.x, f.z, f.dir, f.t, f.wait])
    ]
    const got = peek(h)
    for (let k = 0; k < want.length; k++) if (want[k] !== got[k]) assert.fail(`step ${i}, number ${k}: JavaScript ${want[k]}, Blood ${got[k]}`)
  }
  console.log(`${i} steps, level ${game.level}, score ${game.score}, ${game.state}`)
  e.lk_free(h)
})

test('every garden starts and plays the same way', { skip }, async () => {
  const { Game } = await import(new URL('game.js', old))
  const { pilot } = await import(new URL('pilot.js', old))
  for (let level = 1; level <= 100; level++) {
    const game = new Game(), h = e.lk_new(1, 0, 0)
    game.start(level); e.lk_start(h, level)
    for (let i = 0; i < 60 * 40 && game.state !== 'over'; i++) { if (game.state === 'play') pilot(game); game.update(1 / 60) }
    e.lk_run(h, 60 * 40, 1 / 60, 1)
    const f = game.foes[0], got = peek(h)
    assert.deepEqual([...got.slice(0, 5), got[7], got[12], got[20]], [STATES.indexOf(game.state), game.level, game.score, game.lives, game.items.size, game.flare, game.hero.t, f.t], `garden ${level}`)
    e.lk_free(h)
  }
})
