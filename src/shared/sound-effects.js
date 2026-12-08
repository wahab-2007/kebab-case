export const sounds = [
  ['hover','Hover','ui',true], ['press','Button press','ui'], ['nav','Navigation','ui'],
  ['open','Open panel','ui',true], ['close','Close panel','ui',true], ['select','Select answer','ui',true], ['type','Typing','ui',true],
  ['correct','Correct answer','game'], ['wrong','Incorrect answer','game'], ['lesson','Checkpoint or assessment complete','game'],
  ['xp','Earn XP','game',true], ['level','Level or arcade milestone','game'], ['sticker','Achievement','game'],
  ['start','Round start','game'], ['restart','Round restart','game'], ['tick','Countdown','game'],
  ['over','Round over','game'], ['best','New personal best','game'], ['target','Logic Rush target','game'], ['reload','Logic Rush reload','game'],
];
export const options = [
  ['default','Felt'], ['wood','Wood'], ['chime','Chime'], ['bubble','Bubble'], ['off','Off'],
];
export const effects = new Map(sounds.map(([id,label,bus,quiet])=>[id,{label,bus,defaultSound:quiet?'off':'default'}]));

export const choiceFor = (settings,id) => settings.sounds[id] ?? effects.get(id)?.defaultSound ?? 'off';

export function cleanSoundChoices(input) {
  const result = {};
  if (!input || typeof input !== 'object') return result;
  const legacy = ['wood','chime','bubble'];
  const oldIds = {press:'button-pressed',nav:'transition',correct:'confirm',wrong:'error',lesson:'success',start:'menu-open',
    tick:'clock-tick',level:'level-up',best:'currency',over:'failure',reload:'clicked-out',target:'clicked-in'};
  for (const [id] of sounds) {
    const value = input[id];
    const migrated = legacy.find((_,index)=>oldIds[id] && value===oldIds[id]+'-0'+(index+2));
    if (migrated || options.some(([key])=>key===value)) result[id] = migrated ?? value;
  }
  return result;
}
