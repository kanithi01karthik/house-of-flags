let audio,
  beat = 0,
  timer
function note(pitch, delay, length, volume, wave = 'triangle') {
  if (!timer || document.hidden) return
  const osc = audio.createOscillator(),
    gain = audio.createGain()
  const start = audio.currentTime + delay
  osc.type = wave
  osc.frequency.value = 440 * 2 ** ((pitch - 69) / 12)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
  osc.connect(gain).connect(audio.destination)
  osc.start(start)
  osc.stop(start + length + 0.01)
}
function groove() {
  const root = [45, 41, 38, 40][Math.floor(beat / 8)]
  const n = beat % 8
  if ([0, 3, 4, 6].includes(n)) note(root + (n === 6 ? 7 : 0), 0, 0.31, 0.19)
  if (n === 2 || n === 5) for (const offset of [12, 19, 22]) note(root + offset, 0.025, 0.24, 0.035)
  if (n % 2)
    note(
      [76, 79, 81, 84, 83, 81, 79, 76, 74, 76, 77, 81, 80, 76, 71, 68][beat >> 1],
      0.02,
      0.15,
      0.024,
      'square',
    )
  beat = (beat + 1) % 32
}
export function toggleSound() {
  if (timer) {
    clearInterval(timer)
    timer = null
    for (const sample of document.querySelectorAll('audio')) sample.pause()
    audio.suspend()
    return false
  }
  audio ??= new AudioContext()
  audio.resume()
  timer = setInterval(groove, 160)
  groove()
  return true
}
export function cue(event) {
  if (!timer || document.hidden) return
  if (event === 'open' || event === 'win') {
    const sample = document.getElementById(event === 'open' ? 'bell' : 'complete')
    sample.volume = 0.26
    sample.currentTime = 0
    sample.play().catch(() => {})
  }
  const notes = {
    open: [60, 67, 72],
    miss: [52, 46],
    click: [74],
    spin: [57, 60, 57],
    win: [60, 64, 67, 72, 76, 79, 84],
  }[event]
  notes.forEach((pitch, i) => note(pitch, i * 0.085, 0.29, 0.065, 'square'))
}
