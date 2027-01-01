import '@fontsource/young-serif'
import './style.css'
import * as T from 'three'
import { LAMP_COLORS, LAMP_Y, shared } from './light.js'
import { buildWorld } from './world.js'
import { chunk } from './chunks.js'
import { acorn, foe, halo, lampkin, sunflower } from './cast.js'
import { Lens } from './post.js'
import { Sound } from './sound.js'
import { clearGarden, closePicker, journey, loadJourney, openPicker, picking, starText } from './picker.js'
import { openBlood } from './blood.js'
import wasm from './lampkin.wasm?url'

const $ = id => document.getElementById(id)
const demo = new URLSearchParams(location.search).has('demo')
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const phone = matchMedia('(pointer: coarse)').matches

// ---- the game itself runs in Blood; this page only draws what it says

const blood = await openBlood(await fetch(wasm))
const { e, read, keep } = blood
const h = blood.h = e.lk_new(Math.random() * 2 ** 32, demo, calm)
const random = blood.random = (seed, n) => { const v = read(Float64Array, n, (at, c) => e.lk_random(seed, at, c)); let i = 0; return () => v[i++] }
const pose = keep(Float64Array, 160), news = keep(Float64Array, 256), notes = keep(Float64Array, 512), dots = keep(Float32Array, 2048)
const SPARKS = 260, FLIES = 90
const seedSpots = keep(Float32Array, 27 * 27 * 16), sparkSpots = keep(Float32Array, SPARKS * 6), flySpots = keep(Float32Array, FLIES * 6)
// Both lists follow the order of the enums in game.blood.
const STATES = ['title', 'ready', 'play', 'lost', 'won', 'over']
const NEWS = ['garden', 'ready', 'go', 'over', 'flareEnd', 'acornGone', 'life', 'acorn', 'drop', 'flare', 'acornShown', 'won', 'rise', 'catch', 'lost']
const game = { state: 'title', score: 0, level: 1, lives: 0, garden: null }

function readGarden() {
  const [level, size, centre, open, drops, flares, lamps] = read(Float64Array, 7, (at, n) => e.lk_garden(h, at, n))
  const rows = (list, count, wide) => {
    const v = read(Float64Array, count * wide, (at, n) => e.lk_tiles(h, list, at, n))
    return Array.from({ length: count }, (_, i) => v.subarray(i * wide, i * wide + wide))
  }
  return {
    level, size, centre, drops, open: rows(0, open, 2), flares: rows(2, flares, 2),
    lamps: rows(4, lamps, 4).map(([x, z, lx, lz]) => ({ x, z, lx, lz }))
  }
}

const renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
renderer.toneMapping = T.NoToneMapping
renderer.outputColorSpace = T.LinearSRGBColorSpace
const lens = new Lens(renderer, phone)
const scene = new T.Scene()
const camera = new T.PerspectiveCamera(42, 1, 0.05, 160)
const sound = new Sound((kind, loud) => {
  const wait = e.lk_night(h, kind), n = e.lk_notes(h, notes.at, notes.count)
  if (loud) sound.play(notes.view, n)
  return wait
})

// ---- sky and lights

const sky = new T.Mesh(new T.SphereGeometry(110, 32, 20), new T.ShaderMaterial({
  side: T.BackSide, depthWrite: false,
  uniforms: { evening: { value: 0 }, moon: { value: new T.Vector3() }, time: shared.time },
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;uniform float evening,time;uniform vec3 moon;
    float h(vec3 p){return fract(sin(dot(p,vec3(17.1,113.5,71.7)))*43758.5);}
    void main(){vec3 n=normalize(d);float y=max(n.y,0.);
      vec3 night=mix(vec3(.035,.065,.12),vec3(.006,.012,.035),smoothstep(0.,.6,y));
      vec3 cell=floor(n*95.);vec3 f=fract(n*95.)-.5;float s=h(cell);
      night+=step(.988,s)*smoothstep(.32,.0,length(f))*(.6+.4*sin(time*2.+s*900.))*smoothstep(.02,.25,y);
      float m=dot(n,moon);night+=vec3(.95,1.,1.1)*(smoothstep(.9990,.9993,m)*2.4+.10*pow(max(m,0.),90.));
      vec3 dusk=mix(vec3(1.5,.72,.36),vec3(.24,.32,.62),smoothstep(-.05,.5,y));
      dusk+=vec3(2.4,1.1,.4)*(pow(max(m,0.),40.)*.5+smoothstep(.9985,.9992,m)*4.);
      gl_FragColor=vec4(mix(night,dusk,evening),1.);}`
}))
sky.frustumCulled = false
// Drawn last, so only the bits not hidden by the garden cost anything.
sky.renderOrder = 1
scene.add(sky)

const ambient = new T.HemisphereLight(0x6f8fd0, 0x1a2414, 0.5)
const moon = new T.DirectionalLight(0x9dbcff, 1.5)
moon.castShadow = true
moon.shadow.mapSize.set(2048, 2048)
moon.shadow.bias = -0.0006
moon.shadow.normalBias = 0.02
moon.shadow.radius = 2.5
moon.shadow.autoUpdate = false
const heroLight = new T.PointLight(0xff9a4a, 4, 7.5, 1.7)
heroLight.castShadow = true
heroLight.shadow.mapSize.set(512, 512)
heroLight.shadow.bias = -0.006
heroLight.shadow.radius = 3
heroLight.shadow.camera.near = 0.06
scene.add(ambient, moon, moon.target, heroLight)

const MOODS = {
  night: { evening: 0, moon: [-7, 11, -6], light: [0.56, 0.72, 1], power: 1.35, sky: [0.32, 0.45, 0.85], ground: [0.06, 0.1, 0.07], ambient: 0.62, env: 0.55, bake: 1.35, bulbs: 9, haze: [0.022, 0.042, 0.07], mist: 0.24, exposure: 1.3, tint: [0.02, 0.1, 0.3], hero: 3.6, air: 1 },
  evening: { evening: 1, moon: [-10, 6.5, -5], light: [1, 0.62, 0.32], power: 4.6, sky: [0.5, 0.56, 0.85], ground: [0.28, 0.2, 0.12], ambient: 1.9, env: 0.6, bake: 0.4, bulbs: 4, haze: [0.42, 0.25, 0.17], mist: 0.13, exposure: 1, tint: [0.35, 0.1, 0.05], hero: 1.4, air: 0.35 }
}
let mood = localStorage.getItem('lampkin-mood') === 'evening' ? 'evening' : 'night'
const pmrem = new T.PMREMGenerator(renderer), envs = {}
function setMood(name) {
  mood = name
  const m = MOODS[name]
  sky.material.uniforms.evening.value = m.evening
  sky.material.uniforms.moon.value.set(...m.moon).normalize()
  if (!envs[name]) {
    const only = new T.Scene()
    only.add(sky)
    envs[name] = pmrem.fromScene(only, 0.03).texture
    scene.add(sky)
  }
  scene.environment = envs[name]
  scene.environmentIntensity = m.env
  moon.color.setRGB(...m.light); moon.intensity = m.power
  moon.position.set(...m.moon).multiplyScalar(1.6)
  ambient.color.setRGB(...m.sky); ambient.groundColor.setRGB(...m.ground); ambient.intensity = m.ambient
  shared.bakeGain.value = m.bake
  e.lk_mood(h, m.hero, m.air, name === 'night')
  world?.lamps.bulbs.material.color.setScalar(m.bulbs)
  const a = lens.airMat.uniforms, g = lens.gradeMat.uniforms
  a.haze.value.setRGB(...m.haze); a.mist.value = m.mist
  g.exposure.value = m.exposure; g.tint.value.setRGB(...m.tint)
  $('light').textContent = name === 'night' ? 'Night' : 'Evening'
  localStorage.setItem('lampkin-mood', name)
  aimLamps()
}
function aimLamps() {
  if (!world) return
  const a = lens.airMat.uniforms
  a.lamps.value.forEach((v, i) => {
    const l = game.garden.lamps[i - 1]
    if (!i) return
    if (!l) { v.set(0, -99, 0); a.glow.value[i].set(0, 0, 0); return }
    v.set(l.lx - world.half, LAMP_Y, l.lz - world.half)
    a.glow.value[i].set(...LAMP_COLORS[(i - 1) % LAMP_COLORS.length]).multiplyScalar(MOODS[mood].air * 1.5)
  })
}

// ---- things that move

let world, parts, planted = 0, seeds, flowers = []
const hero = lampkin(), nut = acorn()
nut.visible = false
const foes = ['bristle', 'duskwing', 'grump', 'morel'].map(kind => foe(kind, random))
hero.root.scale.setScalar(1.22)
scene.add(hero.root, nut, ...foes.map(f => f.root))

const sparkGeo = new T.BufferGeometry()
sparkGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(SPARKS * 3).fill(-99), 3))
sparkGeo.setAttribute('color', new T.BufferAttribute(new Float32Array(SPARKS * 3), 3))
const dotted = size => new T.PointsMaterial({ size, map: halo(), vertexColors: true, blending: T.AdditiveBlending, depthWrite: false, transparent: true })
const sparkCloud = new T.Points(sparkGeo, dotted(0.17))
sparkCloud.frustumCulled = false
const flyGeo = new T.BufferGeometry()
flyGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(FLIES * 3), 3))
flyGeo.setAttribute('color', new T.BufferAttribute(new Float32Array(FLIES * 3), 3))
const flies = new T.Points(flyGeo, dotted(0.13))
flies.frustumCulled = false
scene.add(sparkCloud, flies)

const seedMat = new T.MeshBasicMaterial({ color: new T.Color(0.75, 1.15, 1.35) })
const seedGeo = new T.SphereGeometry(0.052, 10, 8).scale(1, 1.3, 1)

function plant() {
  // The same level always grows the same garden, so keep the one we have.
  if (planted === game.level) return
  planted = game.level
  if (world) { scene.remove(world.group); world.dispose(); scene.remove(seeds); seeds.dispose() }
  flowers.forEach(f => scene.remove(f))
  const g = game.garden = readGarden()
  world = buildWorld(blood, g)
  parts = chunk(world.group)
  thinLeaves()
  scene.add(world.group)
  seeds = new T.InstancedMesh(seedGeo, seedMat, g.drops)
  seeds.frustumCulled = false
  scene.add(seeds)
  flowers = g.flares.map(([x, z]) => {
    const mesh = sunflower()
    mesh.position.set(x - world.half, 0, z - world.half)
    scene.add(mesh)
    return mesh
  })
  const r = g.size * 0.75, s = moon.shadow.camera
  s.left = s.bottom = -r; s.right = s.top = r; s.near = 1; s.far = 50
  s.updateProjectionMatrix()
  lens.airMat.uniforms.extent.value = g.size / 2
  setMood(mood)
  drawMap(true)
}

// ---- screen text

let best = Number(localStorage.getItem('lampkin-best')) || 0
const lampIcon = '<svg viewBox="0 0 19 26"><path d="M9.5 1 17 8H2z" fill="#e08a4f"/><path d="M4 9h11l-1 11H5z" fill="#ffc46b"/><path d="M3 21h13v3H3z" fill="#e08a4f"/></svg>'
let shownLives = -1
const write = (id, text) => { if ($(id).textContent !== String(text)) $(id).textContent = text }
function hud() {
  write('score', game.score)
  if (game.score > best) { best = game.score; localStorage.setItem('lampkin-best', best) }
  write('best', best)
  write('level', game.level)
  if (shownLives !== game.lives) {
    shownLives = game.lives
    $('lives').innerHTML = lampIcon.repeat(Math.max(0, Math.min(6, game.lives)))
    $('lives').setAttribute('aria-label', `${game.lives} ${game.lives === 1 ? "life" : "lives"} left`)
  }
}
function call(text) { if (text) $('call').textContent = text; $('call').classList.toggle('on', !!text) }
function panel(title, text, button) {
  $('panel').hidden = !title
  if (!title) return
  $('title').textContent = title; $('text').textContent = text; $('go').textContent = button
  if (!demo) $('go').focus({ preventScroll: true })
}
function pop(x, z, points) {
  const p = new T.Vector3(x - world.half, 0.8, z - world.half).project(camera)
  if (p.z > 1) return
  const b = document.createElement('b')
  b.textContent = points
  b.style.left = `${(p.x * 0.5 + 0.5) * innerWidth}px`
  b.style.top = `${(0.5 - p.y * 0.5) * innerHeight}px`
  $('pops').append(b)
  setTimeout(() => b.remove(), 1100)
}

const map = $('map').getContext('2d')
let mapBase
// Seeds, flowers, acorn, the four chasers, scared, going home, hero.
const DOTS = ['#9fd8e8', '#ff7fa8', '#ffc53d', '#f0503c', '#b48cff', '#7fdca4', '#58a6f0', '#e8f6ff', '#8ab4ff66', '#ffb04a']
function drawMap(fresh) {
  const g = game.garden, px = 230 / g.size
  if (fresh) {
    mapBase = document.createElement('canvas')
    mapBase.width = mapBase.height = 230
    const c = mapBase.getContext('2d')
    c.fillStyle = '#060a0ee6'
    c.beginPath(); c.roundRect(0, 0, 230, 230, 22); c.fill()
    c.fillStyle = '#2b3b45'
    g.open.forEach(([x, z]) => c.fillRect(x * px - 1, z * px - 1, px + 2, px + 2))
  }
  map.clearRect(0, 0, 230, 230)
  map.drawImage(mapBase, 0, 0)
  const n = e.lk_map(h, dots.at, dots.count), v = dots.view
  for (let i = 0; i < n * 4; i += 4) {
    map.fillStyle = DOTS[v[i + 3]]
    map.beginPath(); map.arc((v[i] + 0.5) * px, (v[i + 1] + 0.5) * px, v[i + 2], 0, 7); map.fill()
  }
}

// ---- game events

let ended = 0
function happened(name, x, z, points) {
  if (name === 'garden') plant()
  if (name === 'catch' || name === 'acorn') pop(x, z, points)
  if (name === 'ready') call(`Garden ${game.level}`)
  if (name === 'go') call('')
  // For a cleared garden, `points` is how many lives it took.
  if (name === 'won') call(`Garden cleared\n${starText(clearGarden(game.level, points))}`)
  if (name === 'over') { ended = performance.now(); panel('Lights out', `You scored ${game.score} and reached garden ${game.level}.`, 'Light it again'); $('pause').hidden = true }
}

// ---- cameras

const VIEW_NAMES = { follow: 'Follow view', above: 'Top view' }
let view = localStorage.getItem('lampkin-view') === 'above' ? 'above' : 'follow'
const look = new T.Vector3()
function setView(v) {
  view = v
  e.lk_view(h, v === 'above')
  $('camera').textContent = VIEW_NAMES[v]
  localStorage.setItem('lampkin-view', v)
  thinLeaves()
}
const nextView = () => setView(view === 'follow' ? 'above' : 'follow')
// From the top view on a phone each leaf is smaller than a dot, so draw fewer, bigger ones.
function thinLeaves() {
  const far = phone && view === 'above'
  parts.thin(far ? 0.35 : 1)
  shared.leafSize.value = far ? 1.6 : 1
}
function moveCamera(next) {
  camera.position.set(next(), next(), next())
  camera.lookAt(look.set(next(), next(), next()))
  const fov = next()
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix() }
  $('map').hidden = game.state === 'title' || view === 'above'
}

// ---- controls

let paused = false
function pause(on) {
  if (on && !['play', 'ready'].includes(game.state)) return
  paused = on
  e.lk_pause(h, on)
  $('pause').textContent = on ? 'Resume' : 'Pause'
  if (on) panel('Paused', 'The garden is holding its breath.', 'Keep going'); else panel()
}
function go() {
  sound.wake()
  if (paused) { pause(false); return }
  if (game.state !== 'title' && game.state !== 'over') return
  if (performance.now() - ended < 500) return
  begin(game.level)
}
function begin(level) {
  sound.wake()
  ended = 0; paused = false
  e.lk_pause(h, false)
  $('pause').textContent = 'Pause'
  panel()
  $('hud').hidden = $('pause').hidden = false
  e.lk_start(h, level)
  game.state = 'ready'
}
const press = dir => e.lk_press(h, dir)
const KEYS = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 }
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if (picking()) { if (e.code === 'Escape') closePicker(); return }
  if (e.code in KEYS) { e.preventDefault(); if (!e.repeat && !paused) press(KEYS[e.code]) }
  if (e.repeat) return
  if (e.code === 'KeyC') nextView()
  if (e.code === 'KeyT') setMood(mood === 'night' ? 'evening' : 'night')
  if (e.code === 'KeyM') mute()
  if (e.code === 'KeyP' || e.code === 'Escape') { if (paused) go(); else pause(true) }
  if ((e.code === 'Enter' || e.code === 'Space') && e.target.tagName !== 'BUTTON') { e.preventDefault(); go() }
})
const mute = () => { $('sound').textContent = sound.toggle() ? 'Sound off' : 'Sound on' }
const tool = (id, f) => { $(id).onclick = () => { f(); $(id).blur() } }
$('go').onclick = go
$('pick').onclick = () => openPicker(begin)
$('shut').onclick = closePicker
tool('camera', nextView)
tool('light', () => setMood(mood === 'night' ? 'evening' : 'night'))
tool('sound', mute)
tool('pause', () => (paused ? go() : pause(true)))
let touch = null
$('view').addEventListener('pointerdown', e => { touch = [e.clientX, e.clientY] })
addEventListener('pointermove', e => {
  if (!touch) return
  const dx = e.clientX - touch[0], dy = e.clientY - touch[1]
  if (Math.hypot(dx, dy) < 26) return
  touch = [e.clientX, e.clientY]
  press(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0)
})
for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => { touch = null })
addEventListener('blur', () => { if (!demo) pause(true) })
document.addEventListener('visibilitychange', () => { if (document.hidden && !demo) pause(true) })

// ---- frame

let quality = Math.min(devicePixelRatio, phone ? 1.5 : 2)
function resize() {
  renderer.setPixelRatio(quality)
  renderer.setSize(innerWidth, innerHeight, false)
  lens.resize(Math.round(innerWidth * quality), Math.round(innerHeight * quality))
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
}
addEventListener('resize', () => { resize(); e.lk_snap(h) })

function animate(next, time) {
  shared.time.value = time
  hero.pose(next)
  const p = hero.root.position, a = lens.airMat.uniforms
  heroLight.position.set(p.x, next(), p.z)
  heroLight.intensity = next()
  heroLight.distance = next()
  heroLight.color.setRGB(1, next(), next())
  a.lamps.value[0].set(p.x, 0.38, p.z)
  a.glow.value[0].set(1, 0.42, 0.13).multiplyScalar(next())
  a.time.value = time
  foes.forEach(f => f.pose(next))
  flowers.forEach(f => {
    f.visible = next() === 1
    f.spin.rotation.z = time * 0.5
    f.scale.setScalar(next())
  })
  nut.visible = next() === 1
  nut.position.set(next(), next(), next())
  nut.rotation.y = time * 1.6
  world.court.water.material.uniforms.time.value = time

  e.lk_swarm(h, seedSpots.at, seedSpots.count, sparkSpots.at, sparkSpots.count, flySpots.at, flySpots.count)
  seeds.instanceMatrix.array.set(seedSpots.view.subarray(0, seeds.count * 16))
  seeds.instanceMatrix.needsUpdate = true
  fill(sparkGeo, sparkSpots.view)
  fill(flyGeo, flySpots.view)
}
// Places come first in the list, then colours.
function fill(geometry, v) {
  const { position, color } = geometry.attributes, half = v.length / 2
  position.array.set(v.subarray(0, half))
  color.array.set(v.subarray(half))
  position.needsUpdate = color.needsUpdate = true
}

let last = 0, slow = 0, frames = 0
function frame(now) {
  requestAnimationFrame(frame)
  const real = (now - last) / 1000, dt = Math.min(0.05, real), time = now / 1000
  last = now
  e.lk_frame(h, now, innerWidth, innerHeight, pose.at, pose.count)
  // A copy, because building a new garden below can move the shared memory.
  const v = pose.view.slice()
  let i = 0
  const next = () => v[i++]
  game.state = STATES[next()]; game.score = next(); game.level = next(); game.lives = next()
  const heard = e.lk_notes(h, notes.at, notes.count)
  if (heard) sound.play(notes.view, heard)
  const count = e.lk_news(h, news.at, news.count), told = news.view.slice(0, count * 4)
  for (let k = 0; k < told.length; k += 4) happened(NEWS[told[k]], told[k + 1], told[k + 2], told[k + 3])
  animate(next, time)
  moveCamera(next)
  lens.gradeMat.uniforms.flash.value = next()
  lens.gradeMat.uniforms.time.value = calm ? 0 : time
  // Phones redraw the moon's shadows every second frame.
  moon.shadow.needsUpdate = !phone || frames % 2 === 0
  lens.draw(scene, camera, dt)
  if (game.state !== 'title') { hud(); if (frames % 3 === 0) drawMap() }
  // Drop the resolution a little if this device cannot keep up.
  frames++
  if (frames > 60 && real < 0.2) {
    slow = slow * 0.97 + real * 0.03
    if (slow > 1 / (phone ? 50 : 42) && quality > 0.8) { quality = Math.max(0.8, quality * 0.82); slow = 1 / 60; frames = 0; resize() }
  }
}

$('sound').textContent = sound.muted ? 'Sound off' : 'Sound on'
if (!demo) $('go').focus({ preventScroll: true })
loadJourney()
game.level = journey.open
e.lk_set(h, game.level, 0)
if (journey.open > 1) $('go').textContent = `Play garden ${journey.open}`
plant()
setView(view)
resize()
if (demo) window.lampkin = { game, blood, setView, setMood }
requestAnimationFrame(frame)
