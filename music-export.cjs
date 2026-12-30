
'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const {execFile}=require('node:child_process'),{promisify}=require('node:util');
const {cover,save}=require('./music-files.cjs');
const exec=promisify(execFile);
const limit=512*1024*1024;
const mime={mp4:'video/mp4',wav:'audio/wav',mp3:'audio/mpeg',m4a:'audio/mp4'};
const allowed=['mp4','mov','m4v','wav','mp3','m4a','aac'];
const sourceOpts=['-protocol_whitelist','file','-format_whitelist','mov,mp3,wav,aac'];
async function run(tool,args,cwd){
 const exe=process.platform==='win32'?path.join(__dirname,'node_modules','@'+tool+'-installer','win32-x64',tool+'.exe'):tool;
 try{return (await exec(exe,['-v','error',...args],{cwd,windowsHide:true,timeout:600000,maxBuffer:1024*1024})).stdout}
 catch(e){
  if(e.code==='ENOENT')throw Error('缺少 '+tool+'，请检查 OWT 安装依赖');
  if(e.killed)throw Error('文件处理超时');
  throw Error(tool==='ffprobe'?'无法读取媒体文件，请检查文件是否完整':'无法完整解码或导出音轨，请检查源文件和磁盘空间');
 }
}
async function probe(file){
 const json=await run('ffprobe',[...sourceOpts,'-show_entries','stream=codec_type,codec_name,duration,channels,sample_rate:stream_disposition=attached_pic:format=duration,format_name','-of','json',file]);
 const {streams=[],format={}}=JSON.parse(json);
 const tracks=streams.filter(s=>s.codec_type==='audio'),a=tracks[0];
 if(!a)throw Error('文件没有音轨');
 const seconds=Number(a.duration||format.duration);
 if(!Number.isFinite(seconds)||seconds<=0)throw Error('无法确认音轨时长');
 return {seconds,codec:a.codec_name,rate:Number(a.sample_rate),channels:a.channels,tracks:tracks.length,
  video:streams.some(s=>s.codec_type==='video'&&!s.disposition?.attached_pic),container:format.format_name};
}
async function convert(input,stage,ext,track,key){
 const src=await probe(input);
 if(src.seconds>3600)throw Error('单条音轨最长 60 分钟');
 if(src.tracks>1)throw Error('检测到多条音轨，请选择只有一条音轨的文件');
 if(src.channels>2)throw Error('仅支持单声道或双声道，避免丢失其他声道');
 const dst=f=>path.join(stage,'track.'+f);
 const args=['-nostdin','-xerror','-n',...sourceOpts,'-i',input];
 const out=(f,codec)=>args.push('-map','0:a:0','-vn','-map_metadata','-1','-c:a',...codec,dst(f));
 const aac=src.codec==='aac'?['copy']:['aac','-b:a','256k'];
 const useCover=!src.video;
 if(useCover){
  const png=path.join(stage,'cover.png');
  fs.writeFileSync(png,cover(track||{id:key,style:0},720));
  args.push('-loop','1','-framerate','1','-i',png);
 }
 if(ext==='mp4'&&src.video&&src.container.includes('mp4'))fs.copyFileSync(input,dst('mp4'));
 else{
  args.push('-map',useCover?'1:v:0':'0:v:0','-map','0:a:0','-map_metadata','-1',
   '-c:v','libx264','-threads','2','-pix_fmt','yuv420p','-preset','veryfast','-c:a',...aac);
  // The looping cover has no natural end. Bound it by the audio clock, not a whole video frame.
 if(useCover)args.push('-t',String(src.seconds));
  args.push(dst('mp4'));
 }
 if(src.codec==='mp3'&&src.container==='mp3')fs.copyFileSync(input,dst('mp3'));
 else out('mp3',['libmp3lame','-b:a','256k']);
 if(src.container==='wav'&&['pcm_s16le','pcm_s24le'].includes(src.codec))fs.copyFileSync(input,dst('wav'));
 else out('wav',['pcm_s16le']);
 out('m4a',aac);
 await run('ffmpeg',args);
 if(useCover)fs.unlinkSync(path.join(stage,'cover.png'));
 const files=[];
 for(const format of Object.keys(mime)){
  const info=await probe(dst(format));
  if(format==='mp4'&&!info.video)throw Error('导出视频缺少画面');
  if(Math.abs(info.seconds-src.seconds)>.25)throw Error(format.toUpperCase()+' 音轨时长与来源不符，已停止交付');
  files.push({format,size:fs.statSync(dst(format)).size,seconds:info.seconds});
 }
 return {files,...src};
}
function create(dir){
 const base=path.join(dir,'exports');fs.mkdirSync(base,{recursive:true});
 const groups=new Map();
 const folder=key=>path.join(base,key);
 const complete=row=>row.files?.length===4&&Object.keys(mime).every(f=>{
  const file=path.join(folder(row.key),'track.'+f);
  return fs.existsSync(file)&&fs.statSync(file).size===row.files.find(x=>x.format===f)?.size;
 });
 for(const key of fs.readdirSync(base).filter(k=>/^[a-f\d]{64}$/.test(k))){
  try{
   const row=JSON.parse(fs.readFileSync(path.join(folder(key),'export.json'),'utf8'));
   if(row.key===key&&complete(row))groups.set(key,row);
  }catch{}
 }
 const list=()=>[...groups.values()].sort((a,b)=>b.created-a.created);
 let running=false;
 async function processFile(stream,name,track,attach){
  if(running)throw Error('正在处理另一个文件，请稍后再试');
  const ext=path.extname(name).slice(1).toLowerCase();
  if(!allowed.includes(ext))throw Error('请导入 MP4、MOV、M4V、WAV、MP3、M4A 或 AAC');
  const stage=fs.mkdtempSync(path.join(base,'.tmp-')),input=path.join(stage,'source.'+ext);
  running=true;
  try{
   const sha=createHash('sha256');let bytes=0;
   const fd=await fs.promises.open(input,'wx');
   try{
    for await(const block of stream){
     bytes+=block.length;if(bytes>limit)throw Error('文件超过 512 MiB');
     sha.update(block);await fd.writeFile(block);
    }
   }finally{await fd.close()}
   if(!bytes)throw Error('文件为空');
   const source=sha.digest('hex'),key=createHash('sha256').update(source+'|'+(track?.id||'')).digest('hex');
   if(groups.has(key)&&complete(groups.get(key)))return {...groups.get(key),duplicate:true};
   const result=await convert(input,stage,ext,track,key);
   fs.unlinkSync(input);
   const title=path.basename(name,path.extname(name)).replace(/[\x00-\x1f<>:"/\\|?*]/g,'_').slice(0,90)||'音轨';
   const row={key,title,created:Date.now(),trackId:track?.id||'',source,ext,...result};
   if(track)row.note=attach(path.join(stage,'track.wav'),row);
   if(row.previewOnly){
    row.previewSources=[];
    for(const item of row.files){
     const hash=createHash('sha256');
     for await(const block of fs.createReadStream(path.join(stage,'track.'+item.format)))hash.update(block);
     row.previewSources.push(hash.digest('hex'));
    }
   }
   save(path.join(stage,'export.json'),JSON.stringify(row,null,2));
   // Repair incomplete output from a previous run without discarding a user's saved files.
   if(fs.existsSync(folder(key))){
    for(const name of fs.readdirSync(stage))fs.renameSync(path.join(stage,name),path.join(folder(key),name));
   }else fs.renameSync(stage,folder(key));
   groups.set(key,row);
   return row;
  }finally{
   running=false;
   if(fs.existsSync(stage))fs.rmSync(stage,{recursive:true,force:true});
  }
 }
 function download(url,req,res,send){
  const row=groups.get(url.searchParams.get('key')),f=url.searchParams.get('format');
  if(!row||!Object.hasOwn(mime,f))return send(404,{error:'导出文件不存在'});
  const file=path.join(folder(row.key),'track.'+f);
  if(!fs.existsSync(file))return send(404,{error:'文件已被移走'});
  const size=fs.statSync(file).size;
  const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
  const start=range?Number(range[1]):0,end=range&&range[2]?Math.min(size-1,Number(range[2])):size-1;
  if(start>end)return send(416,{});
  if(range){res.statusCode=206;res.setHeader('Content-Range',`bytes ${start}-${end}/${size}`)}
  res.setHeader('Content-Type',mime[f]);res.setHeader('Content-Length',end-start+1);res.setHeader('Accept-Ranges','bytes');
  if(!url.searchParams.has('preview'))res.setHeader('Content-Disposition',"attachment; filename=\"OWT."+f+"\"; filename*=UTF-8''"+encodeURIComponent(row.title+'.'+f).replace(/'/g,'%27'));
  return fs.createReadStream(file,{start,end}).on('error',()=>res.destroy()).pipe(res);
 }
 return {list,processFile,download};
}
module.exports={create,probe,limit,run};
