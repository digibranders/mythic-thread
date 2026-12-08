/**
 * Plays Satie's Gymnopedie No. 1 for the hero section, softly, through the browser's own sound. It is off until
 * the visitor asks for it, because browsers do not let a page make sound on its own. The loops are scheduled on
 * the audio clock, and pausing suspends that clock, so two copies of the piece can never overlap.
 */
import { GYMNOPEDIE, GYMNOPEDIE_SECONDS } from './gymnopedie';

const VOLUME = 0.03;
const GAP_SECONDS = 2;
const LOOK_AHEAD_SECONDS = 4;
const LOOP_SECONDS = GYMNOPEDIE_SECONDS + GAP_SECONDS;

let context: AudioContext | null = null;
let master: GainNode | null = null;

function ensureAudio(): AudioContext {
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0;
    // a gentle limiter keeps the sum of many soft notes from ever clipping on a small speaker
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.knee.value = 6;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.005;
    limiter.release.value = 0.2;
    master.connect(limiter);
    limiter.connect(context.destination);
  }
  return context;
}

/** Frequency in hertz of a MIDI note, with A4 (note 69) at 440 Hz. */
function frequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** One piano-like note: a quick attack, then a soft fade that carries on a little after the key is released. */
function voice(midi: number, start: number, duration: number, at: number): void {
  if (!context || !master) return;
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  const begin = at + start;
  const end = begin + Math.max(duration, 0.2) + 1.2;
  oscillator.type = 'sine';
  oscillator.frequency.value = frequency(midi);
  envelope.gain.setValueAtTime(0, begin);
  envelope.gain.linearRampToValueAtTime(VOLUME, begin + 0.02);
  envelope.gain.exponentialRampToValueAtTime(0.0001, end);
  oscillator.connect(envelope);
  envelope.connect(master);
  oscillator.start(begin);
  oscillator.stop(end + 0.1);
}

export function initMusic(button: HTMLButtonElement, hero: HTMLElement): void {
  let playing = false;
  let nextLoopAt = 0;
  let timer = 0;
  const playIcon = button.querySelector<SVGElement>('[data-icon="play"]');
  const pauseIcon = button.querySelector<SVGElement>('[data-icon="pause"]');

  const show = (): void => {
    button.setAttribute('aria-pressed', String(playing));
    button.setAttribute('aria-label', playing ? 'Pause music' : 'Play music');
    playIcon?.toggleAttribute('hidden', playing);
    pauseIcon?.toggleAttribute('hidden', !playing);
  };

  // schedules the piece a few seconds ahead of the audio clock, so timing never drifts
  const scheduleAhead = (audio: AudioContext): void => {
    while (nextLoopAt < audio.currentTime + LOOK_AHEAD_SECONDS) {
      for (const [start, duration, midi] of GYMNOPEDIE) voice(midi, start, duration, nextLoopAt);
      nextLoopAt += LOOP_SECONDS;
    }
  };

  const pause = (): void => {
    if (!playing || !context || !master) return;
    playing = false;
    window.clearInterval(timer);
    const audio = context;
    master.gain.setTargetAtTime(0, audio.currentTime, 0.03);
    // suspending freezes the audio clock, so resuming carries on exactly where the piece stopped
    window.setTimeout(() => void audio.suspend(), 120);
    show();
  };

  const play = (): void => {
    const audio = ensureAudio();
    playing = true;
    void audio.resume();
    if (master) master.gain.setTargetAtTime(1, audio.currentTime, 0.05);
    if (nextLoopAt < audio.currentTime) nextLoopAt = audio.currentTime + 0.1;
    scheduleAhead(audio);
    timer = window.setInterval(() => scheduleAhead(audio), 1000);
    show();
  };

  button.addEventListener('click', () => (playing ? pause() : play()));
  // the control and the music follow the hero: away from it, both stop
  new IntersectionObserver(
    ([entry]) => {
      const inHero = entry?.isIntersecting === true;
      button.hidden = !inHero;
      if (!inHero) pause();
    },
    { threshold: 0.25 },
  ).observe(hero);
  show();
}
