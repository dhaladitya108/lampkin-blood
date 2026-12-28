// Loads the Blood module and hides its memory handling from the rest of the page.
const PAGE = 65536

export async function openBlood(source) {
  const { instance } = source instanceof Response
    ? await WebAssembly.instantiateStreaming(source)
    : await WebAssembly.instantiate(source)
  const e = instance.exports
  e.__wasm_call_ctors?.()

  // Borrows `count` numbers of module memory for one call and copies the result out.
  function read(Type, count, call) {
    const bytes = Math.max(8, count * Type.BYTES_PER_ELEMENT)
    const at = e.blood_alloc(bytes, 16) >>> 0
    if (!at) throw new Error('The game ran out of memory')
    call(at, count)
    const copy = new Type(e.memory.buffer, at, count).slice()
    e.blood_free(at, bytes)
    return copy
  }

  // A buffer that stays put, for lists that change every frame.
  function keep(Type, count) {
    const at = e.blood_alloc(count * Type.BYTES_PER_ELEMENT, 16) >>> 0
    let view = new Type(e.memory.buffer, at, count)
    return {
      at, count,
      // Memory can move when it grows, so take a fresh view then.
      get view() { return view.length ? view : (view = new Type(e.memory.buffer, at, count)) }
    }
  }

  return { e, read, keep, pages: () => e.memory.buffer.byteLength / PAGE }
}
