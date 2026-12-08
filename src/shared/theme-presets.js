const kebabThemes = [
  ['cosy','Cosy pastel'], ['space','Space'], ['cream','Warm cream'],
  ['matcha','Matcha'], ['midnight','Midnight'],
];

const orbitThemes = [
  ["astro","Astro","Java Orbit · Space","#0b0e18","#131a28","#eaf0ff","#a7b3ce","#95adfa","#475da7"],
  ["deep-orbit","Deep Orbit","Java Orbit · Space","#080e20","#101e3e","#e6f3ff","#9db4dc","#72c8ff","#175c9f"],
  ["infrared","Infrared","Java Orbit · Space","#180910","#32121f","#ffeaf0","#e4a5b7","#ff85a3","#a02e54"],
  ["violet-nebula","Violet Nebula","Java Orbit · Space","#120a20","#251638","#f8efff","#c4addc","#d5a3ff","#7539a4"],
  ["solar-flare","Solar Flare","Java Orbit · Space","#1a0d04","#351b0a","#fff0de","#e9ba91","#ffb765","#a34513"],
  ["lunar-eclipse","Lunar Eclipse","Java Orbit · Space","#121316","#222429","#f5f5f1","#b7bbc5","#dce5f5","#4e5a70"],
  ["ocean-depths","Ocean Depths","Java Orbit · Cool","#031619","#092a32","#e1fbff","#9ac6cd","#66e5eb","#076a73"],
  ["glacier","Glacier","Java Orbit · Cool","#101a25","#1b2b3a","#effaff","#aec9dc","#b0e4ff","#315e82"],
  ["blue-hour","Blue Hour","Java Orbit · Cool","#151126","#241f43","#f7edff","#c2b5e2","#bab0ff","#53469f"],
  ["jade-night","Jade Night","Java Orbit · Cool","#061713","#102a22","#e5fff1","#a4cdb7","#77edb6","#236d54"],
  ["ember","Ember","Java Orbit · Warm","#1c100b","#34201b","#fff0e4","#d6b4a3","#ffa18c","#963d32"],
  ["mulberry","Mulberry","Java Orbit · Warm","#1d0f1e","#322036","#fff1fb","#d8b4d4","#f2a5df","#89386f"],
  ["copper-dusk","Copper Dusk","Java Orbit · Warm","#171211","#2d211d","#fcf0e8","#d5b9aa","#eeac8a","#895238"],
  ["rose-quartz","Rose Quartz","Java Orbit · Warm","#201820","#362a35","#fff3f8","#d8bdca","#fac5da","#804d68"],
  ["olive-grove","Olive Grove","Java Orbit · Earth","#141508","#262913","#f7f8e4","#c1c59e","#d3e472","#57651f"],
  ["desert-night","Desert Night","Java Orbit · Earth","#18150e","#30281a","#fff6de","#dac49c","#f3cc79","#7c5c25"],
  ["terracotta","Terracotta","Java Orbit · Earth","#21130e","#3c231b","#fff0e8","#dcb4a3","#f0b29b","#8a4832"],
  ["woodland","Woodland","Java Orbit · Earth","#0e1911","#1c2b1d","#eef9e9","#b1c9aa","#a9df93","#446739"],
  ["github-dark","GitHub Dark","Java Orbit · Classic","#0d1117","#161b22","#e6edf3","#a0aab6","#79c0ff","#1f7630"],
  ["polar-night","Polar Night","Java Orbit · Classic","#202631","#2e3544","#f2f6fb","#bdc9db","#9bd7d5","#40636f"],
  ["black-and-white","Black and White","Java Orbit · Classic","#050505","#171717","#fafafa","#c8c8c8","#ededed","#4a4a4a"],
];

const colorKeys = ['page','paper','ink','soft','accent','action'];
const orbitPalettes = new Map(orbitThemes.map(([id,,, ...colors])=>[id,colors]));

export const themeGroups = new Map([['kebab-case',kebabThemes]]);
for (const [id,name,group] of orbitThemes) {
  if (!themeGroups.has(group)) themeGroups.set(group,[]);
  themeGroups.get(group).push([id,name]);
}

export const themeIds = new Set([...themeGroups.values()].flatMap(group=>group.map(([id])=>id)));

export function applyOrbitPalette(root, id) {
  const colors=orbitPalettes.get(id);
  root.toggleAttribute('data-orbit-theme',Boolean(colors));
  for (const [index,key] of colorKeys.entries()) {
    if (colors) root.style.setProperty('--'+key,colors[index]);
    else root.style.removeProperty('--'+key);
  }
}
