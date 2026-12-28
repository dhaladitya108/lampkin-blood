import * as T from 'three'

function texture(data, size, srgb) {
  const t = new T.DataTexture(data, size, size, T.RGBAFormat)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.minFilter = T.LinearMipmapLinearFilter
  t.magFilter = T.LinearFilter
  t.generateMipmaps = true
  t.anisotropy = 8
  if (srgb) t.colorSpace = T.SRGBColorSpace
  t.needsUpdate = true
  return t
}

// Blood paints the pixels: colour, then normal, then rough.
function painted({ e, read }, which, size) {
  const n = size * size * 4, all = read(Uint8Array, n * 3, (at, count) => e.lk_texture(which, at, count))
  const part = k => all.subarray(k * n, k * n + n)
  return { map: texture(part(0), size, true), normalMap: texture(part(1), size), roughnessMap: texture(part(2), size) }
}

export const flagstones = blood => painted(blood, 0, 1024)
export const foliage = blood => painted(blood, 1, 1024)
export const carvedStone = blood => painted(blood, 2, 512)
