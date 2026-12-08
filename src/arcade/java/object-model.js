export function objectModel() {
  const objects=[];
  const pointers={a:null,b:null};
  const names=new Set(Object.keys(pointers));
  return {
    objects,pointers,
    allocate(name) {
      if (!names.has(name) || objects.length>=12) return false;
      objects.push({id:objects.length+1,value:0});
      pointers[name]=objects.length;
      return true;
    },
    copy(to,from) {
      if (!names.has(to) || !names.has(from)) return false;
      pointers[to]=pointers[from];
      return true;
    },
    add(name) {
      if (!names.has(name) || !pointers[name]) return false;
      objects[pointers[name]-1].value++;
      return true;
    },
    value(name) { return names.has(name)&&pointers[name]?objects[pointers[name]-1].value:null; },
  };
}

