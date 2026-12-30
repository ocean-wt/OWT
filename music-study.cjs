'use strict';
const fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
const {WaveFile}=require('wavefile');
const {digest,inspect,save}=require('./music-files.cjs');
const {rate,section,encode,checkSong}=require('./music-compose.cjs');
const {stamp}=require('./sources.cjs');
const {settings:musicSettings}=require('./music-language.cjs');
function requireThat(ok,msg){if(!ok)throw Error(msg)}
function text(x,max=160){requireThat(typeof x==='string'&&x.trim()&&x.trim().length<=max,'请检查创作信息和长度');return x.trim()}
function number(n,min,max){requireThat(Number.isInteger(n)&&n>=min&&n<=max,'编曲参数超出范围');return n}
const settings={vocal:[0,2],space:[0,2],drums:[0,3],tune:[0,1],energy:[1,3]};
const layout=[['intro','前奏',0,0,1],['verse','主歌',0,3,1],['pre','预副歌',3,1,2],['hook','副歌',4,4,3],['bridge','间奏桥段',2,0,2],['outro','尾奏',6,0,1]];
function structure(bpm,plan){
 let bar=0;
 const frame=n=>Math.round(n*240*rate/bpm);
 return layout.map(([key,name,first,count,energy])=>{
  const p=plan?.[key],bars=count?count*2:number(p?.bars??2,1,4);
  const start=frame(bar);bar+=bars;
  const part={key,name,first,count,bars,start,frames:frame(bar)-start,energy,vocal:1,space:1,tune:0,drums:energy===1?0:energy};
  for(const [k,range] of Object.entries(settings))if(p?.[k]!=null)part[k]=number(p[k],...range);
  return part;
 });
}
function brief(o){
 const refs=o.refs??[];
 requireThat(Array.isArray(refs)&&refs.length<=3,'最多三条参考笔记');
 return {idea:text(o.idea,300),audience:text(o.audience,80),goal:text(o.goal),refs:refs.map(r=>({
  source:text(r.source),bpm:r.bpm==null?null:number(r.bpm,30,300),genre:text(r.genre,80),voice:text(r.voice,80),form:text(r.form,80),arrangement:text(r.arrangement,80),mood:text(r.mood,80)
 }))};
}
function lyrics(song){return ['[Verse]',...song.lines.slice(0,3),'[Pre-Chorus]',song.lines[3],'[Chorus]',...song.lines.slice(4)].join('\n')}
function find(db,id){const s=db.studies?.find(x=>x.id===id);requireThat(s,'未找到制作稿');return s}
function current(s){return s.takes[s.current]}
function file(dir,t){return path.join(dir,'studies',t.fileHash+'.wav')}
function read(dir,t){
 const b=fs.readFileSync(file(dir,t));requireThat(digest(b)===t.fileHash,'样歌文件发生变化');return b;
}
function pcm(dir,t){const raw=new WaveFile(read(dir,t)).data.samples;return new Int16Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))}
function region(buf,part,full){const start=full?part.start*2:0;return buf.subarray(start,start+part.frames*2)}
function measure(buf){
 let sum=0;for(const n of buf)sum+=n*n;
 return {hash:digest(buf),rms:Math.sqrt(sum/buf.length)/32768};
}
function start(db,o){
 const song={...musicSettings(o),title:text(o.title,40),style:text(o.style),bpm:o.bpm,lines:o.lines};checkSong(song,true);
 const order=o.orderId&&db.orders?.find(x=>x.id===o.orderId);
 requireThat(!o.orderId||order&&!order.work,'订单不存在或已关联作品');
 requireThat(!order||!db.studies.some(s=>s.orderId===order.id&&!s.trackId),'订单已有制作中的样歌');
 const source=o.sourceId&&find(db,o.sourceId);
 requireThat(!source||source.asset,'该配方尚未保存');
 requireThat(!db.tracks.some(t=>t.title===song.title)&&!db.studies.some(s=>s.title===song.title&&!s.trackId),'已有同名作品，请修改歌名');
 const s={id:randomUUID(),title:song.title,orderId:order?.id,sourceId:source?.id,brief:brief(o),takes:[],current:0,log:[]};
 db.studies.unshift(s);
 const plan=source?Object.fromEntries(current(source).parts.map(p=>[p.key,{...p,...o.plan?.[p.key]}])):o.plan;
 return {s,take:{song,parts:structure(song.bpm,plan),full:false}};
}
function revise(base,o){
 const take=structuredClone(base),part=take.parts.find(p=>p.key===o.key);
 requireThat(part&&(base.full||part.key==='hook'),'请选择已合成的段落');
 const key=o.change;
 const edit={key:part.key,change:key,problem:text(o.problem),preserve:text(o.preserve)};
 if(key==='line'){
  const i=number(o.index,part.first,part.first+part.count-1);
  edit.index=i;edit.before=take.song.lines[i];edit.after=take.song.lines[i]=text(o.value,100);checkSong(take.song,!take.full);
 }else{
  requireThat(Object.hasOwn(settings,key)&&(part.count||key==='energy'||key==='drums'&&part.key==='bridge'),'此段不支持该调整');
  edit.before=part[key];edit.after=part[key]=number(o.value,...settings[key]);
 }
 requireThat(edit.before!==edit.after,'新旧设置相同');
 return {song:take.song,parts:take.parts,full:take.full,edit};
}
async function render(dir,take,base){
 const {song,parts,full,edit}=take,hook=parts.find(p=>p.key==='hook');
 const samples=full?parts.at(-1).start+parts.at(-1).frames:hook.frames;
 const previous=base&&pcm(dir,base);
 const output=edit?previous.slice():new Int16Array(samples*2);
 for(const p of parts){
  if(!full&&p!==hook)continue;
  const target=region(output,p,full);
  if(edit){
   if(edit.key===p.key)target.set(await section(song,p));
  }else if(full&&p===hook)target.set(previous);
  else target.set(await section(song,p));
  const old=p.hash;
  Object.assign(p,measure(target));
  if(edit?.key===p.key)requireThat(old!==p.hash,'该参数没有改变这段声音，请换一种调整');
  else if(old)requireThat(old===p.hash,'保留段落发生了变化，已中止');
 }
 const bytes=encode(output),info=inspect(bytes);
 const issues=info.issues.filter(x=>full||!x.startsWith('时长超出'));
 requireThat(!issues.length,issues.join(' · '));
 Object.assign(take,{fileHash:digest(bytes),at:stamp(),peak:info.peak,seconds:output.length/2/rate});
 return bytes;
}
async function run(dir,db,o){
 db.studies??=[];
 if(o.step==='start'){
  const {s,take}=start(db,o);const bytes=await render(dir,take);s.takes.push(take);
  return {s,take,bytes};
 }
 const s=find(db,o.id),base=current(s);
 requireThat(!s.trackId,'已入库，请从曲库打开');
 requireThat(o.base===s.current,'当前版本已变化');
 if(o.step==='vote'||o.step==='choose'){
  const candidate=s.takes[s.pending];requireThat(candidate&&s.pending===o.pending,'没有这组对照');
  const note=text(o.note),choice=o.choice;
  requireThat([s.current,s.pending,null].includes(choice),'请选择对照版本');
  if(o.step==='vote'){
   const who=text(o.who,50);candidate.votes??=[];
   requireThat(!candidate.votes.some(v=>v.who===who),'此听众已登记');
   candidate.votes.push({who,note,choice,at:stamp()});
  }else{
   requireThat(choice!==null,'请选择保留版本');
   s.log.push({at:stamp(),from:s.current,against:s.pending,to:choice,note});s.current=choice;delete s.pending;
  }
  return {s};
 }
 requireThat(s.pending==null,'请先完成版本对照');
 if(o.step==='restore'){
  const index=number(o.index,0,s.takes.length-1);
  requireThat(index!==s.current&&s.takes[index].full===base.full,'只能切换同一阶段的版本');
  read(dir,s.takes[index]);s.log.push({at:stamp(),from:s.current,to:index,note:'恢复历史版本'});s.current=index;
  return {s};
 }
 if(o.step==='finish'){
  requireThat(base.full,'请先完成整曲');
  const note=text(o.note);const bytes=read(dir,base);
  s.log.push({at:stamp(),to:s.current,note});
  if(o.reuse===true)s.asset={note,pattern:text(o.pattern),at:stamp()};
  return {s,finished:base,bytes};
 }
 requireThat(s.takes.length<24||(s.takes.length===24&&!base.full&&o.step==='extend'),'本稿已达到试制上限');
 let take;
 if(o.step==='extend'){
  requireThat(!base.full,'已完成扩写');
  take={song:structuredClone(base.song),parts:structuredClone(base.parts),full:true};
  if(o.verse!=null){
   requireThat(Array.isArray(o.verse)&&o.verse.length===4,'请补齐主歌和预副歌共四行');
   take.song.lines=[...o.verse,...base.song.lines.slice(4)];
  }
  checkSong(take.song);
  s.log.push({at:stamp(),from:s.current,to:s.takes.length,note:text(o.note)});
 }else{
  requireThat(o.step==='edit','未知的制作操作');take=revise(base,o);
 }
 take.parent=s.current;
 const bytes=await render(dir,take,base);
 if(take.edit)s.pending=s.takes.length;else s.current=s.takes.length;
 s.takes.push(take);return {s,take,bytes};
}
function store(dir,{take,bytes}){if(take)save(file(dir,take),bytes)}
module.exports={run,store,file,find,lyrics,structure};
