const note = (pitch, time, duration, strength = 1)=>({pitch,time,duration,strength});

// Pitches are MIDI note numbers. Each pattern was composed for this interface.
const scores = {
  hover: [note(78,0,.047,.38)],
  press: [note(61,0,.105,.72)],
  nav: [note(62,0,.13,.7),note(69,.045,.17,.56)],
  open: [note(60,0,.11,.65),note(64,.042,.14,.56)],
  close: [note(65,0,.10,.58),note(60,.042,.12,.6)],
  select: [note(66,0,.085,.53)],
  type: [note(58,0,.047,.36)],
  correct: [note(64,0,.18,.8),note(71,.055,.23,.62)],
  wrong: [note(63,0,.13,.65),note(58,.06,.19,.62)],
  lesson: [note(60,0,.23),note(67,.065,.27,.75),note(74,.13,.32,.6)],
  xp: [note(74,0,.09,.38),note(78,.035,.11,.34)],
  level: [note(65,0,.18,.75),note(69,.065,.22,.72),note(77,.13,.33,.65)],
  sticker: [note(72,0,.13,.6),note(76,.05,.17,.58),note(81,.11,.23,.5)],
  start: [note(55,0,.15,.78),note(62,.065,.15,.72),note(67,.13,.17,.74)],
  restart: [note(59,0,.09,.56),note(66,.048,.13,.65)],
  tick: [note(69,0,.067,.52)],
  over: [note(62,0,.18,.69),note(57,.085,.29,.65)],
  best: [note(64,0,.20,.85),note(71,.06,.25,.73),note(76,.125,.27,.67),note(83,.20,.3,.44)],
  target: [note(51,0,.105,.85),note(62,.016,.045,.46)],
  reload: [note(55,0,.068,.66),note(61,.052,.11,.58)],
};

const voices = {
  felt: {partials:[[1,.84],[2,.14],[3,.035]],attack:.006, decay:4.9, sweep:-.012, tap:.04, pitch:0},
  wood: {partials:[[1,.67],[2.71,.18],[4.06,.09]],attack:.0025, decay:6.8, sweep:-.035, tap:.17, pitch:-3},
  chime: {partials:[[1,.74],[2,.13],[3.98,.12],[6.02,.045]],attack:.009, decay:4.0, sweep:0, tap:0, pitch:4},
  bubble: {partials:[[1,.88],[2,.10],[3,.027]],attack:.004, decay:5.7, sweep:.30, tap:.05, pitch:1},
};

export function synthesizeCue(event, variation, sampleRate) {
  if (variation === 'off' || !Object.hasOwn(scores,event)) return;
  const notes = scores[event];
  const voice = voices[variation] ?? voices.felt;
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
