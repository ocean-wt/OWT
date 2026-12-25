
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {run,probe}=require('./music-export.cjs');
const {cover,digest,previewOnly}=require('./music-files.cjs');
async function clip(dir,t,v,publicUse){
 const privateCut=previewOnly(v)||v.hash!==t.master||!t.approval||!publicUse;
 const src=path.join(dir,'audio',v.hash+'.wav');
 if(digest(fs.readFileSync(src))!==v.fileHash)throw Error('原录音已变更');
 const start=Math.max(0,Math.min(v.seconds-16,v.chorus??Math.floor(v.seconds*.4)));
 const base=path.join(dir,'clips');fs.mkdirSync(base,{recursive:true});
 const stage=fs.mkdtempSync(path.join(base,'.clip-'));
 const cut=path.join(stage,'cut.mp4');
 const filename=v.hash+(privateCut?'-private':'-promo')+'.mp4';
 try{
  fs.writeFileSync(path.join(stage,'art.png'),cover(t,564));
  let count=0;
  const font=process.platform==='win32'?'C\\:/Windows/Fonts/msyhbd.ttc':'/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc';
  function caption(text,y,size,color='white',enable=''){
   const file=(count++)+'.txt';
   fs.writeFileSync(path.join(stage,file),text);
   return `drawtext=fontfile='${font}':textfile=${file}:expansion=none:fontcolor=${color}:fontsize=${size}:x=(w-text_w)/2:y=${y}${enable}`;
  }
  const parts=[
   caption(privateCut?'OWT     /     仅供试听':'OWT     /     音乐定制',94,26,'0xc4ceef'),
   caption(t.title.slice(0,12),790,Math.min(62,Math.floor(620/Math.min(12,t.title.length)))),
   caption(privateCut?'本地样片   ·   请勿发布':'想把你的故事写成歌？私信「定制」',1144,29,'0xf7d5b4')
  ];
  if(v.chorus!=null&&t.bpm){
   const span=480/t.bpm;
   t.lyrics.split('[Chorus]\n')[1].split('\n').forEach((line,i)=>parts.push(caption(line,905,38,'0xffe6cf',`:enable='between(t,${span*i},${span*(i+1)-.001})'`)));
  }
  const graph=`[0:a]afade=t=in:d=0.15,afade=t=out:st=14.2:d=0.8,asplit=2[a][viz];[viz]showwaves=s=564x72:mode=cline:colors=0x99c9f9:r=25,format=rgba[w];[1:v]pad=720:1280:78:170:color=0x11182c,${parts.join(',')}[art];[art][w]overlay=78:1005,format=yuv420p[v]`;
  await run('ffmpeg',['-nostdin','-ss',String(start),'-t','15','-i',src,'-loop','1','-i','art.png','-filter_complex',graph,'-map','[v]','-map','[a]','-t','15','-c:v','libx264','-preset','veryfast','-threads','2','-c:a','aac','-b:a','192k','-movflags','+faststart',cut],stage);
  const info=await probe(cut);
  if(!info.video||Math.abs(info.seconds-15)>.2)throw Error('短视频时长异常');
  fs.renameSync(cut,path.join(base,filename));
  return {filename,privateCut,start,copy:privateCut?'仅供本机试听':`如果把你的故事写成歌，你会选哪一刻？《${t.title}》｜私信「定制」聊聊你的想法。 #定制音乐 #AI音乐`};
 }finally{fs.rmSync(stage,{recursive:true,force:true})}
}
module.exports={clip};
