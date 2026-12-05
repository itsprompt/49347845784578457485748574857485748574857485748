const PLUGAudio = (() => {
  let context = null;
  let master = null;
  let noiseBuffer = null;
  let volume = 0.5;
  let muted = false;

  const motors = new Map();

  async function init() {
    if (!context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;

      context = new AudioContext();

      master = context.createGain();
      master.gain.value = muted ? 0 : volume;

      const compressor = context.createDynamicsCompressor();

      master.connect(compressor);
      compressor.connect(context.destination);

      noiseBuffer = context.createBuffer(
        1,
        context.sampleRate * 2,
        context.sampleRate,
      );

      const samples = noiseBuffer.getChannelData(0);

      for (let i = 0; i < samples.length; i++) {
        samples[i] = Math.random() * 2 - 1;
      }
    }

    if (context.state === "suspended") {
      await context.resume();
    }

    return context;
  }

  function isReady() {
    return context?.state === "running";
  }

  function setVolume(value) {
    volume = Math.max(0, Math.min(1, Number(value)));

    if (master) {
      master.gain.setTargetAtTime(
        muted ? 0 : volume,
        context.currentTime,
        0.025,
      );
    }
  }

  function setMuted(value) {
    muted = Boolean(value);
    setVolume(volume);
  }

  function tone(
    frequency,
    endFrequency,
    duration,
    type = "sine",
    gain = 0.1,
    delay = 0,
  ) {
    if (!isReady()) return;

    const start = context.currentTime + delay;
    const end = start + duration;

    const oscillator = context.createOscillator();
    const envelope = context.createGain();

    oscillator.type = type;

    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(1, endFrequency),
      end,
    );

    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(
      gain,
      start + Math.min(0.01, duration / 2),
    );
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);

    oscillator.connect(envelope);
    envelope.connect(master);

    oscillator.start(start);
    oscillator.stop(end);

    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
  }

  function createMotor(port) {
    const oscillator = context.createOscillator();
    const harmonic = context.createOscillator();
    const noise = context.createBufferSource();

    const oscillatorGain = context.createGain();
    const harmonicGain = context.createGain();
    const noiseGain = context.createGain();
    const filter = context.createBiquadFilter();
    const output = context.createGain();

    oscillator.type = "triangle";
    harmonic.type = "sawtooth";

    oscillator.frequency.value = 65;
    harmonic.frequency.value = 195;

    oscillatorGain.gain.value = 0.45;
    harmonicGain.gain.value = 0.08;
    noiseGain.gain.value = 0.25;

    noise.buffer = noiseBuffer;
    noise.loop = true;

    filter.type = "lowpass";
    filter.frequency.value = 1000;

    output.gain.value = 0;

    oscillator.connect(oscillatorGain);
    harmonic.connect(harmonicGain);
    noise.connect(noiseGain);

    oscillatorGain.connect(filter);
    harmonicGain.connect(filter);
    noiseGain.connect(filter);

    filter.connect(output);
    output.connect(master);

    oscillator.start();
    harmonic.start();
    noise.start();

    const device = {
      oscillator,
      harmonic,
      noise,
      oscillatorGain,
      harmonicGain,
      noiseGain,
      filter,
      output,
    };

    motors.set(port, device);

    return device;
  }

  function motor(port, speed) {
    if (!isReady()) return;

    speed = Number(speed);

    if (!Number.isFinite(speed)) return;

    speed = Math.max(-100, Math.min(100, speed));

    if (speed === 0 && !motors.has(port)) return;

    const device = motors.get(port) || createMotor(port);

    const power = Math.abs(speed) / 100;
    const frequency = 65 + power * 340;
    const now = context.currentTime;

    device.oscillator.frequency.setTargetAtTime(frequency, now, 0.075);

    device.harmonic.frequency.setTargetAtTime(frequency * 3, now, 0.075);

    device.filter.frequency.setTargetAtTime(400 + power * 2600, now, 0.075);

    device.output.gain.setTargetAtTime(
      power === 0 ? 0 : 0.04 + power * 0.13,
      now,
      0.1,
    );
  }

  function stopMotor(port) {
    motor(port, 0);
  }

  function stopAllMotors() {
    for (const port of motors.keys()) {
      stopMotor(port);
    }
  }

  function ledOn() {
    tone(1050, 1550, 0.09, "sine", 0.08);
    tone(2100, 2600, 0.045, "sine", 0.025);
  }

  function ledOff() {
    tone(1100, 450, 0.1, "sine", 0.08);
  }

  function connect() {
    tone(440, 520, 0.14, "sine", 0.08);
    tone(660, 660, 0.16, "sine", 0.08, 0.1);
    tone(880, 880, 0.28, "sine", 0.08, 0.2);
  }

  function disconnect() {
    stopAllMotors();

    tone(880, 660, 0.14, "sine", 0.08);
    tone(520, 220, 0.25, "sine", 0.08, 0.12);
  }

  function click() {
    tone(180, 100, 0.035, "triangle", 0.04);
  }

  function run() {
    tone(500, 850, 0.12, "triangle", 0.08);
  }

  function stop() {
    stopAllMotors();
    tone(550, 240, 0.15, "triangle", 0.08);
  }

  function success() {
    const notes = [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((note, index) => {
      tone(note, note, 0.28, "sine", 0.08, index * 0.075);
    });
  }

  function error() {
    tone(310, 260, 0.15, "triangle", 0.08);
    tone(220, 160, 0.2, "triangle", 0.08, 0.12);
  }

  function collision(intensity = 0.6) {
    intensity = Math.max(0, Math.min(1, Number(intensity)));

    if (!intensity) return;

    tone(140, 35, 0.16, "triangle", intensity * 0.15);
  }

  function missionComplete() {
    const notes = [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((note, index) => {
      tone(note, note, 0.35, "sine", 0.08, index * 0.12);
      tone(note * 2, note * 2, 0.2, "sine", 0.025, index * 0.12);
    });
  }

  function reset() {
    if (!context) return;

    const now = context.currentTime;

    for (const device of motors.values()) {
      device.output.gain.setTargetAtTime(0, now, 0.02);

      device.oscillator.stop(now + 0.15);
      device.harmonic.stop(now + 0.15);
      device.noise.stop(now + 0.15);

      device.oscillator.onended = () => {
        Object.values(device).forEach((node) => {
          node.disconnect();
        });
      };
    }

    motors.clear();
  }
  function speak(message) {
    if (muted || !window.speechSynthesis) return;

    const speech = new SpeechSynthesisUtterance("Code Sent" + String(message));

    speech.lang = "en-US";
    speech.pitch = 1.15;
    speech.rate = 1.0;
    speech.volume = volume;

    window.speechSynthesis.speak(speech);
  }

  function stopSpeaking() {
    window.speechSynthesis?.cancel();
  }

  return Object.freeze({
    init,
    isReady,
    setVolume,
    setMuted,
    motor,
    stopMotor,
    stopAllMotors,
    ledOn,
    ledOff,
    connect,
    disconnect,
    click,
    run,
    stop,
    success,
    error,
    collision,
    missionComplete,
    reset,
    speak,
    stopSpeaking,
  });
})();

window.PLUGAudio = PLUGAudio;
