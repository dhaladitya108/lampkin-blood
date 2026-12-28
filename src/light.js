import * as T from 'three'

export const HEDGE = 0.64
export const LAMP_Y = 1.16
export const LAMP_COLORS = [[1, 0.5, 0.16], [0.16, 0.85, 0.66], [1, 0.44, 0.13], [0.95, 0.2, 0.24]]
export const TEXELS = 14

export const shared = {
  bake: { value: null }, bakeSize: { value: 19 }, bakeGain: { value: 1 },
  time: { value: 0 }, sway: { value: 1 }, tall: { value: 1 }, leafSize: { value: 1 }
}

// Hands the lamp light that Blood worked out to the graphics card.
export function useLight(data, size) {
  const w = size * TEXELS
  const t = new T.DataTexture(data, w, w, T.RGBAFormat, T.HalfFloatType)
  t.minFilter = t.magFilter = T.LinearFilter
  t.needsUpdate = true
  shared.bake.value?.dispose()
  shared.bake.value = t
  shared.bakeSize.value = size
}

// Adds the baked light to any standard material. Leaves also sway and let light through.
export function lit(material, { leaf = false, probe = 0.2, hedge = false, own = false, soft = false } = {}) {
  material.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vPlace; uniform float time, sway, tall, leafSize;`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        ${hedge ? 'float grow = mix(tall, 1., abs(normal.y)); vMapUv.y *= grow; vNormalMapUv.y *= grow; vRoughnessMapUv.y *= grow;' : ''}`)
      .replace('#include <project_vertex>', `
        vec4 place = vec4(transformed${leaf ? ' * leafSize' : ''}, 1.);
        #ifdef USE_INSTANCING
          place = instanceMatrix * place;
        #endif
        place = modelMatrix * place;
        ${leaf ? `float gust = sin(time * 1.3 + place.x * .9 + place.z * .7) + .5 * sin(time * 3.1 + place.x * 4. + place.z * 5.);
        place.xz += vec2(.011, .007) * gust * sway * smoothstep(0., .8, place.y);` : ''}
        ${leaf || hedge ? 'place.y *= tall;' : ''}
        vPlace = place.xyz;
        vec4 mvPosition = viewMatrix * place;
        gl_Position = projectionMatrix * mvPosition;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        #if defined(USE_SHADOWMAP)
          worldPosition = place;
        #endif`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vPlace; uniform sampler2D bake; uniform float bakeSize, bakeGain, tall;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        vec3 worldN = inverseTransformDirection(normal, viewMatrix);
        vec2 spot = (vPlace.xz + worldN.xz * ${probe.toFixed(2)}) / bakeSize + .5;
        vec4 baked = texture2D(bake, spot);
        float within = step(0., spot.x) * step(0., spot.y) * step(spot.x, 1.) * step(spot.y, 1.);
        baked = mix(vec4(0., 0., 0., 1.), baked, within);
        float low = smoothstep(.7 * tall, .0, vPlace.y);
        float shade = mix(1., baked.a, low * step(-.5, worldN.y));
        ${hedge || leaf ? 'shade *= mix(.36, 1., smoothstep(.0, .58 * tall, vPlace.y));' : ''}
        ${own ? 'reflectedLight.directDiffuse *= .1; reflectedLight.directSpecular *= .1;' : ''}
        ${soft ? 'reflectedLight.directDiffuse /= 1. + 1.6 * max(max(reflectedLight.directDiffuse.r, reflectedLight.directDiffuse.g), reflectedLight.directDiffuse.b); reflectedLight.directSpecular /= 1. + 3. * reflectedLight.directSpecular.r;' : ''}
        reflectedLight.directDiffuse *= mix(1., shade, .45);
        reflectedLight.indirectDiffuse *= shade;
        reflectedLight.indirectSpecular *= shade;
        reflectedLight.indirectDiffuse += baked.rgb * bakeGain * diffuseColor.rgb * mix(1., shade, .5) * ${leaf ? '1.35' : '1.'};`)
  }
  material.customProgramCacheKey = () => `lit${leaf}${hedge}${probe}${own}${soft}`
  return material
}
