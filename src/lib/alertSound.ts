import type { AlertSound } from '../types';

export const ALERT_SOUND_OPTIONS: { id: AlertSound; label: string }[] = [
  { id: 'none', label: 'Off' },
  { id: 'chime', label: 'Chime' },
  { id: 'pop', label: 'Pop' },
  { id: 'riser', label: 'Riser' },
];

let audioContext: AudioContext | null = null;

function getContext(): AudioContext | null {
  try {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!audioContext || audioContext.state === 'closed') audioContext = new Ctor();
    return audioContext;
  } catch {
    return null;
  }
}

function tone(
  context: AudioContext,
  options: {
    frequency: number;
    start: number;
    duration: number;
    type?: OscillatorType;
    gain?: number;
    endFrequency?: number;
  },
): void {
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  const { frequency, start, duration, type = 'sine', gain = 0.06, endFrequency } = options;
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (endFrequency) {
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + duration);
  }
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(gain, start + 0.025);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(envelope);
  envelope.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.04);
}

function renderSound(sound: AlertSound, context: AudioContext): void {
  const now = context.currentTime + 0.02;
  if (sound === 'chime') {
    tone(context, { frequency: 659.25, start: now, duration: 0.55, gain: 0.045 });
    tone(context, { frequency: 783.99, start: now + 0.13, duration: 0.6, gain: 0.042 });
    tone(context, { frequency: 1046.5, start: now + 0.26, duration: 0.8, gain: 0.04 });
    return;
  }
  if (sound === 'pop') {
    tone(context, {
      frequency: 320,
      endFrequency: 760,
      start: now,
      duration: 0.16,
      type: 'triangle',
      gain: 0.085,
    });
    tone(context, {
      frequency: 820,
      start: now + 0.09,
      duration: 0.12,
      type: 'sine',
      gain: 0.045,
    });
    return;
  }
  if (sound === 'riser') {
    tone(context, {
      frequency: 180,
      endFrequency: 880,
      start: now,
      duration: 0.7,
      type: 'triangle',
      gain: 0.055,
    });
    tone(context, {
      frequency: 360,
      endFrequency: 1320,
      start: now + 0.1,
      duration: 0.55,
      type: 'sine',
      gain: 0.025,
    });
  }
}

export function playAlertSound(sound: AlertSound): void {
  if (!sound || sound === 'none') return;
  const context = getContext();
  if (!context) return;
  const play = () => renderSound(sound, context);
  try {
    if (context.state === 'suspended') {
      context.resume().then(play).catch(() => {});
    } else {
      play();
    }
  } catch {
    // Audio is a preview convenience; never break Studio if it is blocked.
  }
}
