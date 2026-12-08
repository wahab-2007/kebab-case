import { synthesizeCue } from './synth.js';

const interfaceEvents = new Set(['hover','press','nav','open','close','select','type']);

export function makeAudio(getSettings) {
  let context;
  let gains;
  let resume;
  let active = 0;
  const buffers = new Map();
  const last = new Map();

  function update() {
    if (!gains) return;
    const settings = getSettings();
    for (const [bus,gain] of Object.entries(gains)) {
      gain.gain.setTargetAtTime(settings.mute?0:settings[bus],context.currentTime,.018);
    }
  }

  function unlock() {
    if (!context) {
      const Constructor = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!Constructor) return;
      try {
        const settings = getSettings();
        const created = new Constructor();
        gains = Object.fromEntries(['ui','game'].map(bus=>{
          const gain = created.createGain();
          gain.gain.value = settings.mute ? 0 : settings[bus];
          gain.connect(created.destination);
          return [bus,gain];
        }));
        context = created;
      } catch { return; }
    }
    if (context.state==='suspended' && !resume) resume = context.resume().catch(()=>{}).finally(()=>{resume=undefined;});
    return resume;
  }

  function sourceFor(event) {
    const settings = getSettings();
    const bus = interfaceEvents.has(event) ? 'ui' : 'game';
    if (!gains || settings.mute || !settings[bus] || context.state!=='running') return;
    if (!buffers.has(event)) {
      const samples = synthesizeCue(event,context.sampleRate);
      if (!samples) return;
      const buffer = context.createBuffer(1,samples.length,context.sampleRate);
      buffer.copyToChannel(samples,0);
      buffers.set(event,buffer);
    }
    const source = context.createBufferSource();
    source.buffer = buffers.get(event);
    source.connect(gains[bus]);
    return source;
  }

  function play(event) {
    if (!gains || active>=6) return;
    const now = performance.now();
    const cooldown = event==='hover' ? 160 : event==='type' ? 95 : 24;
    if (now-(last.get(event) ?? -Infinity)<cooldown) return;
    if (context.state==='suspended' && resume) {
      resume.then(()=>{ if (performance.now()-now<200 && context.state==='running') play(event); });
      return;
    }
    const source = sourceFor(event);
    if (!source) return;
    last.set(event,now);
    source.onended = ()=>{ active--; source.disconnect(); };
    source.start();
    active++;
  }

  return {play,unlock,update};
}
