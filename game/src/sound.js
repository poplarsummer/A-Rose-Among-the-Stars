export function createSound() {
  let audio;
  let volume;
  let wind;
  let muted = false;

  function start() {
    if (!window.AudioContext) return;
    if (!audio) {
      audio = new AudioContext();
      volume = audio.createGain();
      volume.gain.value = muted ? 0 : .36;
      volume.connect(audio.destination);
      const length = audio.sampleRate * 3;
      const buffer = audio.createBuffer(1, length, audio.sampleRate);
      const data = buffer.getChannelData(0);
      let previous = 0;
      for (let i = 0; i < length; i++) {
        previous = .94 * previous + .06 * (Math.random() * 2 - 1);
        data[i] = previous;
      }
      const breeze = audio.createBufferSource();
      breeze.buffer = buffer;
      breeze.loop = true;
      const filter = audio.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      wind = audio.createGain();
      wind.gain.value = 0;
      breeze.connect(filter).connect(wind).connect(volume);
      breeze.start();
    }
    audio.resume().catch(() => {});
  }

  function sound(kind) {
    if (!audio) return;
    const notes = {
      wood: [187, 128, .18, 'triangle'],
      glass: [934, 668, .33, 'sine'],
      chime: [660, 990, .55, 'sine'],
      wind: [245, 146, .38, 'sine'],
      click: [310, 172, .12, 'triangle'],
      lamp: [502, 780, .31, 'sine']
    };
    const [first, last, length, wave] = notes[kind] || notes.click;
    const at = audio.currentTime;
    const voice = audio.createOscillator();
    const amplitude = audio.createGain();
    voice.type = wave;
    voice.frequency.setValueAtTime(first, at);
    voice.frequency.exponentialRampToValueAtTime(last, at + length);
    amplitude.gain.setValueAtTime(.001, at);
    amplitude.gain.linearRampToValueAtTime(.17, at + .025);
    amplitude.gain.exponentialRampToValueAtTime(.001, at + length);
    voice.connect(amplitude).connect(volume);
    voice.start(at);
    voice.stop(at + length);
  }

  return {
    start,
    sound,
    breeze(level) { wind?.gain.setTargetAtTime(level, audio.currentTime, .45); },
    mute(value) {
      muted = value;
      volume?.gain.setTargetAtTime(value ? 0 : .36, audio.currentTime, .09);
    }
  };
}
