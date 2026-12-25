'use strict';
const fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
const {date,stamp}=require('./sources.cjs');
const {market,strategy,concept,styles,library,totals}=require('./music-strategy.cjs');
const {save,channels,inspect,cover,bundle,digest,previewOnly,publishable}=require('./music-files.cjs');
const {materials,recommend,receiver}=require('./music-delivery.cjs');
const media=require('./music-export.cjs');
const composer=require('./music-compose.cjs');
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
 const exportsDesk=media.create(dir);
 let producing=false,busy=false,error='',refreshing=false,incoming=[];
 const commit=next=>{next.rev=db.rev+1;save(file,json(next));db=next};
 const get=(d,id)=>{const t=d.tracks.find(x=>x.id===id);check(t,'找不到作品');return t};
 const events=(t,text)=>t.events.unshift({at:stamp(),text});
 function add(d,c){
  check(!d.tracks.some(t=>t.title===c.title||t.lyrics===c.lyrics&&c.style!==1),'已有相同标题或歌词，请修改');
  const t={...c,id:randomUUID(),created:stamp(),cost:0,versions:[],master:'',releases:{},reports:{},events:[]};
  events(t,'建立创作稿');d.tracks.unshift(t);return t;
 }
 function view(){
  const {net,cn,...summary}=db.market;
  const charts=[net,cn].filter(Boolean).map(x=>({url:x.url,at:x.at,failed:x.failed,count:x.rows?.length||0,top:x.rows?.slice(0,5)}));
  return {orders:[],...db,market:{...summary,charts},tracks:db.tracks.map(t=>({...t,versions:t.versions.map(v=>({...v,previewOnly:previewOnly(v)})),recommended:recommend(t)?.hash,totals:totals(t)})),strategy:strategy(db),styles,library,channels,error,refreshing,incoming,wavDir:path.join(dir,'wav'),materialsDir:path.join(dir,'materials'),exports:exportsDesk.list()};
 }
 function audio(d,t,bytes,externalId='',provider=''){
  check(!t.approval&&!t.archived,'已定稿或归档');
  check(bytes.length<=limit&&t.versions.length<8,'每版限 128 MB，每首限 8 版');
  const result=(options.inspect||inspect)(bytes);
  check(!d.tracks.some(x=>x.versions.some(v=>v.hash===result.hash)),'该录音已经导入');
  result.fileHash=digest(bytes);result.at=stamp();result.provider=provider||null;result.source=externalId?(provider||'本地')+' · '+externalId:'手动导入';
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
  t.reports[key]={channel:o.channel,period:o.period,plays,saves,cents};
  events(t,o.channel+' · '+o.period+' 对账');
 }
 function apply(o,bytes){
  check(o.rev===db.rev,'资料已更新，请关闭后刷新再试');
  const d=structuredClone(db);
  if(o.type==='plan')add(d,concept(d,o.style==null?undefined:integer(o.style,styles.length-1)));
  else if(o.type==='schedule'){check(typeof o.enabled==='boolean','开关状态不正确');d.enabled=o.enabled}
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
    case 'edit':
     check(!t.approval&&!t.archived&&!t.versions.length,'已导入录音，请另建创作稿');
     t.editedAt=Date.now();t.title=field(o.title,80);t.lyrics=field(o.lyrics,5000);t.prompt=field(o.prompt,900);
     check(!d.tracks.some(x=>x!==t&&x.title===t.title),'标题已存在');events(t,'更新创作稿');break;
    case 'audio':audio(d,t,bytes);break;
    case 'archive':
     check(!t.approval,'已定稿作品请按平台记录状态');t.archived=!t.archived;events(t,t.archived?'已归档':'已恢复');break;
    case 'approve':{
     const m=t.versions.find(x=>x.hash===o.master);
     check(!t.archived&&!t.approval&&m&&!m.issues.length,'录音未通过技术筛查或已锁定');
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
   if(!recommend(t)){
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
 async function tick(force=false){
  if(busy)return;busy=true;
  try{
   ingest();receive();exchange();error='';
   const morning=stamp().slice(-5)>='09:00';
   const due=morning&&(!db.market.day||db.market.day<date()||db.market.attempt?.slice(-5)<'09:00');
   const retry=db.market.sample===0&&Date.now()-Date.parse(db.market.attempt?.replace(' ','T')+':00+08:00')>3600000;
   if(force||due||retry){
    refreshing=true;const result=await market(db.market,options.request);
    commit({...db,market:result});refreshing=false;
   }
   if(db.enabled&&db.planned!==date()&&morning&&db.tracks.filter(t=>!t.archived&&!t.versions.some(v=>!v.issues.length)).length<5){
    const d=structuredClone(db),draft=concept(d);
    add(d,draft);d.planned=date();commit(d);exchange();
   }
  }catch(e){error='后台处理失败，请检查音乐目录';console.error('Music:',e.message)}
  finally{busy=false;refreshing=false}
 }
 async function handle(req,res,send){
  const url=new URL(req.url,'http://localhost'),u=url.pathname;
  try{
   if(req.method==='GET'){
    if(u==='/api/music')return send(200,view());
    if(u==='/api/music/export/file')return exportsDesk.download(url,req,res,send);
    const t=get(db,url.searchParams.get('id'));
    if(u==='/api/music/clip'){
     const v=t.versions.find(x=>x.hash===url.searchParams.get('hash'));
     check(v?.clip,'未找到短视频');
     const filename=path.join(dir,'clips',v.clip.filename);
     check(fs.existsSync(filename),'请重新生成短视频');
     res.setHeader('Content-Type','video/mp4');
     res.setHeader('Content-Length',fs.statSync(filename).size);
     if(url.searchParams.has('download'))res.setHeader('Content-Disposition','attachment; filename="OWT-15s.mp4"');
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
     const filename=path.join(dir,'audio',v.hash+'.wav'),size=fs.statSync(filename).size;
     const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/),start=range?Number(range[1]):0,end=range&&range[2]?Math.min(size-1,Number(range[2])):size-1;
     if(start>end)return send(416,{});
     res.setHeader('Accept-Ranges','bytes');res.setHeader('Content-Type','audio/wav');res.setHeader('Content-Length',end-start+1);
     if(range){res.statusCode=206;res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)}
     return fs.createReadStream(filename,{start,end}).on('error',()=>res.destroy()).pipe(res);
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
     if(hash||current.archived||current.approval)return '仅导出文件';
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
   if(['write','compose','clip'].includes(o.type)&&!isAudio){
    check(!producing,'另一项制作正在进行，请稍后再试');producing=true;
    try{
     if(o.type==='write')return send(200,await composer.write(field(o.idea,300)));
     if(o.type==='clip'){
      const t=get(db,o.id),v=t.versions.find(x=>x.hash===o.hash);
      check(!t.archived&&v&&!v.issues.length,'录音未通过检查或已归档');
      const cut=await clip(dir,t,v,o.publicUse===true);
      const d=structuredClone(db),current=get(d,t.id);
      current.versions.find(x=>x.hash===v.hash).clip=cut;
      events(current,cut.privateCut?'生成 15 秒试听样片':'已确认短视频推广权并生成 15 秒视频');
      commit(d);return send(200,view());
     }
     const title=field(o.title,40),style=field(o.style,160),bpm=o.bpm;
     if(o.orderId)check(db.orders?.some(x=>x.id===o.orderId),'订单不存在');
     const made=await composer.compose({title,style,bpm,lines:o.lines});
     const d=structuredClone(db);
     const t=add(d,{title,style:3,prompt:style+' · '+bpm+' BPM',bpm,lyrics:made.lyrics,reason:'合成语音商用权未核实，仅供试听',subject:'本机电子样歌'});
     audio(d,t,made.bytes,composer.voice+' · 电子唱腔','OWT');
     const v=t.versions[0];v.previewOnly=true;v.chorus=made.chorus;
     if(o.orderId){
      const order=d.orders.find(x=>x.id===o.orderId);
      check(db.rev===o.rev,'订单或曲库有变动，请刷新后再试');
      order.work=t.id;order.at=stamp();
     }
     commit(d);exchange();return send(200,{...view(),generatedId:t.id});
    }finally{producing=false}
   }
   apply(o,bytes);try{exchange()}catch(e){error='队列写入失败，将自动重试'}
   return send(200,view());
  }catch(e){return send(400,{error:e.code?'文件读写失败':e.message})}
 }
 return {handle,tick,apply,view,exchange,receive};
}
module.exports={create};
