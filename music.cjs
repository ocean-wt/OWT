'use strict';
const fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
const {date,stamp}=require('./sources.cjs');
const {market,strategy,concept,styles,library,totals}=require('./music-strategy.cjs');
const {save,channels,inspect,cover,bundle,digest,previewOnly,publishable}=require('./music-files.cjs');
const {materials,recommend,receiver}=require('./music-delivery.cjs');
const media=require('./music-export.cjs');
const composer=require('./music-compose.cjs');
const {settings,languages,genres}=require('./music-language.cjs');
function localCredits(song){
 const {language,genre}=settings(song);
 const name=languages[language].label+' · '+genres[genre].label;
 const provider=language==='zh'?composer.voice:'eSpeak NG '+language;
 const prompt=[name,song.style===genres[genre].label?'':song.style,song.bpm+' BPM'].filter(Boolean).join(' · ');
 return {info:{language,genre,subject:name,prompt},provider};
}
const {prepare,writingZip,lineIndex}=require('./music-production.cjs');
const {plan,feedback}=require('./music-daily.cjs');
const {proposals,expand}=require('./music-research.cjs');
const chartData=require('./music-charts.cjs');
const study=require('./music-study.cjs');
const {clip}=require('./music-clip.cjs');
const destinations=Object.keys(channels),limit=128*1024*1024;
function check(condition,message){if(!condition)throw Error(message)}
function field(s,n=160){check(typeof s==='string'&&s.trim().length&&s.trim().length<=n,'请检查必填项和长度');return s.trim()}
function integer(v,max=1e9){check(Number.isSafeInteger(v)&&v>=0&&v<=max,'数字超出范围');return v}
const json=data=>JSON.stringify(data,null,2);
function create(root,options={}){
 const dir=path.join(root,'music'),file=path.join(dir,'catalog.json');
 fs.mkdirSync(path.join(dir,'inbox'),{recursive:true});
 let db=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{rev:0,tracks:[],market:{},enabled:true,planned:''};
 const exportsDesk=media.create(dir),runs=options.runs;
 let producing=false,busy=false,error='',refreshing=false,incoming=[];
 const commit=next=>{next.rev=db.rev+1;save(file,json(next));db=next};
 const get=(d,id)=>{const t=d.tracks.find(x=>x.id===id);check(t,'找不到作品');return t};
 const events=(t,text)=>t.events.unshift({at:stamp(),text});
 function add(d,c){
  check(!d.tracks.some(t=>t.title===c.title||t.lyrics===c.lyrics&&c.style!==1&&!(c.genre&&t.genre&&c.genre!==t.genre)),'已有相同标题或歌词，请修改');
  const t={...c,id:randomUUID(),created:stamp(),cost:0,versions:[],master:'',releases:{},reports:{},events:[]};
  events(t,'建立创作稿');d.tracks.unshift(t);return t;
 }
 // Recompute the comparisons once per catalog revision, including after edits to other songs.
 let checks=new Map(),checkedRev=-1;
 function view(){
  if(db.rev!==checkedRev){
   const index=lineIndex(db.tracks);
   checks=new Map(db.tracks.filter(t=>t.full).map(t=>[t.id,prepare(t,db.tracks,index)]));checkedRev=db.rev;
  }
  return {autoPreview:options.autoPreview??true,feedback:feedback(db.tracks),orders:[],studies:[],languages,genres,canSaveMiaoxiang:true,...db,market:chartData.summary(db.market),tracks:db.tracks.map(t=>({...t,production:checks.get(t.id),versions:t.versions.map(v=>({...v,previewOnly:previewOnly(v)})),recommended:recommend(t)?.hash,totals:totals(t)})),strategy:strategy(db),styles,library,channels,error,refreshing,incoming,wavDir:path.join(dir,'wav'),materialsDir:path.join(dir,'materials'),exports:exportsDesk.list()};
 }
 function audio(d,t,bytes,externalId='',provider=''){
  check(!t.approval&&!t.external&&!t.archived,'已登记、定稿或归档');
  check(bytes.length<=limit&&t.versions.length<8,'每版限 128 MB，每首限 8 版');
  const result=(options.inspect||inspect)(bytes);
  check(!d.tracks.some(x=>x.versions.some(v=>v.hash===result.hash)),'该录音已经导入');
  result.fileHash=digest(bytes);
  if(exportsDesk.list().some(r=>r.previewOnly&&r.source===result.fileHash))result.previewOnly=true;
  result.at=stamp();result.provider=provider||null;result.source=externalId?(provider||'本地')+' · '+externalId:'手动导入';
  save(path.join(dir,'audio',result.hash+'.wav'),bytes);
  t.versions.push(result);events(t,result.issues.length?'技术筛查未通过':'录音待试听');
 }
 function receipt(t,o,origin){
  const channel=o.channel;
  check(t.approval?.channels.includes(channel),'未授权此渠道');
  const old=t.releases[channel];
  const status=o.status,ref=field(o.ref,360);
  if(old?.status===status&&old.ref===ref)return;
  check(({'待提交':['审核中','已上线','退回'],'审核中':['已上线','退回'],'退回':['审核中','已上线'],'已上线':['下架'],'下架':['审核中','已上线']})[old?.status||'待提交']?.includes(status),'无效的发行状态变更');
  t.releases[channel]={status,ref,at:stamp(),origin};events(t,channel+' · '+status+' · '+origin+' · '+ref);
 }
 function report(t,o){
  check(['已上线','下架'].includes(t.releases[o.channel]?.status),'请先登记该平台上架回执');
  check(/^20\d\d-(0[1-9]|1[0-2])$/.test(o.period)&&o.period<=date().slice(0,7),'结算月份不正确');
  const plays=integer(o.plays,1e12),saves=integer(o.saves,1e12),cents=integer(o.cents,1e11);
  const key=o.channel+':'+o.period;
  const completed=o.completed==null?null:integer(o.completed,plays);
  t.reports[key]={channel:o.channel,period:o.period,plays,saves,cents,...(completed==null?{}:{completed})};
  events(t,o.channel+' · '+o.period+' 对账');
 }
 function apply(o,bytes){
  check(o.rev===db.rev,'资料已更新，请关闭后刷新再试');
  const d=structuredClone(db);
  if(o.type==='plan')add(d,concept(d,o.style==null?undefined:integer(o.style,styles.length-1)));
  else if(o.type==='fullDraft'){
   const title=field(o.title,80),lyrics=field(o.lyrics,5000),prompt=field(o.prompt,900);
   const {genre}=settings({language:'zh',genre:o.genre});
   const idea=field(o.idea,300),audience=field(o.audience,80);
   check(/\[Chorus\]/i.test(lyrics),'请标记 [Chorus] 副歌');
   add(d,{title,lyrics,prompt,genre,full:true,language:'zh',subject:'原创 · '+genres[genre].label,style:3,
    brief:{idea,audience},question:field(o.question,160),reason:idea+' · '+audience});
  }
  else if(o.type==='miaoxiang'){
   const {language,genre}=settings(o);
   const subject='妙响 · '+languages[language].label+' · '+genres[genre].label;
   add(d,{title:field(o.title,80),prompt:field(o.prompt,900),lyrics:field(o.lyrics,5000),
    language,genre,subject,style:3,studio:'miaoxiang',reason:'妙响创作稿 · 录音来源及发行授权待核实'});
  }
  else if(o.type==='pitch'){
   const draft=proposals({...d,market:chartData.current(d.market)}).find(t=>t.title===o.title);
   check(draft,'该选题已使用或数据已变更，请刷新后再选');
   add(d,draft);
  }
  else if(o.type==='chartImport'){
   check(!refreshing,'榜单正在更新，请稍后重试');
   chartData.importList(d.market,o.key,o.rows);
  }
  else if(o.type==='schedule'){check(typeof o.enabled==='boolean','开关状态不正确');d.enabled=o.enabled}
  else if(o.type==='autoPreview'){
   check(typeof o.enabled==='boolean','请设置是否制作样歌');d.autoPreview=o.enabled;
  }
  else if(o.type==='order'){
   d.orders??=[];
   const old=o.id?d.orders.find(x=>x.id===o.id):null;
   check(!o.id||old,'找不到订单');
   const source=o.source||'',work=o.work||'';
   if(source)check(get(d,source).versions.some(v=>v.clip),'来源作品没有短视频');
   if(work)get(d,work);
   check(['咨询','已报价','制作中','已交付','已取消'].includes(o.status),'订单状态不正确');
   const quote=integer(o.quote),paid=integer(o.paid);
   check(paid<=quote,'累计实收不能超过报价');
   const order={id:old?.id||randomUUID(),client:field(o.client,60),brief:field(o.brief,300),channel:field(o.channel,40),status:o.status,quote,paid,source,work,at:stamp()};
   if(old)Object.assign(old,order);else d.orders.unshift(order);
  }
  else if(o.type==='reports'){
   check(Array.isArray(o.rows)&&o.rows.length>0&&o.rows.length<=1000,'请一次导入 1–1000 条');
   const unique=new Set();
   for(const r of o.rows){
    const k=[r.id,r.channel,r.period].join(':');check(!unique.has(k),'同一作品、平台和月份不能重复');unique.add(k);
    report(get(d,r.id),r);
   }
  }else{
   const t=get(d,o.id);
   switch(o.type){
    case 'sample':
     check(t.daily&&!t.approval&&!t.archived&&!t.external&&t.sample?.state!=='queued','当前无法制作样歌');
     t.sample={state:'queued',job:randomUUID()};break;
    case 'sodaReceipt':{
     check(!t.approval&&!t.archived&&o.confirmed===true,'请确认汽水音乐实际发布状态');
     const ref=field(o.ref,360),status=o.status;
     check(['已上线','下架'].includes(status)&&(t.external||status==='已上线'),'无效的汽水音乐状态');
     check(!d.tracks.some(x=>x!==t&&x.releases['汽水音乐']?.ref===ref),'该回执已关联其他作品');
     t.external=true;
     if(t.sample?.state==='queued')delete t.sample;
     t.releases['汽水音乐']={ref,status,at:stamp(),origin:'汽水外部登记'};
     events(t,'汽水外部登记 · '+status+' · '+ref);break;
    }
    case 'expand':
     check(!t.external&&expand(t),'仅可扩写尚未改动、未导入录音的选题初稿');t.full=true;events(t,'保留原稿并生成发行与获客稿');break;
    case 'edit':
     check(!t.approval&&!t.external&&!t.archived&&!t.versions.length,'已登记发布或导入录音，请另建创作稿');
     if(t.title!==o.title||t.lyrics!==o.lyrics||t.prompt!==o.prompt)delete t.sample;
     t.editedAt=Date.now();t.title=field(o.title,80);t.lyrics=field(o.lyrics,5000);t.prompt=field(o.prompt,900);
     if(t.full&&o.question!==undefined)t.question=field(o.question,160);
     if(t.full&&o.shots!==undefined){check(Array.isArray(o.shots)&&o.shots.length===3,'请填写三段分镜');t.shots=o.shots.map(x=>field(x,200))}
     check(!d.tracks.some(x=>x!==t&&x.title===t.title),'标题已存在');events(t,'更新创作稿');break;
    case 'audio':audio(d,t,bytes);break;
    case 'archive':
     check(!t.approval,'已定稿作品请按平台记录状态');t.archived=!t.archived;events(t,t.archived?'已归档':'已恢复');break;
    case 'approve':{
     const m=t.versions.find(x=>x.hash===o.master);
     check(!t.external&&!t.archived&&!t.approval&&m&&!m.issues.length,'录音未通过技术筛查或已锁定');
     check(!previewOnly(m),'此版本仅供试听，不能用于发行');
     check(o.confirmed===true&&Array.isArray(o.channels)&&o.channels.length&&o.channels.every(k=>destinations.includes(k)),'请选择有权发行的渠道并确认试听');
     t.approval={artist:field(o.artist),rights:field(o.rights,500),credits:field(o.credits,500),channels:[...new Set(o.channels)],at:stamp()};
     t.master=m.hash;events(t,'确认母带与发行范围');break;
    }
    case 'receipt':receipt(t,o,'手动登记');break;
    case 'report':report(t,o);break;
    case 'cost':t.cost=integer(o.cents,1e10);events(t,'更新累计成本');break;
    default:throw Error('操作不支持');
   }
  }
  commit(d);return view();
 }
 function exchange(){
  const base=path.join(dir,'outbox');
  fs.mkdirSync(base,{recursive:true});
  const wanted=new Set();
  for(const t of db.tracks){
   if(t.archived)continue;
   materials(dir,t,options.renderCover);
   if(!t.external&&!recommend(t)){
    const key=t.id+'.creation.json',f=path.join(base,key);
    const spec=json({id:t.id,format:'WAV',title:t.title,style:t.prompt,lyrics:t.lyrics,revision:digest(json([t.title,t.prompt,t.lyrics]))});
    wanted.add(key);if(!fs.existsSync(f)||fs.readFileSync(f,'utf8')!==spec)save(f,spec);
   }
   if(!t.approval)continue;
   publishable(t);
   const pending=t.approval.channels.filter(ch=>!t.releases[ch]);
   const key=t.id+'.zip',dest=path.join(base,key);
   wanted.add(key);if(!fs.existsSync(dest))save(dest,bundle(dir,t));
   if(pending.length){
    for(const ch of pending){
     const name=t.id+'.'+destinations.indexOf(ch)+'.release.json',f=path.join(base,name);
     wanted.add(name);if(!fs.existsSync(f))save(f,json({channel:ch,id:t.id,idempotencyKey:t.id+':'+ch,package:key,master:t.master}));
    }
   }
  }
  for(const key of fs.readdirSync(base))if(/^[\da-f-]{36}\.(suno\.json|creation\.json|zip|[012]\.release\.json)$/.test(key)&&!wanted.has(key))fs.unlinkSync(path.join(base,key));
 }

 function ingest(){
  const folder=path.join(dir,'inbox');
  for(const name of fs.readdirSync(folder).filter(n=>/^[a-zA-Z0-9_-]+\.json$/.test(n)).slice(0,20)){
   const f=path.join(folder,name),archiveName=randomUUID()+'-'+name;let target='processed';
   try{
    check(fs.lstatSync(f).isFile()&&fs.statSync(f).size<=1024*1024,'无效回执');
    const o=JSON.parse(fs.readFileSync(f,'utf8')),d=structuredClone(db),t=get(d,o.id);
    if(o.type==='wav'){
     check(o.revision===digest(json([t.title,t.prompt,t.lyrics])),'创作版本不一致');
     check(/^[a-zA-Z0-9_-]+\.wav$/.test(o.file),'只接收同目录 WAV 文件');
     const wav=path.join(folder,o.file);
     check(fs.lstatSync(wav).isFile()&&fs.statSync(wav).size<=limit,'音频文件无效');
     audio(d,t,fs.readFileSync(wav),field(o.ref),o.provider?field(o.provider):'');
    }else if(o.type==='receipt'){
     check(t.master&&o.master===t.master,'母带不一致');receipt(t,o,'外部回执');
    }else if(o.type==='report')report(t,o);
    else throw Error('回执类型不正确');
    commit(d);
   }catch(e){target='rejected';save(path.join(dir,target,archiveName+'.txt'),String(e.message))}
   fs.mkdirSync(path.join(dir,target),{recursive:true});
   fs.renameSync(f,path.join(dir,target,archiveName));
  }
 }
 const scan=receiver(dir,(id,bytes)=>{
  const d=structuredClone(db);
  audio(d,get(d,id),bytes,'自动接收 WAV');commit(d);
 });
 function receive(){
  const before=db.rev;
  incoming=scan(db.tracks);
  if(before!==db.rev)exchange();
 }
 let rendering=false;
 async function renderNext(){
  if(rendering||producing)return;
  const t=db.tracks.find(x=>x.sample?.state==='queued'&&!x.archived&&!x.approval&&!x.external);
  if(!t)return;
  const current=()=>db.tracks.find(x=>x.id===t.id&&x.sample?.job===t.sample.job&&!x.archived&&!x.approval&&!x.external);
  rendering=true;
  const finish=runs?.start('sample');
  try{
   let sample;
   try{
    const bytes=await (options.renderDaily||require('./music-preview.cjs'))(t);
    if(!current())return;
    const row=await exportsDesk.processFile(require('node:stream').Readable.from([bytes]),t.title+'-本地样歌.wav',t,
     (file,row)=>{row.previewOnly=true;return '本地电子样歌 · 仅供试听'});
    sample={state:'ready',key:row.key};
   }catch(e){sample={state:'failed',message:e.code?'制作失败，请检查本地依赖和磁盘空间':e.message}}
   if(!current())return;
   const next=structuredClone(db);
   get(next,t.id).sample={...sample,at:stamp()};commit(next);
   finish?.(t.title,sample.state==='ready'?'done':'error',sample.message);
  }finally{
   if(runs?.active.has('sample'))finish?.('词稿已变更或样歌未保存','error');
   rendering=false;
  }
 }
 function makeDraft(){
  const day=date();
  if(!db.enabled||db.planned===day||db.tracks.some(t=>t.daily?.day===day))return;
  const finish=runs?.start('lyrics');
  try{
   const d=structuredClone(db);
   const draft=plan({...d,market:chartData.current(d.market)},day);
   const t=add(d,draft);d.planned=day;
   if(d.autoPreview??options.autoPreview??true)t.sample={state:'queued',job:randomUUID()};
   commit(d);finish?.(t.title);
  }catch(e){finish?.('建稿失败','error',e.code?'检查音乐目录':e.message);throw e}
  try{exchange()}catch{error='收件或队列写入失败，将自动重试'}
 }
 async function tick(force=false,chartsOnly=false){
  if(busy)return;busy=true;
  try{
   error='';
   try{ingest();receive();exchange()}catch{error='收件或队列写入失败，将自动重试'}
   const morning=stamp().slice(-5)>='09:00';
   try{
    const due=morning&&(!db.market.day||db.market.day<date()||db.market.attempt?.slice(-5)<'09:00');
    const retry=chartData.pending(db.market,options.env);
    if(force||!runs?.paused('charts')&&(due||morning&&retry.length)){
     const finish=runs?.start('charts');
     try{
     refreshing=true;const result=await market(db.market,options.request,options.env,force||due?undefined:retry);
     commit({...db,market:result});
     if(finish){
      const sources=chartData.summary(result).charts.filter(c=>!c.blocked);
      const bad=sources.filter(c=>c.failed);
      finish((sources.length-bad.length)+' / '+sources.length+' 个榜单',bad.length===sources.length?'error':bad.length?'partial':'done',bad.map(c=>c.name+' · '+c.reason).join('，'));
     }
     }catch(e){finish?.('榜单更新失败','error');throw e}
    }
   }catch{error='榜单更新失败，继续自主选题'}finally{refreshing=false}
   if(!chartsOnly&&stamp().slice(-5)>='09:00')makeDraft();
  }catch(e){error=e.message.startsWith('当前素材')?e.message:'后台处理失败，请检查音乐目录';console.error('Music:',e.message)}
  finally{busy=false;refreshing=false}
  void renderNext().catch(()=>{error='保存试听信息失败，将自动重试'});
 }
 async function handle(req,res,send){
  function streamWav(filename){
   const size=fs.statSync(filename).size;
   const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/),start=range?Number(range[1]):0,end=range&&range[2]?Math.min(size-1,Number(range[2])):size-1;
   if(start>end)return send(416,{});
   res.setHeader('Accept-Ranges','bytes');res.setHeader('Content-Type','audio/wav');res.setHeader('Content-Length',end-start+1);
   if(range){res.statusCode=206;res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)}
   return fs.createReadStream(filename,{start,end}).on('error',()=>res.destroy()).pipe(res);
  }
  const url=new URL(req.url,'http://localhost'),u=url.pathname;
  try{
   if(req.method==='GET'){
    if(u==='/api/music')return send(200,view());
    if(u==='/api/music/chart')return send(200,{rev:db.rev,rows:chartData.list(db.market,url.searchParams.get('key'))});
    if(u==='/api/music/export/file')return exportsDesk.download(url,req,res,send);
    if(u==='/api/music/study'){
     const s=study.find(db,url.searchParams.get('id')),take=s.takes.find(v=>v.fileHash===url.searchParams.get('hash'));
     check(take,'未找到样歌');return streamWav(study.file(dir,take));
    }
    const t=get(db,url.searchParams.get('id'));
    if(u==='/api/music/writing'){
     check(t.full,'没有双版创作稿');
     const bytes=writingZip(t,db.tracks);
     res.writeHead(200,{'Content-Type':'application/zip','Content-Length':bytes.length,'Content-Disposition':'attachment; filename="OWT-writing-'+t.id+'.zip"'});
     return res.end(bytes);
    }
    if(u==='/api/music/clip'){
     const v=t.versions.find(x=>x.hash===url.searchParams.get('hash'));
     check(v?.clip,'未找到短视频');
     const filename=path.join(dir,'clips',v.clip.filename);
     check(fs.existsSync(filename),'请重新生成短视频');
     res.setHeader('Content-Type','video/mp4');
     res.setHeader('Content-Length',fs.statSync(filename).size);
     if(url.searchParams.has('download'))res.setHeader('Content-Disposition','attachment; filename="OWT-'+(v.clip.duration||15)+'s.mp4"');
     return fs.createReadStream(filename).on('error',()=>res.destroy()).pipe(res);
    }
    if(u==='/api/music/cover'){res.setHeader('Content-Type','image/png');return res.end(cover(t,240))}
    if(u==='/api/music/material'){
     const master=publishable(t);
     const name=url.searchParams.get('name');
     const types={'master.wav':'audio/wav','cover.png':'image/png','lyrics.txt':'text/plain; charset=utf-8','metadata.json':'application/json'};
     check(Object.hasOwn(types,name),'没有这份投稿资料');
     const file=path.join(dir,'materials',t.id,name);
     check(fs.existsSync(file),'资料尚未就绪，请稍后刷新');
     const content=fs.readFileSync(file);
     if(name==='master.wav')check(digest(content)===master.fileHash,'母带文件已变化，请重新核对');
     res.setHeader('Content-Type',types[name]);
     res.setHeader('Content-Disposition','attachment; filename="'+name+'"');
     return res.end(content);
    }
    if(u==='/api/music/package'){
     publishable(t);
     const filename=path.join(dir,'outbox',t.id+'.zip');
     if(!fs.existsSync(filename))save(filename,bundle(dir,t));
     res.setHeader('Content-Type','application/zip');res.setHeader('Content-Disposition','attachment; filename="OWT-'+t.id+'.zip"');
     res.setHeader('Content-Length',fs.statSync(filename).size);
     return fs.createReadStream(filename).on('error',()=>res.destroy()).pipe(res);
    }
    if(u==='/api/music/audio'){
     const v=t.versions.find(x=>x.hash===url.searchParams.get('hash'));check(v,'未找到录音');
     const filename=path.join(dir,'audio',v.hash+'.wav');
     return streamWav(filename);
    }
    return send(404,{});
   }
   if(req.method!=='POST'||req.headers.origin!=='http://'+req.headers.host)return send(403,{});
   if(u==='/api/music/export'){
    const id=url.searchParams.get('id'),t=id?get(db,id):null;
    const hash=url.searchParams.get('hash'),name=url.searchParams.get('name')||'';
    if(Number(req.headers['content-length'])>media.limit)return send(413,{error:'文件超过 512 MiB'});
    let input=req,filename=name;
    if(hash){
     const index=t?.versions.findIndex(v=>v.hash===hash)??-1;
     check(index>=0,'录音不存在');
     filename=t.title+'-版本'+(index+1)+'.wav';
     input=fs.createReadStream(path.join(dir,'audio',hash+'.wav'));
    }
    const exported=await exportsDesk.processFile(input,filename,t,(file,row)=>{
     const d=structuredClone(db),current=get(d,t.id);
     if(exportsDesk.list().some(x=>x.previewSources?.includes(row.source))){row.previewOnly=true;return '本地样歌 · 仅供试听'}
     if(hash||current.archived||current.approval||current.external)return '仅导出文件';
     if(t.title!==current.title||t.lyrics!==current.lyrics||t.prompt!==current.prompt)return '创作稿已变更，未入库';
     if(fs.statSync(file).size>limit)return 'WAV 超过曲库大小限制，已单独导出';
     try{audio(d,current,fs.readFileSync(file),row.title+' · '+row.ext.toUpperCase()+' 导出','本地')}
     catch(e){return e.code?'曲库写入失败，已保留导出文件':e.message}
     commit(d);exchange();return '已导入曲库';
    });
    return send(200,{...view(),exported});
   }
   const isAudio=u==='/api/music/audio';
   check(req.headers['content-type']===(isAudio?'audio/wav':'application/json'),'请求格式不正确');
   const chunks=[];let size=0;
   for await(const chunk of req){size+=chunk.length;check(size<=(isAudio?limit:1024*1024),'文件过大');chunks.push(chunk)}
   const bytes=Buffer.concat(chunks);
   const o=isAudio?{type:'audio',id:url.searchParams.get('id'),rev:Number(url.searchParams.get('rev'))}:JSON.parse(bytes.toString('utf8'));
   if(o.type==='refresh'){await tick(true);return send(200,view())}
   if(o.rev!==db.rev)return send(409,{error:'资料已更新，请刷新后重试'});
   if(['write','compose','clip','study'].includes(o.type)&&!isAudio){
    check(!producing,'另一项制作正在进行，请稍后再试');producing=true;
    try{
     if(o.type==='write')return send(200,await composer.write({idea:field(o.idea,600),...settings(o),full:o.full===true}));
     if(o.type==='study'){
      const d=structuredClone(db),result=await study.run(dir,d,o);
      if(db.rev!==o.rev)return send(409,{error:'制作期间资料已变化，请刷新后重新试听'});
      const {s,finished}=result;
      if(finished){
       const {song,parts}=finished;
       const {info,provider}=localCredits(song);
       const t=add(d,{title:song.title,style:3,...info,bpm:song.bpm,lyrics:study.lyrics(song),reason:'合成语音商用权未核实，仅供试听',studyId:s.id});
       audio(d,t,result.bytes,provider+' · 电子唱腔','OWT');
       Object.assign(t.versions[0],{previewOnly:true,chorus:parts.find(p=>p.key==='hook').start/composer.rate,hookLines:song.lines.slice(4)});
       if(s.orderId){
        const order=d.orders?.find(x=>x.id===s.orderId);check(order&&!order.work,'订单已关联其他作品');order.work=t.id;order.at=stamp();
       }
       s.trackId=t.id;events(t,'采纳制作稿 V'+(s.current+1)+' · '+s.log.at(-1).note);
      }
      study.store(dir,result);commit(d);
      if(finished)try{exchange()}catch{error='队列写入失败，将自动重试'}
      return send(200,{...view(),studyId:s.id});
     }
     if(o.type==='clip'){
      const t=get(db,o.id),v=t.versions.find(x=>x.hash===o.hash);
      check(!t.archived&&v&&!v.issues.length,'录音未通过检查或已归档');
      const cut=await clip(dir,t,v,o.publicUse===true,{start:o.start,duration:o.duration});
      check(db.rev===o.rev,'制作时曲库已更新，请重新确认片段');
      const d=structuredClone(db),current=get(d,t.id);
      current.versions.find(x=>x.hash===v.hash).clip=cut;
      events(current,cut.privateCut?'生成 '+cut.duration+' 秒试听样片':'已确认短视频推广权并生成 '+cut.duration+' 秒视频');
      commit(d);return send(200,view());
     }
     const title=field(o.title,40),style=field(o.style,160),bpm=o.bpm;
     if(o.orderId)check(db.orders?.some(x=>x.id===o.orderId),'订单不存在');
     const song={title,style,bpm,lines:o.lines,...settings(o)};
     const made=await composer.compose(song),{info,provider}=localCredits(song);
     const d=structuredClone(db);
     const t=add(d,{title,style:3,...info,bpm,lyrics:made.lyrics,reason:'合成语音商用权未核实，仅供试听'});
     audio(d,t,made.bytes,provider+' · 电子唱腔','OWT');
     const v=t.versions[0];v.previewOnly=true;v.chorus=made.chorus;
     if(o.orderId){
      const order=d.orders.find(x=>x.id===o.orderId);
      check(db.rev===o.rev,'订单或曲库有变动，请刷新后再试');
      order.work=t.id;order.at=stamp();
     }
     commit(d);exchange();return send(200,{...view(),generatedId:t.id});
    }finally{producing=false}
   }
   apply(o,bytes);if(o.type==='sample')void renderNext().catch(()=>{error='保存试听信息失败，将自动重试'});
   try{exchange()}catch(e){error='队列写入失败，将自动重试'}
   return send(200,view());
  }catch(e){return send(400,{error:e.code?'文件读写失败':e.message})}
 }
 function operation(key,action){
  if(action!=='run'){
   apply({type:key==='lyrics'?'schedule':'autoPreview',enabled:action==='resume',rev:db.rev});
   return;
  }
  if(key==='charts'){
   if(busy)throw Error('音乐任务正在执行');
   return tick(true,true);
  }
  if(key==='lyrics')makeDraft();
  else{
   const t=db.tracks.find(t=>t.daily?.day===date());
   if(!t||rendering||producing)throw Error('暂无可制作的今日词稿或正在制作');
   apply({type:'sample',id:t.id,rev:db.rev});
  }
  return renderNext();
 }
 function summary(){
  const market=chartData.summary(db.market);
  const retry=market.charts.filter(c=>c.failed&&db.market[c.key]?.attempt)
   .map(c=>stamp(Date.parse(db.market[c.key].attempt.replace(' ','T')+':00+08:00')+3600000)).sort()[0];
  return {enabled:db.enabled,autoPreview:db.autoPreview??options.autoPreview??true,planned:db.planned,tracks:db.tracks,market,retry,error,refreshing,exports:new Set(exportsDesk.list().map(r=>r.key))};
 }
 return {handle,tick,renderNext,apply,view,summary,operation,exchange,receive,business:()=>({rev:db.rev,tracks:db.tracks,orders:db.orders})};
}
module.exports={create};
