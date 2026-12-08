export function playVerdictChime(
  verdict: 'good' | 'borderline' | 'bad',
  enabled: boolean
): void {
  if (!enabled || typeof window === 'undefined') return;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, start: number, duration: number, gainPeak: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = verdict === 'bad' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    };

    if (verdict === 'good') {
      playTone(660, now, 0.14, 0.08);
      playTone(880, now + 0.12, 0.2, 0.09);
    } else if (verdict === 'borderline') {
      playTone(520, now, 0.16, 0.06);
    } else {
      playTone(260, now, 0.16, 0.06);
      playTone(210, now + 0.14, 0.18, 0.05);
    }

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Ignore audio context errors when browser blocks autoplay before user gesture
  }
}
