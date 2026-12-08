import { graph } from '../math/discrete.js';
import { button } from '../ui.js';
import { board, prompt } from './board.js';

export function mount(root,ctx,id) {
  board(root,ctx,id,(area,round)=>{
    const mode=(round.number-1)%5;
    const n=Math.min(7,4+Math.floor(round.number/3));
    const names=Array.from({length:n},(_,i)=>String.fromCharCode(65+i));
    let vertices=names.slice(0,mode===3?n-1:n);
    let edges=mode===3 ? [[vertices[0],vertices[1]]] : [];
    let pending;
    const target=[
      'Connect every vertex using exactly n−1 edges.',
      'Build a connected cycle that visits each vertex once. Every vertex should have degree 2.',
      'Make a connected star. The first vertex has an edge to every other vertex and the others have no extra edges.',
      'Add the missing vertex, then make exactly two connected components. Each vertex must have at least one neighbour.',
      'Make a single simple path that visits every vertex. The two endpoints need degree one, and all other vertices need degree two.',
    ][mode];
    const titles=['Grow a spanning tree','Close the cycle','Make a star','Build two connected groups','Make a path'];
    area.innerHTML=prompt(titles[mode],target)+`<div class="graph-board" id="graph-scene" aria-label="Editable graph"></div>
      <p class="graph-summary" aria-live="polite"></p><div class="row">
        ${button('Add vertex','small','data-add')}${button('Remove selected vertex','small','data-remove')}${button('Check graph','primary','data-check')}</div>
      <p>Choose two vertices to add or remove their edge.</p>`;
    const scene=area.querySelector('#graph-scene');
    function draw(focus) {
      const points=Object.fromEntries(vertices.map((name,index)=>{
        const angle=index/vertices.length*Math.PI*2-Math.PI/2;
        return[name,[50+Math.cos(angle)*37,50+Math.sin(angle)*36]];
      }));
      scene.innerHTML=`<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${edges.map(([a,b])=>`<line x1="${points[a][0]}" y1="${points[a][1]}" x2="${points[b][0]}" y2="${points[b][1]}"/>`).join('')}</svg>
        ${vertices.map(name=>`<button type="button" class="button small graph-node" data-vertex="${name}" style="--x:${points[name][0]}%;--y:${points[name][1]}%" aria-pressed="${pending===name}">${name}</button>`).join('')}`;
      for(const control of scene.querySelectorAll('button'))control.onclick=()=>select(control.dataset.vertex);
      const info=graph(vertices,edges);
      area.querySelector('.graph-summary').textContent=`${vertices.length} vertices · ${edges.length} edges · ${vertices.map(name=>name+': '+info.degrees[name]).join(' · ')}`;
      area.querySelector('[data-add]').disabled=vertices.length>=names.length;
      area.querySelector('[data-remove]').disabled=!pending||vertices.length<=2;
      if(focus)scene.querySelector(`[data-vertex="${focus}"]`)?.focus();
    }

    function select(name) {
      if(pending===name)pending=null;
      else if(!pending)pending=name;
      else {
        const [a,b]=[pending,name].sort();
        const index=edges.findIndex(pair=>pair[0]===a&&pair[1]===b);
        if(index>=0)edges.splice(index,1);else edges.push([a,b]);
        pending=null;
      }
      draw(name);
    }

    area.querySelector('[data-add]').onclick=()=>{
      const value=names.find(name=>!vertices.includes(name));
      if(value)vertices=[...vertices,value].sort();
      draw(value);
    };
    area.querySelector('[data-remove]').onclick=()=>{
      if(!pending||vertices.length<=2)return;
      vertices=vertices.filter(name=>name!==pending);
      edges=edges.filter(pair=>!pair.includes(pending));
      pending=null;
      draw();
    };
    area.querySelector('[data-check]').onclick=()=>{
      const {connected,degrees,reachable}=graph(vertices,edges);
      let components=0;
      const unvisited=new Set(vertices);
      while(unvisited.size){components++;for(const name of reachable(unvisited.values().next().value))unvisited.delete(name);}
      const right=vertices.length===n&&[connected&&edges.length===n-1,connected&&vertices.every(name=>degrees[name]===2),
        connected&&degrees[names[0]]===n-1&&edges.length===n-1,components===2&&vertices.every(name=>degrees[name]>0),
        connected&&vertices.filter(name=>degrees[name]===1).length===2&&vertices.every(name=>degrees[name]<=2)][mode];
      if(round.answer(right,right?`Your graph meets the constraints: ${n} vertices, ${edges.length} edges, ${components} connected ${components===1?'component':'components'}.`:
        `Current graph: ${vertices.length} vertices, ${edges.length} edges, ${components} connected ${components===1?'component':'components'}. Check the degrees and the goal.`)){
        for(const item of area.querySelectorAll('button'))item.disabled=true;
      }
    };
    draw();
  },{label:'Graph',duration:58});
}
