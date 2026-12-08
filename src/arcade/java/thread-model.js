export const workers=['A','B'];
const phases=['Read shared counter','Add one locally','Write to shared counter','Finished'];

export function counterSchedule(locked) {
  const state={value:0,lock:null,workers:{A:{next:0,local:null},B:{next:0,local:null}},log:[]};
  return {
    state,
    canAdvance(id) {
      return workers.includes(id) && state.workers[id].next<3 && (!locked || state.lock===null || state.lock===id);
    },
    advance(id) {
      if (!this.canAdvance(id)) return false;
      const worker=state.workers[id];
      if (worker.next===0) {
        if (locked) state.lock=id;
        worker.local=state.value;
        state.log.push(`${id} reads ${state.value}.`);
      } else if (worker.next===1) {
        worker.local++;
        state.log.push(`${id} computes ${worker.local} locally.`);
      } else {
        state.value=worker.local;
        if (locked) state.lock=null;
        state.log.push(`${id} writes ${worker.local}.`);
      }
      worker.next++;
      return true;
    },
    finished() { return workers.every(id=>state.workers[id].next===3); },
  };
}

