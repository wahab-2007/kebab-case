const note = (pitch, time, duration, strength = 1)=>({pitch,time,duration,strength});

// Pitches are MIDI note numbers. Each pattern was composed for this interface.
const scores = {
  hover: ['wood',note(78,0,.047,.38)],
  press: ['bubble',note(77,0,.117,.65)],
  nav: ['wood',note(77,0,.095,.69),note(72,.048,.12,.56)],
  open: ['wood',note(69,0,.11,.65),note(74,.042,.14,.56)],
  close: ['felt',note(76,0,.10,.58),note(71,.042,.12,.6)],
  select: ['felt',note(75,0,.085,.53)],
  type: ['wood',note(70,0,.043,.32)],
  correct: ['wood',note(77,0,.19,.79),note(84,.07,.24,.72)],
  wrong: ['bubble',note(81,0,.17,.69),note(75,.074,.25,.74)],
  lesson: ['bubble',note(72,0,.32),note(78,.092,.37,.75),note(81,.18,.42,.62),note(84,.29,.53,.49)],
  xp: ['felt',note(76,0,.09,.38),note(83,.035,.11,.34)],
  level: ['chime',note(63,0,.28,.75),note(68,.09,.32,.72),note(75,.18,.42,.62),note(80,.29,.54,.54)],
  sticker: ['chime',note(71,0,.13,.6),note(76,.05,.17,.58),note(83,.11,.23,.5)],
  start: ['wood',note(77,0,.10,.77),note(83,.052,.13,.67)],
  restart: ['felt',note(72,0,.09,.56),note(79,.048,.13,.65)],
  tick: ['wood',note(77,0,.052,.44)],
  over: ['felt',note(58,0,.32,.78),note(53,.13,.42,.73),note(48,.28,.67,.65)],
  best: ['chime',note(77,0,.15,.61),note(81,.046,.17,.58),note(88,.10,.23,.41)],
  target: ['bubble',note(91,0,.026,.45)],
  reload: ['bubble',note(88,0,.028,.40),note(92,.027,.026,.41)],
};

const voices = {
  felt: {partials:[[1,.84],[2,.14],[3,.035]],attack:.006, decay:4.9, sweep:-.012, tap:.04, pitch:0},
  wood: {partials:[[1,.67],[2.71,.18],[4.06,.09]],attack:.0025, decay:6.8, sweep:-.035, tap:.17, pitch:-3},
  chime: {partials:[[1,.74],[2,.13],[3.98,.12],[6.02,.045]],attack:.009, decay:4.0, sweep:0, tap:0, pitch:4},
  bubble: {partials:[[1,.88],[2,.10],[3,.027]],attack:.004, decay:5.7, sweep:.30, tap:.05, pitch:1},
};

export function synthesizeCue(event, sampleRate) {
  if (!Object.hasOwn(scores,event)) return;
  const [instrument,...notes] = scores[event];
  const voice = voices[instrument];
  const frames = Math.ceil(Math.max(...notes.map(tone=>tone.time+tone.duration))*sampleRate);
  const waveform = new Float32Array(frames);
  for (const {pitch,time,duration,strength} of notes) {
    const offset = Math.round(time*sampleRate);
    const count = Math.min(Math.round(duration*sampleRate),frames-offset);
    const frequency = 440 * 2**((pitch+voice.pitch-69)/12);
    let phase = 0;
    let random = pitch+offset+1;
    let previous = 0;
    for (let index = 0; index < count; index++) {
      const t = index/sampleRate;
      phase += 2*Math.PI*frequency*(1+voice.sweep*Math.exp(-t*52))/sampleRate;
      const swell = Math.sin(Math.PI/2*Math.min(t/voice.attack,1))**2;
      const decay = Math.exp(-t/duration*voice.decay);
      const release = Math.min(1,(count-1-index)/(sampleRate*.014));
      let tone = 0;
      for (const [ratio,amount] of voice.partials) tone += Math.sin(phase*ratio)*amount;
      random = (Math.imul(1664525,random)+1013904223) >>> 0;
      previous += .34*((random/0x80000000-1)-previous);
      const tap = previous*voice.tap*Math.exp(-t*115);
      waveform[offset+index] += (tone+tap)*swell*decay*release*strength*.33;
    }
  }
  // Leave headroom for feedback cues that coincide with a button click.
  const peak = waveform.reduce((max,value)=>Math.max(max,Math.abs(value)),0);
  if (peak > .42) for (let index = 0; index < frames; index++) waveform[index] *= .42/peak;
  return waveform;
}
