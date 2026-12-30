'use strict';
const {pinyin}=require('pinyin-pro');
const {zipSync,strToU8}=require('fflate');
const {arcs}=require('./music-stories.cjs');
const {plainLyrics}=require('./music-files.cjs');
const normalized=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
const linesOf=s=>s.split(/\r?\n/).map(x=>x.trim()).filter(x=>x&&!x.startsWith('['));
const families=['a ia ua','o e uo','ie üe ve','ai uai','ei ui uei','ao iao','ou iu iou','an ian uan üan van','en in un ün uen vn','ang iang uang','eng ing ong iong ueng','i ü v','u'];
function rhyme(line){
 const han=line.replace(/[^\p{Script=Han}]/gu,'');
 if(!han)return '';
 const f=pinyin(han,{type:'array',toneType:'none',pattern:'final'}).at(-1);
 return families.find(x=>x.split(' ').includes(f))?.split(' ')[0]||f;
}
function lineIndex(tracks){
 const index=new Map();
 for(const t of tracks)for(const line of linesOf(t.lyrics)){
  const key=normalized(line);
  if(!index.has(key))index.set(key,new Map());
  index.get(key).set(t.id,t.title);
 }
 return index;
}
function checkText(t,tracks,index){
 const lyrics=plainLyrics(t),lines=linesOf(lyrics);
 const lang=t.language||'zh',unit=lang==='en'?'词':lang==='ko'?'音节':'字';
 const length=l=>(l.match(lang==='en'?/[a-z]+(?:[’'][a-z]+)*/gi:lang==='ko'?/[가-힣]/g:/\p{Script=Han}/gu)||[]).length;
 const chars=length(lyrics),[min,max]=lang==='en'?[150,350]:lang==='ko'?[200,500]:[250,400];
 const blocks=t.lyrics.replace(/\r/g,'').split(/(?=^\[.+?\]\s*$)/m).map(x=>x.trim()).filter(Boolean);
 const hook=linesOf(blocks.find(x=>/^\[chorus\]/i.test(x))||'').slice(0,4);
 const tags=['Intro','Verse 1','Pre-Chorus','Chorus','Verse 2','Pre-Chorus','Chorus','Bridge','Final Chorus','Outro'];
 const missing=[];
 let cursor=0;
 for(const tag of tags){
  const idx=blocks.findIndex((b,i)=>i>=cursor&&b.toLowerCase().startsWith('['+tag.toLowerCase()+']')&&(tag==='Intro'||linesOf(b).length));
  if(idx<0)missing.push(tag);else cursor=idx+1;
 }
 const finals=lang==='zh'?hook.map(rhyme):[];
 const repeated=finals.some((v,i)=>v&&finals.indexOf(v)<i);
 const long=lines.filter(l=>length(l)>(lang==='en'?11:lang==='ko'?16:13));
 const known=new Map(),overlap=new Map();
 for(const key of new Set(lines.map(normalized))){
  for(const [id,title] of index.get(key)||[]){
   if(id===t.id)continue;
   known.set(key,title);overlap.set(id,(overlap.get(id)||0)+1);
  }
 }
 const matches=[...new Set(lines.filter(l=>normalized(l).length>=6&&known.has(normalized(l))))];
 const issues=[];
 const inRange=chars>=min&&chars<=max;
 if(!inRange)issues.push(({zh:'中文',ko:'韩语',en:'英语'})[lang]+'词稿目标 '+min+'–'+max+' '+unit);
 if(missing.length)issues.push('缺段或顺序异常：'+missing.join('、'));
 if(hook.length<4)issues.push('副歌需至少四句');
 if(lang==='zh'&&!repeated)issues.push('副歌前四句未发现相近韵脚，请试听核对');
 if(long.length)issues.push('检查换气：'+long[0]);
 if(matches.length)issues.push('与《'+known.get(normalized(matches[0]))+'》等库内作品重复 '+matches.length+' 句');
 if(new Set(lines.map(normalized)).size<lines.length*.55)issues.push('独立唱句偏少，请核对重复段落');
 const ratio=Math.max(0,...overlap.values())/Math.max(1,new Set(lines.map(normalized)).size);
 const lengths=hook.map(length),target=lang==='en'?5:7;
 const openingCount=lines.filter(l=>normalized(l)===normalized(hook[0]||'')).length;
 const hookScore=hook.length<4?0:
  (known.has(normalized(hook[0]))?0:5)+Math.max(0,5-Math.abs(lengths[0]-target))+
  (openingCount>=2&&openingCount<=4?5:0)+Math.max(0,5-Math.abs(Math.max(...lengths)-Math.min(...lengths)-1));
 const independent=new Set(lines.map(normalized)).size/Math.max(1,lines.length);
 const scores={'结构':Math.max(0,25-missing.length*5),'副歌':hookScore,
  '篇幅与换气':(inRange?10:0)+Math.max(0,10-long.length*2),'独立唱句':Math.round(10*independent),'库内区分度':Math.round(25*(1-ratio))};
 const score=Object.values(scores).reduce((a,b)=>a+b,0);
 return {score,scores,unit,chars,lines:lines.length,hook,finals,matches,issues,compared:tracks.length-Number(tracks.includes(t))};
}
function prepare(t,tracks,index=lineIndex(tracks)){
 const check=checkText(t,tracks,index);
 const arc=Object.hasOwn(arcs,t.pitch?.title)?arcs[t.pitch.title]:null;
 const question=t.question||arc?.[8]||'如果把你的故事写成一首歌，你会留住哪一刻？';
 const shots=t.shots||(arc?.[9]||'人物特写，抛出问题|随副歌切入故事现场|定格最后的动作，落歌名与咨询口令').split('|');
 const hook=check.hook.join('\n');
 const copy=question+'\n《'+t.title+'》 · AI 辅助创作\n私信「定制」＋你的故事和使用场景，聊聊你的专属歌。#原创音乐 #定制歌曲';
 const script=['0–3 秒  '+shots[0]+'\n开场字幕  '+question,'3–12 秒  '+shots[1]+'\n副歌参考\n'+(hook||'请在完整稿中补写 [Chorus]'),'12–15 秒  '+shots[2]+'\n收尾字幕  私信「定制」，把你的故事写成歌'].join('\n\n');
 return {check,hook,question,shots,copy,script};
}
function report(t,p){
 const a=p.check;
 return ['《'+t.title+'》',t.pitch?.idea||t.brief?.idea||t.subject,t.pitch?.audience||t.brief?.audience,t.pitch?.goal,
  '词稿评分 '+a.score+' / 100',a.chars+' '+a.unit+' · '+a.lines+' 行 · 含副歌复唱',a.finals.length?'副歌韵脚  '+a.finals.join(' / '):'',
  '本地对照 '+a.compared+' 首，重复唱句 '+a.matches.length+' 句。不能替代版权核查或实际试听。',
  ...a.issues,...a.matches,'生成前核实套餐与商用权。发行与短视频推广需分别核对录音授权。'].filter(Boolean).join('\n');
}
function writingFiles(t,tracks){
 const p=prepare(t,tracks);
 const files={'01-发行/Style.txt':t.prompt,'01-发行/Lyrics.txt':t.lyrics,'01-发行/纯歌词.txt':plainLyrics(t),
  '01-发行/创作与检查.txt':report(t,p),'02-获客/副歌.txt':p.hook,'02-获客/15秒分镜.txt':p.script,'02-获客/发布文案.txt':p.copy};
 return Object.fromEntries(Object.entries(files).map(([name,value])=>[name,strToU8(value)]));
}
function writingZip(t,tracks){return zipSync(writingFiles(t,tracks))}
module.exports={lineIndex,prepare,writingFiles,writingZip};
