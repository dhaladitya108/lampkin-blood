// Checks the Blood game on its own, without the JavaScript one.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { openBlood } from '../src/blood.js'

const { e, read } = await openBlood(readFileSync(new URL('../src/lampkin.wasm', import.meta.url)))
const look = h => { const [state, level, score, lives] = read(Float64Array, 64, (at, n) => e.lk_peek(h, at, n)); return { state, level, score, lives } }
const OVER = 5

test('a careful player can clear gardens', () => {
  const h = e.lk_new(1, 0, 0)
  e.lk_start(h, 1); e.lk_set(h, 0, 60)
  for (let i = 0; i < 1500 && look(h).level < 5 && look(h).state !== OVER; i++) e.lk_run(h, 60, 1 / 60, 1)
  assert.ok(look(h).level >= 5)
  e.lk_free(h)
})

test('losing every life ends the game', () => {
  const h = e.lk_new(1, 0, 0)
  e.lk_start(h, 1)
  e.lk_run(h, 60 * 300, 1 / 60, 0)
  assert.deepEqual([look(h).state, look(h).lives], [OVER, 0])
  e.lk_free(h)
})

test('every frame gives the page only real numbers', () => {
  const h = e.lk_new(1, 1, 0)
  e.lk_start(h, 1)
  let size = 0
  for (let i = 1; i < 60 * 40; i++) {
    const pose = read(Float64Array, 160, (at, n) => { size = e.lk_frame(h, i * 1000 / 60, 1280, 720, at, n) }).subarray(0, size)
    assert.ok(pose.every(Number.isFinite), `frame ${i}`)
  }
  assert.ok(size > 0 && size < 160)
  e.lk_free(h)
})
