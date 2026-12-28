// Compares the light, textures and world shapes the two versions make.
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { openBlood } from '../src/blood.js'

const old = new URL('../../lampkin/src/', import.meta.url)
const skip = existsSync(new URL('game.js', old)) ? false : 'the JavaScript game is not next door'
const { e, read } = await openBlood(readFileSync(new URL('../src/lampkin.wasm', import.meta.url)))

function compare(name, want, got, slack) {
  assert.equal(got.length, want.length, `${name} length`)
  let off = 0, worst = 0
  for (let i = 0; i < want.length; i++) if (want[i] !== got[i]) { off++; worst = Math.max(worst, Math.abs(want[i] - got[i])) }
  console.log(`${name}: ${want.length} numbers, ${off} differ, biggest gap ${worst}`)
  assert.ok(worst <= slack, `${name} is off by ${worst}`)
}

for (const [i, name, size] of [[0, 'flagstones', 1024], [1, 'foliage', 1024], [2, 'carvedStone', 512]]) test(`${name} texture`, { skip }, async () => {
  const t = (await import(new URL('textures.js', old)))[name](), n = size * size * 4
  const got = read(Uint8Array, n * 3, (p, c) => e.lk_texture(i, p, c))
  ;[t.map, t.normalMap, t.roughnessMap].forEach((m, k) => compare(`${name} ${['colour', 'normal', 'rough'][k]}`, m.image.data, got.subarray(k * n, k * n + n), 1))
})

for (const level of [1, 3, 6]) test(`light and world in garden ${level}`, { skip }, async () => {
  const { growGarden } = await import(new URL('garden.js', old))
  const { shared } = await import(new URL('light.js', old))
  const { buildWorld } = await import(new URL('world.js', old))
  const g = growGarden(level), h = e.lk_new(1, 0, 0)
  e.lk_set(h, level, 0)
  const w = buildWorld(g), side = g.size * 14
  compare('light', shared.bake.value.image.data, read(Uint16Array, side * side * 4, (p, n) => e.lk_light(h, p, n)), 1)
  const sizes = read(Uint32Array, 15, (p, n) => e.lk_world(h, p, n))
  const shape = i => read(Float32Array, sizes[i], (p, n) => e.lk_shape(h, i, p, n))
  const [floor, body, leaf, petal, , , field] = w.group.children, [, , crown, blade] = field.children
  const at = (m, k) => m.geometry.attributes[k].array
  const near = 1e-5
  compare('floor', at(floor, 'position'), shape(0), near)
  compare('floor uv', at(floor, 'uv'), shape(1), near)
  compare('hedge', at(body, 'position'), shape(2), near)
  compare('hedge normal', at(body, 'normal'), shape(3), near)
  compare('hedge uv', at(body, 'uv'), shape(4), near)
  compare('hedge index', body.geometry.index.array, read(Uint32Array, sizes[5], (p, n) => e.lk_hedge_index(h, p, n)), 0)
  ;[[leaf, 6, 'leaf'], [petal, 8, 'petal'], [crown, 10, 'tree leaf'], [blade, 12, 'grass']].forEach(([m, i, name]) => {
    compare(`${name} place`, m.instanceMatrix.array, shape(i), near)
    compare(`${name} colour`, m.instanceColor.array, shape(i + 1), near)
  })
  e.lk_world_done(h); e.lk_free(h)
})
