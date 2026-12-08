import { evaluate, levelFor, logicGenerator } from '../math/logic.js';
import { best, touch } from '../state.js';
import { button, escape } from '../ui.js';

const clamp=(value,low,high)=>Math.min(high,Math.max(low,value));

export function mount(root,ctx) {
  let playing=false;
  let frame=0;
  let canvas;
  let context;
  let sizeObserver;
  let aim;
  let next;
  let formula;
  let time;
  let begin;
  let points;
  let fired;
  let rounds;
  let ammo;
  let readyAt;
  let yaw;
  let pitch;
  let cursor;
  let hitZones=[];
  let notice='';
  let noticeUntil=0;
  let pointer;

  function menu() {
    root.innerHTML=`<section class="paper game-stage stack"><h2>Night range</h2>
      <p>Move the mouse to aim in pointer-lock mode, or aim by clicking a target. Press <kbd>R</kbd> to reload. On touch screens, tap a target or use the accessible controls.</p>
      <p>One wrong target ends the run. A missed shot uses ammunition.</p>
      <div class="row">${button('Start Logic Rush','primary','id="rush-start"')}<small>Best ${ctx.store.data.bests.rush?.score??0}</small></div>
    </section>`;
    root.querySelector('#rush-start').onclick=start;
  }

  function start() {
    stop();
    begin=performance.now();
    next=logicGenerator();
    formula=next(1);
    points=0; fired=0; rounds=0; ammo=6; readyAt=0; yaw=0; pitch=0; cursor=null; pointer=null;
    time=begin; notice=''; noticeUntil=0; playing=true;
    root.innerHTML=`<section class="paper rush-stage stack">
      <div class="game-bar"><span>Night range</span><span>Score <b id="rush-score">0</b></span><span>Best <b>${ctx.store.data.bests.rush?.score??0}</b></span></div>
      <div class="range-space">
        <canvas id="range-canvas" tabindex="0" aria-label="First-person range with moving True and False targets"></canvas>
        <div id="rush-overlay"><div id="rush-assignment" class="math"></div><h2 id="rush-formula" class="math"></h2></div>
        <div id="rush-notice" role="status"></div>
      </div>
      <div class="row">
        ${button('Mouse aim','small','id="rush-lock"')}${button('Reload','small','id="rush-reload"')}
        ${button('True target','small true','data-shot="true" data-quiet')}${button('False target','small false','data-shot="false" data-quiet')}
        ${button('End run','small','id="rush-end"')}
      </div>
    </section>`;
    canvas=root.querySelector('canvas');
    context=canvas.getContext?.('2d');
    if (context) {
      sizeObserver=new ResizeObserver(resize);
      sizeObserver.observe(canvas);
      resize();
    } else {
      canvas.hidden=true;
      root.querySelector('#rush-lock').hidden=true;
    }
    root.querySelector('#rush-lock').onclick=()=>{
      if (!canvas.requestPointerLock) { notify('Click a moving target to aim.',1800); return; }
      try {
        const lock=canvas.requestPointerLock();
        lock?.catch(()=>notify('Pointer lock unavailable. Click a target to aim.',1800));
      } catch { notify('Click a target to aim.',1800); }
    };
    root.querySelector('#rush-reload').onclick=reload;
    root.querySelector('#rush-end').onclick=()=>finish(false);
    for (const target of root.querySelectorAll('[data-shot]')) target.onclick=()=>shoot(target.dataset.shot==='true');
    canvas.onpointerdown=event=>{ pointer={x:event.clientX,y:event.clientY,yaw,pitch,touch:event.pointerType==='touch'}; };
    canvas.onpointermove=event=>{
      const box=canvas.getBoundingClientRect();
      cursor={x:event.clientX-box.left,y:event.clientY-box.top};
      if (pointer?.touch && Math.abs(event.clientX-pointer.x)>14) {
        yaw=clamp(pointer.yaw-(event.clientX-pointer.x)*.007,-Math.PI/2,Math.PI/2);
        pitch=clamp(pointer.pitch+(event.clientY-pointer.y)*.003,-.34,.34);
      }
    };
    canvas.onpointerup=event=>{
      const box=canvas.getBoundingClientRect();
      const locked=document.pointerLockElement===canvas;
      if (pointer?.touch && Math.abs(event.clientX-pointer.x)>14) { pointer=null; return; }
      const x=locked?box.width/2:event.clientX-box.left, y=locked?box.height*.51:event.clientY-box.top;
      const hit=hitZones.find(item=>Math.hypot(item.x-x,item.y-y)<item.radius);
      shoot(hit?.answer);
      pointer=null;
    };
    canvas.onpointerleave=()=>{cursor=null;pointer=null;};
    displayFormula();
    ctx.play('start');
    frame=requestAnimationFrame(draw);
  }

  function resize() {
    if (!context || !canvas.isConnected) return;
    const box=canvas.getBoundingClientRect();
    const density=Math.min(1.7,devicePixelRatio);
    canvas.width=Math.max(1,Math.round(box.width*density)); canvas.height=Math.max(1,Math.round(box.height*density));
    context.setTransform(density,0,0,density,0,0);
    size={width:box.width,height:box.height};
  }
  let size={width:0,height:0};

  function displayFormula() {
    root.querySelector('#rush-formula').textContent=formula.expression;
    root.querySelector('#rush-assignment').textContent=Object.entries(formula.assignment).map(([name,value])=>name+' = '+(value?'T':'F')).join(' · ');
    root.querySelector('#rush-score').textContent=points;
  }

  function notify(message,ms=1100) {
    notice=message;
    noticeUntil=performance.now()+ms;
    root.querySelector('#rush-notice').textContent=notice;
  }

  function reload() {
    if (!playing || readyAt) return;
    readyAt=performance.now()+720;
    root.querySelector('#rush-reload').disabled=true;
    ctx.play('reload');
    notify('Reloading…',720);
  }

  function shoot(value) {
    if (!playing || readyAt) return;
    if (ammo<=0) { ctx.play('wrong'); notify('Reload with R.'); return; }
    ammo--;
    fired++;
    ctx.play('target');
    if (value===undefined) { notify('Miss'); return; }
    rounds++;
    ctx.store.data.stats.total++;
    if (value!==formula.answer) { finish(true); return; }
    ctx.store.data.stats.correct++;
    points+=10;
    formula=next(levelFor(points/10));
    ctx.play(points%50===0?'level':'correct');
    displayFormula();
  }

  function draw(now) {
    if (!playing) return;
    if (readyAt && now>=readyAt) {
      readyAt=0;
      ammo=6;
      root.querySelector('#rush-reload').disabled=false;
      notify('Ready',450);
    }
    if (notice && now>=noticeUntil) { notice=''; root.querySelector('#rush-notice').textContent=''; }
    if (context && size.width>0) {
      const {width:w,height:h}=size;
      const c=context, cy=h*.51, cx=w/2, lens=Math.min(w,h)*.81;
      const reduced=document.documentElement.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches;
      const turn=Math.cos(yaw), skew=Math.sin(yaw);
      const project=(x,y,z)=>{
        const dx=x*turn-z*skew, depth=z*turn+x*skew;
        if (depth<=.3) return null;
        return [cx+dx*lens/depth, cy-(y-pitch*depth)*lens/depth, lens/depth];
      };
      const bg=c.createLinearGradient(0,0,0,h);
      bg.addColorStop(0,'#131724'); bg.addColorStop(.57,'#3b3d55'); bg.addColorStop(1,'#1c2232');
      c.fillStyle=bg; c.fillRect(0,0,w,h);
      c.fillStyle='#bab4dac4';
      for(let i=0;i<40;i++){const x=(i*59.33)%w,y=(i*29.71)%(h*.52);c.fillRect(x,y,1.2,1.2);}
      const horizon=project(0,0,100);
      if(horizon){ c.fillStyle='#9d8fa46b'; c.fillRect(0,horizon[1],w,2); }
      function ring(radius,y,fill,stroke) {
        const coords=Array.from({length:64},(_,i)=>{const a=i/64*Math.PI*2;return project(Math.cos(a)*radius,y,Math.sin(a)*radius+2);}).filter(Boolean);
        if(coords.length<2)return;
        c.beginPath(); c.moveTo(...coords[0].slice(0,2));
        for(const point of coords.slice(1)) c.lineTo(...point.slice(0,2));
        c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle=stroke;c.stroke();
      }
      ring(2.75,-2.25,'#515261','#7b7a8c');
      ring(2.75,-1.74,'#727486','#bab7ca');
      const phase=(now-begin)/1000 * (1+points/200);
      hitZones=[];
      for(const [answer,x,delta] of [[true,-2.15,0],[false,2.15,2.65]]) {
        const y=.23+Math.sin(phase+delta)*(reduced?.45:1.02);
        const p=project(x,y,6.9);
        if(!p)continue;
        const [screenX,screenY,factor]=p;
        const radius=clamp(factor*.62,24,67);
        hitZones.push({x:screenX,y:screenY,radius,answer});
        c.beginPath();c.arc(screenX,screenY,radius,0,Math.PI*2);
        c.fillStyle=answer?'#c4e0bb':'#f0bacb';c.fill();c.strokeStyle='#ded9f1';c.lineWidth=2;c.stroke();
        c.fillStyle='#2d283b';c.font='bold '+Math.max(9,Math.round(radius*.36))+'px system-ui';
        c.textAlign='center';c.textBaseline='middle';c.fillText(answer?'TRUE':'FALSE',screenX,screenY);
      }
      aim=document.pointerLockElement===canvas?{x:cx,y:cy}:cursor??{x:cx,y:cy};
      c.save();c.translate(aim.x,aim.y);c.rotate(reduced?0:phase*(.43+points/300));c.strokeStyle='#fff4e5';c.lineWidth=1.5;
      for(let i=0;i<4;i++){c.beginPath();c.moveTo(0,5);c.lineTo(0,13);c.stroke();c.rotate(Math.PI/2);}
      c.restore();
    }
    time=now;
    frame=requestAnimationFrame(draw);
  }

  function save() {
    if (!rounds && !points) return false;
    touch(ctx.store.data);
    const improved=best(ctx.store.data,'rush',{score:points, combo:points/10,attempted:rounds,correct:points/10});
    ctx.save();
    return improved;
  }

  function stop() {
    playing=false;
    cancelAnimationFrame(frame);
    sizeObserver?.disconnect();
    if (document.pointerLockElement && document.pointerLockElement===canvas) document.exitPointerLock();
  }

  function finish(failed) {
    stop();
    const improved=save();
    ctx.play(improved?'best':'over');
    const trace=[];
    if(failed)evaluate(formula.ast,formula.assignment,trace);
    root.innerHTML=`<section class="range-over stack"><svg aria-hidden="true" width="130" height="110" viewBox="0 0 130 110"><path d="M19 58Q9 28 34 13Q70-1 102 21Q121 41 107 73Q84 111 46 97Q22 87 19 58Z M45 37l5 11m28-10-3 11M42 77q20-27 44-1" fill="none" stroke="#e8dfeb" stroke-width="3" stroke-linecap="round"/></svg>
      <h2>${failed?'Run complete':'Range closed'}</h2><p>Score ${points} · Best ${ctx.store.data.bests.rush?.score??0} · ${Math.floor((time-begin)/1000)} s</p>
      <p>Accuracy ${fired?Math.round(points/10/fired*100)+'%':'—'}</p>
      ${failed?`<div class="math">${escape(formula.expression)} is ${formula.answer?'true':'false'}.${trace.length?' '+escape(trace.map(step=>step.expression+' → '+(step.answer?'T':'F')).join(' · ')):''}</div>`:''}
      <div class="row">${button('Restart','primary','id="rush-restart"')}${button('Range menu','small','id="rush-menu"')}</div></section>`;
    root.querySelector('#rush-restart').onclick=()=>{ctx.play('restart');start();};
    root.querySelector('#rush-menu').onclick=menu;
    root.querySelector('#rush-restart').focus();
  }

  function move(event) {
    if (playing && document.pointerLockElement===canvas) {
      yaw=clamp(yaw+event.movementX*.004,-Math.PI/2,Math.PI/2);
      pitch=clamp(pitch-event.movementY*.0025,-.34,.34);
    }
  }
  function key(event) { if (playing && event.key.toLowerCase()==='r') reload(); }
  document.addEventListener('mousemove',move);
  document.addEventListener('keydown',key);
  ctx.cleanup(()=>{
    if (playing) save();
    stop();
    document.removeEventListener('mousemove',move);
    document.removeEventListener('keydown',key);
  });
  menu();
}
