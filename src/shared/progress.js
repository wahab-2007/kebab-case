import { ioop2, af2 } from './lesson-index.js';
import { today } from '../af2/state.js';

const lessons = {ioop2,af2};
export const courseLabels = {ioop2:'IOOP2',af2:'AF2'};
export const courseNames = {ioop2:'Introduction to Object-Oriented Programming 2',af2:'Algorithmic Foundations 2'};
export const lessonRoute = (course,id)=>course==='ioop2'?`ioop2/lesson/${id}`:`af2/learn/${id.replace('-','/')}`;

export function courseProgress(data, course) {
  const catalog=lessons[course];
  const records=data[course].lessons;
  const route=data.activity.courses[course];
  const id=course==='ioop2'?route.split('/').at(-1):data.af2.current;
  const next=catalog.find(([key])=>key===id && !records[key]) ??
    catalog.find(([key])=>!records[key]) ?? catalog.at(-1);
  const done=catalog.filter(([key])=>records[key]).length;
  const strong=catalog.filter(([key])=>course==='ioop2'?records[key]?.mastered:records[key]?.score===3).length;
  return {done,strong,total:catalog.length,title:next[1],route:lessonRoute(course,next[0])};
}

export function studyStreak(data) {
  const dates=new Set([...data.activity.days,...data.af2.days]);
  const day=new Date();
  if (!dates.has(today(day))) day.setDate(day.getDate()-1);
  let total=0;
  while (dates.has(today(day))) { total++; day.setDate(day.getDate()-1); }
  return total;
}

export function dueCounts(data, now=Date.now()) {
  return {
    ioop2:Object.values(data.ioop2.review).filter(item=>item.due<=now).length,
    af2:Object.values(data.af2.marks).filter(item=>item.tries>0 && item.due<=now).length,
  };
}

export function studyTime(data) {
  const minute=Math.floor((data.activity.studyMs+(data.ioop2.stats.studyMs ?? 0))/60_000);
  return minute>=60?`${Math.floor(minute/60)} h ${minute%60} min`:`${minute} min`;
}

export function nextLevel(xp) {
  return 1+Math.floor(xp/125);
}
