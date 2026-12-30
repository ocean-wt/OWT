
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {run,probe}=require('./music-export.cjs');
const {cover,digest,previewOnly}=require('./music-files.cjs');
const {prepare}=require('./music-production.cjs');
async function clip(dir,t,v,publicUse,options={}){
 const privateCut=previewOnly(v)||v.hash!==t.master||!t.approval||!publicUse;
 const src=path.join(dir,'audio',v.hash+'.wav');
 if(digest(fs.readFileSync(src))!==v.fileHash)throw Error('原录音已变更');
 const duration=options.duration??15,seconds=v.duration??v.seconds;
 if(![15,20,30].includes(duration))throw Error('请选择 15、20 或 30 秒');
 const start=options.start??Math.max(0,Math.min(seconds-duration,v.chorus??Math.floor(seconds*.4)));
 if(!Number.isFinite(start)||start<0||start+duration>seconds)throw Error('片段超出音频范围');
 const promotion=t.full?prepare(t,[]):null;
 const base=path.join(dir,'clips');fs.mkdirSync(base,{recursive:true});
 const stage=fs.mkdtempSync(path.join(base,'.clip-'));
 const cut=path.join(stage,'cut.mp4');
 const filename=v.hash+(privateCut?'-private':'-promo')+'-'+duration+'-'+start+'.mp4';
 try{
  fs.writeFileSync(path.join(stage,'art.png'),cover(t,564));
  let count=0;
  const defaultFont=process.platform==='win32'?'C\\:/Windows/Fonts/msyhbd.ttc':'/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc';
  function caption(text,y,size,color='white',enable=''){
   const font=process.platform==='win32'&&/[가-힣]/.test(text)?'C\\:/Windows/Fonts/malgunbd.ttf':defaultFont;
   const file=(count++)+'.txt';
   fs.writeFileSync(path.join(stage,file),text);
   return `drawtext=fontfile='${font}':textfile=${file}:expansion=none:fontcolor=${color}:fontsize=${size}:x=(w-text_w)/2:y=${y}${enable}`;
  }
  const parts=[
   caption(privateCut?'OWT     /     仅供试听':'OWT     /     音乐定制',94,26,'0xc4ceef'),
   caption(t.title.slice(0,12),790,Math.min(62,Math.floor(620/Math.min(12,t.title.length)))),
   caption(privateCut?'本地样片   ·   请勿发布':'想把你的故事写成歌？私信「定制」',1144,29,'0xf7d5b4')
  ];
  if(promotion?.check.hook.length){
   // Imported tracks have no lyric timings. Use a static hook card, not simulated karaoke.
   const lines=promotion.check.hook.slice(0,2);
   lines.forEach((line,i)=>parts.push(caption(line,875+i*50,Math.min(38,Math.floor(620/Math.max(1,line.length))),'0xffe6cf')));
  }else if(v.chorus!=null&&t.bpm&&start===v.chorus){
   const span=480/t.bpm;
   const lines=v.hookLines??t.lyrics.split('[Chorus]\n')[1].split('\n').slice(0,4);
   lines.forEach((line,i)=>{
    const words=line.split(' '),rows=[line];
    if(t.language==='en'&&line.length>28){
     const split=words.slice(1).map((_,j)=>j+1).sort((a,b)=>Math.abs(words.slice(0,a).join(' ').length-line.length/2)-Math.abs(words.slice(0,b).join(' ').length-line.length/2))[0];
     if(split)rows.splice(0,1,words.slice(0,split).join(' '),words.slice(split).join(' '));
    }
    const size=Math.min(38,Math.floor((t.language==='en'?770:600)/Math.max(1,...rows.map(x=>x.length))));
    rows.forEach((row,j)=>parts.push(caption(row,rows.length===1?905:878+j*46,size,'0xffe6cf',`:enable='between(t,${span*i},${span*(i+1)-.001})'`)));
   });
  }
  const graph=`[0:a]afade=t=in:d=0.15,afade=t=out:st=${duration-.8}:d=0.8,asplit=2[a][viz];[viz]showwaves=s=564x72:mode=cline:colors=0x99c9f9:r=25,format=rgba[w];[1:v]pad=720:1280:78:170:color=0x11182c,${parts.join(',')}[art];[art][w]overlay=78:1005,format=yuv420p[v]`;
  await run('ffmpeg',['-nostdin','-ss',String(start),'-t',String(duration),'-i',src,'-loop','1','-i','art.png','-filter_complex',graph,'-map','[v]','-map','[a]','-t',String(duration),'-c:v','libx264','-preset','veryfast','-threads','2','-c:a','aac','-b:a','192k','-movflags','+faststart',cut],stage);
  const info=await probe(cut);
  if(!info.video||Math.abs(info.seconds-duration)>.2)throw Error('短视频时长异常');
  fs.renameSync(cut,path.join(base,filename));
  return {filename,privateCut,start,duration,copy:privateCut?'仅供本机试听':promotion?.copy||`如果把你的故事写成歌，你会选哪一刻？《${t.title}》｜私信「定制」聊聊你的想法。 #定制音乐 #AI音乐`};
 }finally{fs.rmSync(stage,{recursive:true,force:true})}
}
module.exports={clip};
