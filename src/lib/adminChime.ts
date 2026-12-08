/** Soft two-tone alert for new kitchen orders — Web Audio, no asset file. */

let sharedCtx: AudioContext | null = null;

function ctx() {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!sharedCtx) sharedCtx = new AC();
  return sharedCtx;
}

export async function playNewOrderChime() {
  const audio = ctx();
  if (!audio) return;
  if (audio.state === 'suspended') {
    try {
      await audio.resume();
    } catch {
      return;
    }
  }

  const now = audio.currentTime;
  const master = audio.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(0.18, now + 0.02);
  master.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
  master.connect(audio.destination);

  const tone = (freq: number, start: number, dur: number) => {
    const osc = audio.createOscillator();
    const g = audio.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(1, start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  };

  tone(784, now, 0.16); // G5
  tone(988, now + 0.14, 0.22); // B5
}

export function flashDocumentTitle(message: string, ms = 4500) {
  if (typeof document === 'undefined') return;
  const prev = document.title;
  document.title = message;
  window.setTimeout(() => {
    if (document.title === message) document.title = prev;
  }, ms);
}
