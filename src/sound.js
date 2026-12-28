// Plays the notes Blood asks for. Every sound is made on the fly; there are no audio files.
export class Sound {
  // `night(kind)` asks Blood for night sounds, plays them and returns the wait until the next.
  constructor(night) { this.muted = localStorage.getItem('lampkin-muted') === '1'; this.ask = night }

  wake() {
    if (this.ctx) { this.ctx.resume(); return }
    const c = (this.ctx = new AudioContext())
    this.out = c.createGain()
    this.out.gain.value = this.muted ? 0 : 0.55
    const squeeze = c.createDynamicsCompressor()
    this.out.connect(squeeze).connect(c.destination)
    const len = c.sampleRate * 1.8, echo = c.createBuffer(2, len, c.sampleRate)
    for (let ch = 0; ch < 2; ch++) { const d = echo.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3 }
    this.room = c.createConvolver()
    this.room.buffer = echo
    const wet = c.createGain()
    wet.gain.value = 0.28
    this.room.connect(wet).connect(this.out)
    this.hiss = echo
    for (const kind of [0, 1]) this.night(kind)
  }

  toggle() {
    this.muted = !this.muted
    localStorage.setItem('lampkin-muted', this.muted ? '1' : '0')
    if (this.ctx) this.out.gain.setTargetAtTime(this.muted ? 0 : 0.55, this.ctx.currentTime, 0.05)
    return this.muted
  }

  night(kind) {
    const wait = this.ask(kind, !document.hidden && this.ctx.state === 'running')
    setTimeout(() => this.night(kind), wait)
  }

  // Eight numbers a note: puff, from, to, at, long, loud, triangle, attack.
  play(notes, count) {
    if (!this.ctx) return
    for (let i = 0; i < count * 8; i += 8) {
      const [puff, from, to, at, long, loud, triangle, attack] = notes.subarray(i, i + 8)
      if (puff) this.puff(from, to, long, loud)
      else this.tone(from, to, at, long, loud, triangle ? 'triangle' : 'sine', attack)
    }
  }

  tone(from, to, at, long, loud, type, attack) {
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain()
    o.type = type
    o.frequency.setValueAtTime(from, t)
    o.frequency.exponentialRampToValueAtTime(to, t + long)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(loud, t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + long)
    o.connect(g)
    g.connect(this.out)
    g.connect(this.room)
    o.start(t)
    o.stop(t + long + 0.05)
  }

  puff(from, to, long, loud) {
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain()
    s.buffer = this.hiss
    f.type = 'bandpass'
    f.Q.value = 1.2
    f.frequency.setValueAtTime(from, t)
    f.frequency.exponentialRampToValueAtTime(to, t + long)
    g.gain.setValueAtTime(loud, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + long)
    s.connect(f).connect(g).connect(this.out)
    s.start(t)
    s.stop(t + long)
  }
}
