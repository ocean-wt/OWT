
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {save,cover,digest,plainLyrics,previewOnly,publishable}=require('./music-files.cjs');

function recommend(t){
 const eligible=t.versions.filter(v=>!v.issues.length&&!previewOnly(v));
 // Compare technical defects only. A peak or bit depth cannot measure artistic quality.
 return eligible.sort((a,b)=>(a.fullScaleRatio??0)-(b.fullScaleRatio??0)||
  (a.longestSilence??0)-(b.longestSilence??0)||
  Math.abs((a.peak??-1)+1)-Math.abs((b.peak??-1)+1))[0];
}
function materials(dir,t,render=cover){
 const dest=path.join(dir,'materials',t.id);
 const write=(name,value)=>{
  const file=path.join(dest,name);
  if(!fs.existsSync(file)||fs.readFileSync(file,'utf8')!==value)save(file,value);
 };
 const sleeve=path.join(dest,'cover.png');
 if(!fs.existsSync(sleeve))save(sleeve,render(t,3000));
 write('lyrics.txt',plainLyrics(t));
 const selected=t.versions.find(v=>v.hash===t.master);
 if(t.approval&&selected){
  publishable(t);
  const audio=path.join(dest,'master.wav');
  if(!fs.existsSync(audio)){
   const original=fs.readFileSync(path.join(dir,'audio',selected.hash+'.wav'));
   if(digest(original)!==selected.fileHash)throw Error('母带校验失败');
   save(audio,original);
  }
 }
 const info={title:t.title,aiGenerated:true,artist:t.approval?.artist||null,
  credits:t.approval?.credits||null,channels:t.approval?.channels||[],
  status:t.external?'汽水外部登记 · '+t.releases['汽水音乐'].status:t.approval?'母带已确认':recommend(t)?'待试听确认':t.versions.some(previewOnly)?'仅供试听':'待录音',
  masterSha256:selected?.fileHash||null};
 write('metadata.json',JSON.stringify(info,null,2));
}

// A dedicated drop directory. Never scan personal downloads or infer from a partial title.
function receiver(dir,accept){
 const folder=path.join(dir,'wav');
 fs.mkdirSync(folder,{recursive:true});
 const seen=new Map();
 return function scan(tracks){
  const notices=[];
  const names=fs.readdirSync(folder).filter(n=>/\.wav$/i.test(n));
  for(const key of seen.keys())if(!names.includes(key))seen.delete(key);
  for(const name of names){
   const f=path.join(folder,name);
   try{
    const stat=fs.lstatSync(f);
    if(!stat.isFile()||stat.size>128*1024*1024)throw Error('只接收 128 MB 以内的文件');
    const stem=name.slice(0,-4).normalize('NFC');
    const matches=tracks.filter(t=>[stem,stem.replace(/ \(\d+\)$/,'')].includes(t.title.normalize('NFC'))||t.id===stem);
    if(matches.length!==1)throw Error('请用唯一作品名或作品 ID 命名');
    const t=matches[0];
    if(t.approval||t.archived||t.external)throw Error('作品已锁定或归档');
    if(t.editedAt&&stat.mtimeMs<t.editedAt)throw Error('文件早于最新改稿，请核对后手动导入');
    const key=[stat.size,stat.mtimeMs,t.id,t.editedAt].join('/');
    if(seen.get(name)!==key){seen.set(name,key);continue}
    const bytes=fs.readFileSync(f),after=fs.lstatSync(f);
    if(after.size!==stat.size||after.mtimeMs!==stat.mtimeMs||!after.isFile())continue;
    const hash=digest(bytes);
    if(!t.versions.some(v=>v.fileHash===hash))accept(t.id,bytes);
    const archive=path.join(folder,'received');
    fs.mkdirSync(archive,{recursive:true});
    fs.renameSync(f,path.join(archive,hash+'.wav'));
    seen.delete(name);
   }catch(e){notices.push(name+' · '+(e.code?'文件暂时无法读取':e.message))}
  }
  return notices;
 };
}
module.exports={recommend,materials,receiver};
