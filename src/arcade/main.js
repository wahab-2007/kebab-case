import './arcade.css';
import { af2Context } from '../af2/main.js';
import { button, escape, header, icon, link } from '../shared/ui.js';
import { catalog, highScore } from './catalog.js';

const filters=[['all','All games'],['ioop2','IOOP2'],['af2','AF2'],['recent','Recently played'],['favourites','Favourites']];
const shapes={logic:'bolt',graph:'layers',number:'lab'};
const art=({art,course})=>`<span class="arcade-art" data-course="${course}" aria-hidden="true">${icon(shapes[art]??art,24)}</span>`;

function catalogView(ctx,filter) {
  const data=ctx.store.data;
  const recent=data.activity.recentGames;
  const favourite=data.activity.favourites;
  const active=catalog.find(game=>game.route===favourite[0])??catalog.find(game=>game.route===recent[0])??catalog[0];
  const visible=filter==='recent'?recent.map(route=>catalog.find(game=>game.route===route)).filter(Boolean):
    catalog.filter(game=>filter==='all'||filter===game.course||(filter==='favourites'&&favourite.includes(game.route)));
  ctx.root.innerHTML=`<div class="home-heading">${header('Arcade')}${link('Quick play: '+active.title,'arcade/'+active.route,'primary',false)}</div>
    <nav class="row arcade-tabs" aria-label="Arcade filters">${filters.map(([id,label])=>`<a class="button small" href="#arcade${id==='all'?'':'/'+id}" ${id===filter?'aria-current="page"':''}>${label}</a>`).join('')}</nav>
    ${visible.length?`<ul class="arcade-grid">${visible.map(game=>`<li class="paper arcade-card">${art(game)}
      <div class="arcade-copy"><small>${game.course.toUpperCase()} · ${escape(game.topic)} · ${escape(game.difficulty)}</small>
      <h2><a href="#arcade/${game.route}">${escape(game.title)}</a></h2><p>${escape(game.description)}</p>
      <div class="row"><small>Best <strong>${highScore(data,game)}</strong></small>${button(favourite.includes(game.route)?'Remove favourite':'Favourite','small',`data-favourite="${game.route}" aria-pressed="${favourite.includes(game.route)}"`)}</div></div></li>`).join('')}</ul>`:
      `<p class="paper">${filter==='recent'?'Games you play will appear here.':'Favourite a game to keep it here.'}</p>`}`;
  for (const control of ctx.root.querySelectorAll('[data-favourite]')) {
    control.onclick=()=>{
      const id=control.dataset.favourite;
      const index=favourite.indexOf(id);
      if (index<0) favourite.push(id);
      else favourite.splice(index,1);
      ctx.persist();
      catalogView(ctx,filter);
      ctx.root.querySelector(`[data-favourite="${id}"]`)?.focus();
    };
  }
}

export async function show(ctx) {
  const [course,id,...args]=ctx.parts;
  const game=catalog.find(game=>game.course===course && game.id===id);
  if (!game) return catalogView(ctx,filters.some(([key])=>key===course)?course:'all');
  ctx.root.innerHTML=`<a class="course-back" href="#arcade">${icon('back',15)} Arcade</a>
    ${header(game.title,game.description,`${game.course.toUpperCase()} · ${game.topic}`)}<div class="${course==='ioop2'?'java-game':''}" id="game-mount"></div>`;
  const {mount}=await game.load();
  if (!ctx.current()) return;
  const recordPlay=()=>{
    const activity=ctx.store.data.activity;
    if (activity.recentGames[0]!==game.route) activity.recentGames=[game.route,...activity.recentGames.filter(route=>route!==game.route)].slice(0,15);
    ctx.markStudy();
  };
  const play=event=>{ if (event==='start' || event==='correct') recordPlay(); ctx.play(event); };
  const child={...ctx,play, parts:[game.id,...args], recordPlay};
  const gameRoot=ctx.root.querySelector('#game-mount');
  if (course==='af2') return mount(gameRoot,af2Context(child,'arcade',child.parts),id);
  return mount(gameRoot,child,id);
}
