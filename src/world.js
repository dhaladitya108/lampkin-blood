import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { LAMP_COLORS, LAMP_Y, TEXELS, lit, useLight } from './light.js'
import { carvedStone, flagstones, foliage } from './textures.js'

const lawn = t => { const c = t.clone(); c.repeat.set(55, 55); c.needsUpdate = true; return c }
let kit
function materials(blood) {
  if (kit) return kit
  const stone = flagstones(blood), leafy = foliage(blood), carved = carvedStone(blood)
  kit = {
    floor: lit(new T.MeshStandardMaterial({ ...stone, normalScale: new T.Vector2(1.1, 1.1) }), { probe: 0 }),
    hedge: lit(new T.MeshStandardMaterial({ ...leafy, metalness: 0 }), { hedge: true, probe: 0.24 }),
    leaf: lit(new T.MeshStandardMaterial({ roughness: 0.46, side: T.DoubleSide }), { leaf: true, probe: 0.2 }),
    petal: lit(new T.MeshStandardMaterial({ roughness: 0.6, side: T.DoubleSide }), { leaf: true, probe: 0.2 }),
    carved: lit(new T.MeshStandardMaterial({ ...carved }), { probe: 0.2 }),
    iron: lit(new T.MeshStandardMaterial({ color: 0x15171a, roughness: 0.42, metalness: 0.85 }), { probe: 0.2 }),
    grass: new T.MeshStandardMaterial({ map: lawn(leafy.map), normalMap: lawn(leafy.normalMap), color: 0x9aa585, roughness: 1 }),
    bark: new T.MeshStandardMaterial({ color: 0x1c1712, roughness: 1 }),
    crown: new T.MeshStandardMaterial({ roughness: 0.8, side: T.DoubleSide })
  }
  return kit
}

function leafShape() {
  const g = new T.BufferGeometry()
  const p = [0, 0, 0, -0.29, 0.3, 0.09, 0, 0.45, 0, 0.29, 0.3, 0.09, 0, 1, -0.12, -0.25, 0.66, 0.05, 0.25, 0.66, 0.05]
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setIndex([0, 2, 1, 0, 3, 2, 1, 2, 5, 2, 3, 6, 5, 2, 4, 2, 6, 4])
  g.computeVertexNormals()
  return g
}

// Many copies of one small shape, placed and coloured by Blood.
function copies(geometry, material, place, color) {
  const mesh = new T.InstancedMesh(geometry, material, 0)
  mesh.count = place.length / 16
  mesh.instanceMatrix = new T.InstancedBufferAttribute(place, 16)
  mesh.instanceColor = new T.InstancedBufferAttribute(color, 3)
  return mesh
}

function petalShape() {
  const one = new T.CircleGeometry(0.5, 5)
  one.translate(0, 0.45, 0)
  return mergeGeometries([0, 1, 2, 3, 4].map(k => one.clone().scale(0.75, 1, 1).rotateX(0.5).rotateZ(k * Math.PI * 0.4)))
}

const cyl = (a, b, h, n, x, y, z) => new T.CylinderGeometry(a, b, h, n).translate(x, y, z)

function lampPosts(lamps, half) {
  const group = new T.Group(), iron = [], glass = []
  lamps.forEach((l, i) => {
    const yaw = Math.atan2(l.lx - l.x, l.lz - l.z), reach = 0.62
    const parts = [
      cyl(0.026, 0.036, 1.32, 8, 0, 0.66, 0.1),
      cyl(0.05, 0.05, 0.03, 8, 0, 1.33, 0.1),
      new T.TorusGeometry(0.17, 0.014, 6, 14, Math.PI / 2).rotateY(-Math.PI / 2).translate(0, 1.2, 0.3),
      new T.CylinderGeometry(0.014, 0.014, reach - 0.1, 6).rotateX(Math.PI / 2).translate(0, 1.37, 0.1 + (reach - 0.1) / 2),
      new T.ConeGeometry(0.11, 0.075, 6).translate(0, LAMP_Y + 0.125, reach),
      cyl(0.008, 0.008, 0.08, 5, 0, LAMP_Y + 0.19, reach),
      cyl(0.075, 0.055, 0.025, 6, 0, LAMP_Y - 0.09, reach)
    ]
    for (let k = 0; k < 6; k++) {
      const a = k * Math.PI / 3
      parts.push(cyl(0.006, 0.006, 0.18, 4, Math.sin(a) * 0.075, LAMP_Y, reach + Math.cos(a) * 0.075))
    }
    const move = g => g.rotateY(yaw).translate(l.x - half, 0, l.z - half)
    parts.forEach(p => iron.push(move(p.toNonIndexed())))
    const g = move(new T.SphereGeometry(0.048, 12, 10).scale(1, 1.25, 1).translate(0, LAMP_Y - 0.01, reach))
    const c = LAMP_COLORS[i % LAMP_COLORS.length], n = g.attributes.position.count
    g.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, k) => c[k % 3]), 3))
    glass.push(g)
  })
  const frame = new T.Mesh(mergeGeometries(iron), kit.iron)
  frame.castShadow = false
  frame.receiveShadow = true
  const bulbs = new T.Mesh(mergeGeometries(glass), new T.MeshBasicMaterial({ vertexColors: true }))
  group.add(frame, bulbs)
  group.bulbs = bulbs
  return group
}

function well(rnd) {
  const group = new T.Group()
  const blocks = []
  for (let row = 0; row < 3; row++) for (let k = 0; k < 11; k++) {
    const g = new T.BoxGeometry(0.215, 0.125, 0.13, 2, 2, 2)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * 0.95, p.getY(i) * (1 - Math.abs(p.getX(i))), p.getZ(i))
    g.computeVertexNormals()
    const a = (k + row * 0.5) / 11 * Math.PI * 2
    blocks.push(g.rotateY(a + (rnd() - 0.5) * 0.08).translate(Math.sin(a) * 0.36, 0.065 + row * 0.128, Math.cos(a) * 0.36))
  }
  const ring = new T.Mesh(mergeGeometries(blocks), kit.carved)
  ring.castShadow = ring.receiveShadow = true
  const water = new T.Mesh(new T.CircleGeometry(0.31, 32).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform float time;void main(){
      float r=length(v)*2.,a=atan(v.y,v.x);
      float s=.5+.5*sin(a*3.+r*9.-time*1.6)*sin(a*2.-r*5.+time);
      gl_FragColor=vec4(mix(vec3(.03,.02,.12),vec3(.42,.2,1.3),s*(1.-r*.7)),1.);}`
  }))
  water.position.y = 0.27
  group.add(ring, water)
  group.water = water
  return group
}

function meadow(trunks) {
  const group = new T.Group()
  const ground = new T.Mesh(new T.CircleGeometry(70, 48).rotateX(-Math.PI / 2), kit.grass)
  ground.position.y = -0.03
  ground.receiveShadow = true
  const parts = []
  for (let k = 0; k < trunks.length; k += 3) parts.push(cyl(0.09, 0.17, trunks[k + 1], 7, trunks[k], trunks[k + 1] / 2, trunks[k + 2]))
  group.add(ground, new T.Mesh(mergeGeometries(parts), kit.bark))
  return group
}

function floorPlane(at, uv) {
  const g = new T.BufferGeometry(), index = [], normal = new Float32Array(at.length)
  for (let i = 1; i < normal.length; i += 3) normal[i] = 1
  for (let a = 0; a < at.length / 3; a += 4) index.push(a, a + 2, a + 1, a + 2, a + 3, a + 1)
  g.setAttribute('position', new T.BufferAttribute(at, 3))
  g.setAttribute('normal', new T.BufferAttribute(normal, 3))
  g.setAttribute('uv', new T.BufferAttribute(uv, 2))
  g.setIndex(index)
  return g
}

export function buildWorld(blood, garden) {
  const { e, h, read, random } = blood
  materials(blood)
  const side = garden.size * TEXELS
  useLight(read(Uint16Array, side * side * 4, (at, n) => e.lk_light(h, at, n)), garden.size)
  const half = garden.centre, group = new T.Group()

  // The order of these lists is set in world.blood.
  const sizes = read(Uint32Array, 15, (at, n) => e.lk_world(h, at, n))
  const list = i => read(Float32Array, sizes[i], (at, n) => e.lk_shape(h, i, at, n))

  const floor = new T.Mesh(floorPlane(list(0), list(1)), kit.floor)
  floor.receiveShadow = true

  const shape = new T.BufferGeometry()
  shape.setAttribute('position', new T.BufferAttribute(list(2), 3))
  shape.setAttribute('normal', new T.BufferAttribute(list(3), 3))
  shape.setAttribute('uv', new T.BufferAttribute(list(4), 2))
  shape.setIndex(new T.BufferAttribute(read(Uint32Array, sizes[5], (at, n) => e.lk_hedge_index(h, at, n)), 1))
  const body = new T.Mesh(shape, kit.hedge)
  body.castShadow = body.receiveShadow = true

  const leaves = copies(leafShape(), kit.leaf, list(6), list(7))
  leaves.receiveShadow = true
  const petals = copies(petalShape(), kit.petal, list(8), list(9))
  const field = meadow(list(14))
  const crowns = copies(leafShape(), kit.crown, list(10), list(11))
  const grass = copies(new T.ConeGeometry(0.016, 0.17, 3).translate(0, 0.07, 0), kit.crown, list(12), list(13))
  grass.receiveShadow = true
  field.add(crowns, grass)
  e.lk_world_done(h)

  const lamps = lampPosts(garden.lamps, half)
  const court = well(random(5, 40))
  group.add(floor, body, leaves, petals, lamps, court, field)
  group.traverse(o => { o.frustumCulled = o === floor })
  return {
    group, half, lamps, court,
    dispose() {
      group.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose() })
    }
  }
}
