export function sourceFingerprint(source) {
  let hash=2166136261;
  for (let index=0;index<source.length;index++) {
    hash=Math.imul(hash^source.charCodeAt(index),16777619);
  }
  return (hash>>>0).toString(16);
}
