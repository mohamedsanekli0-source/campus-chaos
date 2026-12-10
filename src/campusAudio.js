export function createCampusAudio() {
  let context
  let master
  let interval
  let musicBus
  let atmosphere
  let muted = false
  let volume = .48
  let step = 0
  let nextBeat = 0
  let hurry = false
  const bass = [45, 45, 48, 48, 43, 43, 40, 40]
  const tune = [69, 72, 76, 72, 67, 72, 74, 76, 67, 71, 74, 71, 64, 67, 71, 67]

  function note(midi, when, length, type, level, slide = 0, output = master) {
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    const frequency = 440 * 2 ** ((midi - 69) / 12)
    oscillator.type = type
    oscillator.frequency.setValueAtTime(frequency, when)
    oscillator.frequency.exponentialRampToValueAtTime(frequency * 2 ** (slide / 12), when + length)
    gain.gain.setValueAtTime(.001, when)
    gain.gain.exponentialRampToValueAtTime(level, when + .012)
    gain.gain.exponentialRampToValueAtTime(.001, when + length)
    oscillator.connect(gain).connect(output)
    oscillator.start(when)
    oscillator.stop(when + length + .01)
  }

  function stopMusic() {
    window.clearInterval(interval)
    interval = undefined
    if (musicBus) {
      const bus = musicBus
      bus.gain.setTargetAtTime(.001, context.currentTime, .07)
      window.setTimeout(() => bus.disconnect(), 460)
      musicBus = undefined
    }
  }

  return {
    async enable() {
      if (!context) {
        context = new AudioContext()
        master = context.createGain()
        master.gain.value = muted ? 0 : volume
        master.connect(context.destination)
        const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate)
        const samples = buffer.getChannelData(0)
        for (let i = 1; i < samples.length; i++) samples[i] = samples[i - 1] * .972 + (Math.random() - .5) * .028
        atmosphere = context.createBufferSource()
        atmosphere.buffer = buffer
        atmosphere.loop = true
        const filter = context.createBiquadFilter()
        filter.frequency.value = 360
        const level = context.createGain()
        level.gain.value = .49
        atmosphere.connect(filter).connect(level).connect(master)
        atmosphere.start()
      }
      if (context.state === 'suspended') await context.resume()
    },
    startMusic(mode = 'game') {
      if (!context || interval) return
      musicBus = context.createGain()
      musicBus.connect(master)
      const play = (pitch, time, length, wave, value, slide) => note(pitch, time, length, wave, value, slide, musicBus)
      const menu = mode === 'menu'
      step = 0
      nextBeat = context.currentTime + .03
      interval = window.setInterval(() => {
        if (context.state !== 'running') return
        nextBeat = Math.max(nextBeat, context.currentTime)
        while (nextBeat < context.currentTime + .15) {
          const pulse = menu ? .44 : hurry ? .154 : .218
          if (menu) {
            if (step % 4 === 0) {
              const root = [45, 41, 48, 43][Math.floor(step / 4) % 4]
              for (const [i, semitones] of [0, 7, 12].entries()) {
                play(root + semitones, nextBeat + i * .065, 1.47, 'sine', .068 - i * .012)
              }
            }
            if (step % 2 === 1) play(tune[step % tune.length], nextBeat, .63, 'triangle', .036)
          } else {
            if (step % 2 === 0) play(bass[Math.floor(step / 2) % bass.length], nextBeat, .16, 'triangle', .12)
            if (step % 4 !== 3 || hurry) play(tune[step % tune.length] + (hurry ? 5 : 0), nextBeat, .095, 'sine', .085)
            if (step % 4 === 2) play(36, nextBeat, .075, 'triangle', .11, -14)
          }
          if (step % 7 === 0) {
            for (let i = 0; i < 3; i++) play(99 + i, nextBeat + i * .053, .034, 'sine', .022, -1)
          }
          nextBeat += pulse
          step += 1
        }
      }, 45)
    },
    setHurry(value) { hurry = value },
    setMuted(value) {
      muted = value
      if (context && master) master.gain.setTargetAtTime(value ? 0 : volume, context.currentTime, .025)
    },
    setVolume(value) {
      volume = value * .6
      if (master && !muted) master.gain.setTargetAtTime(volume, context.currentTime, .025)
    },
    effect(kind) {
      if (!context || context.state !== 'running') return
      const now = context.currentTime + .01
      if (kind === 'collect') {
        note(76, now, .13, 'triangle', .24)
        note(88, now + .09, .2, 'sine', .27, 2)
      } else if (kind === 'hit') {
        note(65, now, .28, 'sawtooth', .13, -21)
        note(51, now + .08, .19, 'triangle', .22, -9)
      } else if (kind === 'dash') {
        note(57, now, .19, 'triangle', .12, 21)
      } else if (kind === 'step') {
        note(43, now, .069, 'triangle', .14, -12)
        note(58 + Math.random() * 5, now, .036, 'sawtooth', .038, -9)
      } else if (kind === 'notice' || kind === 'authors') {
        const pitches = kind === 'authors' ? [57, 69, 76, 81, 84] : [76, 81, 76]
        pitches.forEach((pitch, i) => note(pitch, now + i * .125, .37, 'sine', .19))
      } else {
        const jingle = kind === 'win' ? [72, 76, 79, 76, 79, 84, 88, 91] : [69, 67, 61, 48]
        jingle.forEach((pitch, i) => note(pitch, now + i * .13, .27, 'triangle', .22, kind === 'lose' ? -4 - i : 0))
        if (kind === 'win') [48, 55, 60].forEach((pitch, i) => note(pitch, now + .52 + i * .08, .65, 'sine', .15))
      }
    },
    stopMusic,
    dispose() {
      stopMusic()
      atmosphere?.stop()
      if (context) void context.close()
    },
  }
}
