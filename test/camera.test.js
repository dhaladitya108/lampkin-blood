// The follow camera must keep the hero on screen, even at the garden's edge on a thin phone.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { openBlood } from '../src/blood.js'

const { e, read } = await openBlood(readFileSync(new URL('../src/lampkin.wasm', import.meta.url)))

for (const [name, w, h] of [['phone', 390, 844], ['phone on its side', 844, 390], ['tablet', 820, 1180], ['desktop', 1280, 800]]) test(`hero stays in view on a ${name}`, () => {
  const game = e.lk_new(1, 0, 0), half = 9
  let worst = 0, reached = 0
  e.lk_start(game, 1); e.lk_set(game, 0, 60); e.lk_pause(game, 1)
  for (let i = 0; i < 4000; i++) {
    e.lk_run(game, 3, 1 / 60, 1)
    e.lk_snap(game)
    let n
    const v = read(Float64Array, 160, (at, c) => { n = e.lk_frame(game, i, w, h, at, c) })
    if (v[0] !== 2 || v[2] !== 1) continue
    // The camera is the last eight numbers: eye, target, field of view, flash.
    const [ex, ey, ez, lx, ly, lz, fov] = v.slice(n - 8, n), dy = ly - ey, dz = lz - ez, far = Math.hypot(dy, dz)
    const depth = ((0.4 - ey) * dy + (v[5] - ez) * dz) / far
    worst = Math.max(worst, Math.abs(v[4] - ex) / (depth * Math.tan(fov * Math.PI / 360) * w / h))
    reached = Math.max(reached, Math.abs(v[4]))
  }
  assert.ok(reached > half - 2, 'the hero never got near the side')
  assert.ok(worst < 0.7, `the hero got ${(worst * 100).toFixed(0)}% of the way to the side of the screen`)
  e.lk_free(game)
})
