export function createSound() {
  let audio;
  let volume;
  let wind;
  let clap;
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

  function clapSound(kind, {pan = 0, gain = 1} = {}) {
    if (!clap) {
      clap = audio.createBuffer(1, Math.ceil(audio.sampleRate * .22), audio.sampleRate);
      const samples = clap.getChannelData(0);
      for (let i = 0; i < samples.length; i++) {
        const t = i / audio.sampleRate;
        const bursts = Math.exp(-t * 95)
          + (t >= .009 ? .66 * Math.exp(-(t - .009) * 110) : 0)
          + (t >= .019 ? .42 * Math.exp(-(t - .019) * 115) : 0);
        samples[i] = (2 * Math.random() - 1) * (bursts * .57 + .18 * Math.exp(-t * 29));
      }
    }
    const source = audio.createBufferSource();
    source.buffer = clap;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = kind === 'echo' ? 1500 : 4200;
    const strength = audio.createGain();
    strength.gain.value = Math.max(0, Math.min(1, gain)) * (kind === 'echo' ? .75 : 1);
    source.connect(filter).connect(strength);
    if (typeof audio.createStereoPanner === 'function') {
      const stereo = audio.createStereoPanner();
      stereo.pan.value = Math.max(-1, Math.min(1, pan));
      strength.connect(stereo).connect(volume);
    } else {
      strength.connect(volume);
    }
    source.start();
  }

  function sound(kind, options) {
    if (!audio) return;
    if (kind === 'clap' || kind === 'echo') {
      clapSound(kind, options);
      return;
    }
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
