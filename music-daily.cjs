'use strict';
const {createHash}=require('node:crypto');
const {languages,genres}=require('./music-language.cjs');
const {verse,scenes}=require('./music-verses.cjs');
const {proposals}=require('./music-research.cjs');
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const lines=s=>new Set(s.split(/\r?\n/).filter(x=>!x.startsWith('[')).map(norm).filter(Boolean));
const opening=s=>norm(s.match(/^\[Chorus\]\s*([^\n]+)/im)?.[1]||'');

function feedback(tracks){
 const rows=Object.keys(genres).map(genre=>{
  let n=0,plays=0,saves=0,net=0,completed=0,known=0;
  for(const t of tracks){
   if(t.genre!==genre)continue;
   const reports=Object.values(t.reports||{});
   if(!reports.length)continue;
   n++;net-=t.cost||0;
   for(const r of reports){
    plays+=r.plays;saves+=r.saves;net+=r.cents;
    if(r.completed!=null){completed+=r.completed;known+=r.plays}
   }
  }
  return {genre,n,plays,saves,net,completion:known?completed/known:null};
 });
 const eligible=rows.filter(r=>r.n>=2&&r.plays>=100);
 // Only compare completion when every candidate has observations.
 const comparable=eligible.every(x=>x.completion!=null);
 eligible.sort((a,b)=>b.net/b.n-a.net/a.n||b.saves/b.plays-a.saves/a.plays||(comparable?b.completion-a.completion:0));
 return {rows,leader:eligible.length>=2?eligible[0].genre:null};
}

// Compare the interval sequence, so changing the key alone cannot pass.
function melody(seed,history){
 for(let i=0;;i++){
  const bytes=createHash('sha256').update(seed+'|'+i).digest();
  const scale=[55,57,59,60,62,64,65,67,69];
  let pos=3;
  const tune=Array.from(bytes.subarray(0,16),b=>{
   pos+=b%5-2;if(pos<0)pos=-pos;if(pos>8)pos=16-pos;
   return scale[pos];
  });
  const close=other=>other&&tune.slice(1).filter((v,j)=>v-tune[j]===other[j+1]-other[j]).length>=12;
  if(!history.some(t=>close(t.daily?.tune)))return tune;
 }
}
function plan(db,day){
 const history=db.tracks.filter(t=>t.daily),turn=history.length;
 const language=['zh','en','ko'][turn%3],previous=history[0]?.genre;
 const recent=new Set(history.slice(0,3).map(t=>t.subject));
 const {leader}=feedback(db.tracks);
 const explore=turn%4===3;
 const prefer=!explore&&leader!==previous?leader:null;
 const pool=Object.keys(genres).filter(k=>k!==previous&&(!explore||k!==leader));
 const genre=prefer||pool.sort((a,b)=>history.filter(t=>t.genre===a).length-history.filter(t=>t.genre===b).length)[0];
 const taken=new Set(),catalog=[];
 for(const t of [...db.tracks,...(db.studies||[])]){
  taken.add(norm(t.title||''));taken.add(norm(t.pitch?.title||''));
  const set=lines(t.lyrics||'');catalog.push(set);
  for(const line of set)taken.add(line);
 }
 for(const chart of Object.values(db.market))if(Array.isArray(chart?.rows))for(const r of chart.rows)taken.add(norm(r.title));
 function acceptable(t){
  if(recent.has(t.subject)||taken.has(norm(t.title))||taken.has(opening(t.lyrics)))return false;
  const set=lines(t.lyrics);
  return !catalog.some(other=>{
   if(!other.size)return false;
   let same=0;for(const line of set)if(other.has(line))same++;
   return 2*same/(set.size+other.size)>=.72;
  });
 }
 let draft;
 if(language==='zh'){
  draft=[...proposals(db),...proposals(db,true)].find(t=>t.genre!==previous&&(!prefer||t.genre===prefer)&&(!explore||t.genre!==leader)&&acceptable(t));
 }
 if(!draft){
  const themes=(db.market.themes||[]).filter(x=>x.supported).map(x=>x.name);
  const offset=Math.floor(turn/3);
  const order=scenes.map((_,i)=>(turn+i)%8).sort((a,b)=>Number(themes.includes(scenes[b][0]))-Number(themes.includes(scenes[a][0])));
  // Walk every combination before exhausting this phrase library.
  outer:for(let j=0;j<64;j++){
   const n=(offset*13+turn%3+j)%64;
   for(const s of order)for(let i=0;i<8;i++){
    const object=(turn*3+Math.floor(offset/8)+i)%8;
    const v=verse(language,s,object,n);
    if(!acceptable(v))continue;
    const {label,bpm}=genres[genre];
    draft={...v,language,genre,bpm,style:3,full:true,brief:{idea:v.idea,audience:'城市生活短片'},
     prompt:languages[language].label+'演唱，'+label+'，'+bpm+' BPM。围绕「'+v.idea+'」，主歌近距离叙述，预副歌逐步加入和声，副歌突出第一句，桥段收回节拍，尾奏自然结束。',
     reason:(themes.includes(v.subject)?'榜单主题 · ':'自主选题 · ')+v.subject+' · '+v.idea};
    break outer;
   }
  }
 }
 if(!draft)throw Error('当前素材组合与曲库过于相似，请补充创作素材');
 const reason=prefer?'按月报优先':explore?'保留探索':'轮换测试';
 return {...draft,studio:'miaoxiang',reason:draft.reason+' · '+reason+' · '+genres[draft.genre].label,
  daily:{day,tune:melody(day+draft.title,history),reason}};
}
module.exports={plan,feedback};
