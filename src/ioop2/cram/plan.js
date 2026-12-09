export const modes = {
  learn:{title:'Learn through MCQs',description:'Move through weeks 1–9 in teaching order, with feedback after every answer.'},
  yield:{title:'High-Yield Cram',description:'Mix tricky examples and assessment questions from different weeks.'},
  weak:{title:'Weak Topics',description:'Practice concepts you have missed, starting with simpler examples.'},
  mock:{title:'Mock MCQ Examination',description:'Take a mixed exam and review the answers after submission.'},
};

export function shuffled(items, random=Math.random) {
  const result=[...items];
  for (let i=result.length-1;i>0;i--) {
    const index=Math.floor(random()*(i+1));
    [result[index],result[i]]=[result[i],result[index]];
  }
  return result;
}

function interleave(items,key) {
  const groups=new Map();
  for (const item of items) {
    const group=key(item);
    if (!groups.has(group)) groups.set(group,[]);
    groups.get(group).push(item);
  }
  const queue=[];
  while (groups.size) {
    for (const [group,items] of groups) {
      queue.push(items.shift());
      if (!items.length) groups.delete(group);
    }
  }
  return queue;
}

const tricky=new Set(['trace','output','multi','bug','mixed']);
const priority=question=>Number(question.assessment)*3+Number(tricky.has(question.kind))*2+
  Number(question.difficulty!=='foundation');

export function planCram(bank,{mode,week=0,count=0,lessons={},history={},random=Math.random,avoid=[],related,only}={}) {
  let pool=bank.filter(item=>(!week||item.week===week)&&(!related||item.lessonId===related)&&(!only||only.includes(item.id)));
  if (mode==='yield') {
    pool=interleave(shuffled(pool,random).sort((a,b)=>priority(b)-priority(a)),item=>item.week);
  } else if (mode==='mock') {
    pool=interleave(shuffled(pool,random),item=>item.week);
  } else if (mode==='weak') {
    const urgency=item=>{
      const record=history[item.lessonId];
      const old=lessons[item.id];
      const weight=(record?.weakness??0)+(old?.streak?0:Math.min(old?.misses??0,3));
      const foundation=item.difficulty==='foundation'||item.kind==='single'||item.kind==='truefalse';
      return weight*4+(weight>=2&&foundation?2:0)-Number(avoid.includes(item.id))*9;
    };
    pool=interleave(shuffled(pool,random).sort((a,b)=>urgency(b)-urgency(a)),item=>item.lessonId);
  }
  return count>0?pool.slice(0,count):pool;
}
