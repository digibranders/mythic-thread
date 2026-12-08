/**
 * Plays Satie's Gymnopedie No. 1 for the sketch scroll, softly, through the browser's own sound. It is off until
 * the visitor asks for it, because browsers do not let a page make sound on its own.
 */
import { GYMNOPEDIE, GYMNOPEDIE_SECONDS } from './gymnopedie';

const VOLUME = 0.045;
const GAP_SECONDS = 2;

let context: AudioContext | null = null;
let master: GainNode | null = null;
let timer = 0;

function ensureAudio(): AudioContext {
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);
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

function playPiece(from: number): void {
  for (const [start, duration, midi] of GYMNOPEDIE) voice(midi, start, duration, from);
}

/**
 * The music belongs to the hero section only. Its control shows while the hero is on screen, and leaving the hero
 * pauses the music, so it never plays over the rest of the page.
 */
export function initMusic(button: HTMLButtonElement, hero: HTMLElement): void {
  let playing = false;
  const playIcon = button.querySelector<SVGElement>('[data-icon="play"]');
  const pauseIcon = button.querySelector<SVGElement>('[data-icon="pause"]');
  const show = (): void => {
    button.setAttribute('aria-pressed', String(playing));
    button.setAttribute('aria-label', playing ? 'Pause music' : 'Play music');
    playIcon?.toggleAttribute('hidden', playing);
    pauseIcon?.toggleAttribute('hidden', !playing);
  };
  const pause = (): void => {
    if (!playing) return;
    playing = false;
    window.clearInterval(timer);
    if (master && context) master.gain.setTargetAtTime(0, context.currentTime, 0.4);
    show();
  };
  const play = (): void => {
    const audio = ensureAudio();
    playing = true;
    void audio.resume();
    if (master) master.gain.setTargetAtTime(1, audio.currentTime, 0.6);
    playPiece(audio.currentTime + 0.1);
    const loop = (GYMNOPEDIE_SECONDS + GAP_SECONDS) * 1000;
    timer = window.setInterval(() => playPiece(audio.currentTime + 0.1), loop);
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
