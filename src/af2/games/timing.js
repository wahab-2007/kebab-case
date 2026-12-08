export function timing(mode, start, perQuestion, duration = 60) {
  const deadline = mode === 'blitz' ? start + duration * 1000 : Infinity;
  let question = Infinity;
  const timed = mode !== 'zen';
  return {
    round(now, seconds = perQuestion) {
      question = timed && mode!=='blitz' ? now + seconds*1000 : Infinity;
    },
    reading(now) {
      const end = Math.min(deadline,question);
      const limit = mode==='blitz' ? duration * 1000 : perQuestion * 1000;
      return { remaining: Math.max(0,end-now), ratio: Number.isFinite(end) ? Math.max(0,Math.min(1,(end-now)/limit)) : 1,
        expired: now>=end };
    },
  };
}
