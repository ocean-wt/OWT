
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {unzipSync}=require('fflate');
const {create}=require('./music.cjs');
const {digest,inspect,bundle}=require('./music-files.cjs');
const {strategy,styles,concept}=require('./music-strategy.cjs');
const {date}=require('./sources.cjs');
const request=async url=>{
 const rows=Array.from({length:12},(_,i)=>({id:String(i+1),name:'夜路'+i,genres:[{name:'R&B'}]}));
 return new Response(url.includes('apple.com')?JSON.stringify({feed:{results:rows}}):rows.map(r=>`<a href="/song?id=${r.id}">${r.name}</a>`).join(''));
};
function setup(t,options={}){
 const temp=process.platform==='win32'&&fs.existsSync('F:/codex')?'F:/codex':os.tmpdir();
 const root=fs.mkdtempSync(path.join(temp,'owt-music-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const dir=path.join(root,'music');
 const music=create(root,{request,renderCover:()=>Buffer.from('test sleeve'),...options});
 const apply=(o,bytes)=>music.apply({rev:music.view().rev,...o},bytes);
 return {root,dir,music,apply};
}
test('上海时间每日建稿、重启去重、积压上限、暂停与恢复',async t=>{
 let now=Date.parse('2026-01-01T08:59:00+08:00');
 t.mock.method(Date,'now',()=>now);
 const {music,root,dir,apply}=setup(t);
 await music.tick();assert.equal(music.view().tracks.length,0);
 now+=60000;await Promise.all([music.tick(),music.tick()]);
 const {tracks,market}=music.view();
 assert.equal(market.sample,24);assert.equal(tracks.length,1);
 assert.equal(tracks[0].subject,'夜路');assert.equal(tracks[0].style,3);
 const f=path.join(dir,'outbox',tracks[0].id+'.creation.json');
 assert.equal(JSON.parse(fs.readFileSync(f)).style,tracks[0].prompt);
 await create(root,{request}).tick();assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'catalog.json'))).rev,music.view().rev);
 for(let i=0;i<6;i++){now+=86400000;await music.tick()}
 assert.equal(music.view().tracks.length,5);
 apply({type:'schedule',enabled:false});apply({type:'archive',id:tracks[0].id});await music.tick();
 assert.equal(fs.existsSync(f),false);assert.equal(music.view().tracks.length,5);
 apply({type:'schedule',enabled:true});await music.tick();assert.equal(music.view().tracks.length,6);
});
test('榜单失效时标记缓存、停止使用过期信号',async t=>{
 let offline=false;
 const {music}=setup(t,{request:url=>offline?Promise.reject(Error('offline')):request(url)});
 await music.tick(true);offline=true;await music.tick(true);
 const x=music.view();assert.equal(x.market.sample,0);assert.equal(x.strategy.theme,'');
 assert.ok(x.market.charts.every(c=>c.failed&&c.count===12));
});
test('旧版本冲突、草稿修订、错误回传归档、无效文件拒收',async t=>{
 const {dir,apply,music}=setup(t);
 const [draft]=apply({type:'plan',style:0}).tracks;
 const {id}=draft;
 assert.throws(()=>apply({type:'plan',rev:0}),/更新/);
 music.exchange();
 const spec=()=>JSON.parse(fs.readFileSync(path.join(dir,'outbox',id+'.creation.json')));
 const old=spec();
 apply({type:'edit',id,title:'更名',prompt:draft.prompt,lyrics:draft.lyrics});music.exchange();
 assert.notEqual(old.revision,spec().revision);
 assert.throws(()=>apply({type:'audio',id},Buffer.from('invalid')),/WAV/);
 assert.throws(()=>inspect(Buffer.alloc(50)),/WAV/);
 fs.writeFileSync(path.join(dir,'inbox','return.json'),JSON.stringify({...old,type:'wav'}));
 await music.tick();
 assert.ok(fs.readdirSync(path.join(dir,'rejected')).some(k=>k.endsWith('.json.txt')));
 assert.equal(music.view().tracks.find(x=>x.id===id).versions.length,0);
});
test('模拟质检结果验证发行授权、ZIP 字节保真、渠道回执、月报事务和成本',async t=>{
 // No audio fixture. These opaque text bytes exercise storage and packing only.
 const {dir,apply,music}=setup(t,{inspect:b=>({hash:digest(b),issues:b.equals(Buffer.from('bad'))?['不合格']:[]})});
 const one=apply({type:'plan',style:0}).tracks[0],id=one.id;
 const bad=Buffer.from('bad'),payload=Buffer.from('opaque test data only');
 const approval={type:'approve',id,artist:'署名',credits:'分工',rights:'本地凭证',confirmed:true,channels:['QQ音乐','汽水音乐'],master:digest(payload)};
 assert.throws(()=>bundle(dir,one),/试听/);
 apply({type:'audio',id},bad);music.exchange();
 assert.throws(()=>apply({...approval,master:digest(bad)}),/筛查/);
 const spec=JSON.parse(fs.readFileSync(path.join(dir,'outbox',id+'.creation.json')));
 const inbox=(name,o)=>fs.writeFileSync(path.join(dir,'inbox',name+'.json'),JSON.stringify(o));
 fs.writeFileSync(path.join(dir,'inbox','dummy.wav'),payload);
 inbox('take',{type:'wav',provider:'测试来源',id,revision:spec.revision,file:'dummy.wav',ref:'ref'});
 await music.tick();
 assert.throws(()=>apply({type:'audio',id},payload),/已经导入/);
 assert.throws(()=>apply({...approval,confirmed:false}),/确认/);
 const approved=apply(approval).tracks.find(x=>x.id===id);
 music.exchange();
 const outbox=path.join(dir,'outbox');
 const zip=unzipSync(fs.readFileSync(path.join(outbox,id+'.zip')));
 assert.deepEqual(Buffer.from(zip['master.wav']),payload);
 assert.equal(Buffer.from(zip['cover.png']).readUInt32BE(16),3000);
 const info=JSON.parse(Buffer.from(zip['metadata.json']));
 assert.equal(info.aiGenerated,true);assert.equal(info.sha256,digest(payload));
 assert.deepEqual(info.channels,approval.channels);
 assert.ok(!Buffer.from(zip['lyrics.txt']).toString().includes('[Verse]'));
 assert.equal(approved.master,approval.master);
 const receipt={id,type:'receipt',channel:'QQ音乐',status:'已上线',ref:'R1',master:approval.master};
 const row={id,type:'report',period:date().slice(0,7),channel:'QQ音乐',plays:100,saves:6,cents:345};
 assert.throws(()=>apply(row),/上架/);
 assert.throws(()=>apply({...receipt,channel:'网易云音乐'}),/未授权/);
 inbox('receipt',receipt);await music.tick();
 assert.equal(fs.readdirSync(outbox).filter(n=>n.endsWith('release.json')).length,1);
 assert.throws(()=>apply({...receipt,status:'审核中'}),/状态/);
 apply(row);apply({type:'cost',id,cents:200});
 assert.throws(()=>apply({type:'reports',rows:[{...row,cents:1000},row]}),/重复/);
 const totals=()=>music.view().tracks.find(x=>x.id===id).totals;
 assert.equal(totals().net,145);
 apply({type:'reports',rows:[{...row,cents:600}]});
 assert.equal(totals().net,400);assert.equal(totals().plays,100);
 apply({...receipt,channel:'汽水音乐'});music.exchange();
 assert.ok(fs.existsSync(path.join(outbox,id+'.zip')));
 assert.ok(!fs.readdirSync(outbox).some(n=>n.endsWith('release.json')));
});
test('复盘只使用已报模板，比较单曲净额并保留探索轮',()=>{
 const example=(style,cents)=>({style,prompt:styles[style][1],cost:100,reports:{one:{plays:50,saves:3,cents}}});
 const db={tracks:[example(0,150),example(0,180),example(2,700),example(2,350)],market:{}};
 assert.equal(strategy(db).choice,2);
 db.tracks[3].prompt='自定义';assert.equal(strategy(db).choice,4);
 db.tracks[3].prompt=styles[2][1];
 for(let i=0;i<3;i++)db.tracks.push(example(0,0));
 assert.match(strategy(db).reason,/探索/);
 const drafts={tracks:[],market:{themes:[{name:'夜路',hits:30}]}};
 for(let i=0;i<30;i++)drafts.tracks.push({...concept(drafts,0),reports:{},cost:0});
 assert.equal(new Set(drafts.tracks.map(x=>x.lyrics)).size,30);
});


test('自动收件只接收稳定、唯一匹配的文件，技术推荐不代替试听',t=>{
 const {dir,music,apply}=setup(t,{inspect:b=>({hash:digest(b),issues:b.toString()==='defect'?['未通过']:[],peak:b.toString()==='best'?-1:-5})});
 const draft=apply({type:'plan',style:0}).tracks[0],id=draft.id;
 const put=(title,text)=>fs.writeFileSync(path.join(dir,'wav',title+'.wav'),text);
 music.exchange();
 const folder=path.join(dir,'materials',id);
 assert.ok(fs.existsSync(path.join(folder,'cover.png')));
 assert.equal(fs.existsSync(path.join(folder,'master.wav')),false);
 put(draft.title,'other');put(draft.title+' (1)','best');put(draft.title+' (2)','defect');put('unknown','unknown');
 music.receive();assert.equal(music.view().tracks[0].versions.length,0);
 music.receive();music.receive();
 const track=music.view().tracks[0];
 assert.equal(track.versions.length,3);assert.equal(track.recommended,digest('best'));
 assert.equal(track.master,'');assert.equal(music.view().incoming.length,1);
 assert.equal(fs.existsSync(path.join(dir,'outbox',id+'.zip')),false);
 assert.equal(JSON.parse(fs.readFileSync(path.join(folder,'metadata.json'))).status,'待试听确认');
 put(draft.title,'best');music.receive();music.receive();
 assert.equal(music.view().tracks[0].versions.length,3);
 apply({type:'approve',id,artist:'测试',credits:'测试',rights:'仅测试',channels:['汽水音乐'],master:track.recommended,confirmed:true});
 music.exchange();
 assert.equal(fs.readFileSync(path.join(folder,'master.wav'),'utf8'),'best');
 assert.ok(!fs.readFileSync(path.join(folder,'metadata.json'),'utf8').includes('仅测试'));
 const meta=JSON.parse(Buffer.from(unzipSync(fs.readFileSync(path.join(dir,'outbox',id+'.zip')))['metadata.json']));
 assert.equal(meta.provider,null);
 assert.deepEqual(music.view().tracks[0].releases,{});
});
test('未写完、改稿前与无法解码的 WAV 不入库',t=>{
 const {dir,apply,music}=setup(t);
 const draft=apply({type:'plan',style:0}).tracks[0];
 const file=path.join(dir,'wav',draft.title+'.wav');
 fs.writeFileSync(file,'bad');music.receive();fs.appendFileSync(file,'data');music.receive();
 assert.deepEqual(music.view().incoming,[]);
 music.receive();assert.match(music.view().incoming[0],/WAV/);
 fs.utimesSync(file,new Date(0),new Date(0));
 apply({type:'edit',id:draft.id,title:draft.title,prompt:draft.prompt,lyrics:draft.lyrics+'!'});
 music.receive();
 assert.match(music.view().incoming[0],/改稿/);
 assert.equal(music.view().tracks[0].versions.length,0);
});


test('音轨导出拒收空文件和损坏文件，错误后清理临时任务',async t=>{
 const {dir}=setup(t),desk=require('./music-export.cjs').create(dir);
 await assert.rejects(desk.processFile([],'empty.mp4'),/文件为空/);
 await assert.rejects(desk.processFile([Buffer.from('broken')],'bad.mp4'),/无法读取/);
 await assert.rejects(desk.processFile([],'bad.txt'),/请导入/);
 assert.deepEqual(desk.list(),[]);
 assert.deepEqual(fs.readdirSync(path.join(dir,'exports')),[]);
});
test('本地 MP4 整轨转换、保留原视频、重启后复用、缺失文件恢复',{skip:!process.env.OWT_TEST_MP4},async t=>{
 const {dir}=setup(t),source=process.env.OWT_TEST_MP4;
 const {create,probe}=require('./music-export.cjs');
 const run=()=>create(dir).processFile(fs.createReadStream(source),'回归测试.mp4');
 const row=await run(),base=path.join(dir,'exports',row.key);
 assert.equal(row.files.length,4);
 assert.equal(row.video,true);
 assert.equal(digest(fs.readFileSync(source)),digest(fs.readFileSync(path.join(base,'track.mp4'))));
 for(const item of row.files)assert.ok(Math.abs(item.seconds-row.seconds)<.25);
 assert.equal((await run()).duplicate,true);
 assert.equal(create(dir).list().length,1);
 fs.unlinkSync(path.join(base,'track.mp3'));
 const restored=await run();
 assert.ok(!restored.duplicate);
 assert.equal((await probe(path.join(base,'track.mp3'))).codec,'mp3');
 const fromWav=await create(dir).processFile(fs.createReadStream(path.join(base,'track.wav')),'录音.wav');
 assert.equal((await probe(path.join(dir,'exports',fromWav.key,'track.mp4'))).video,true);
 assert.equal(create(dir).list().length,2);
});


test('免费试听版可保留试听，不能生成投稿包，独立授权的替代版本可准备双渠道投稿',async t=>{
 const {dir,apply,music}=setup(t,{inspect:b=>({hash:digest(b),issues:[]})});
 const {id}=apply({type:'plan',style:0}).tracks[0];
 music.exchange();
 const spec=JSON.parse(fs.readFileSync(path.join(dir,'outbox',id+'.creation.json')));
 const raw=Buffer.from('free preview test data');
 fs.writeFileSync(path.join(dir,'inbox','preview.wav'),raw);
 fs.writeFileSync(path.join(dir,'inbox','preview.json'),JSON.stringify({...spec,type:'wav',file:'preview.wav',provider:'suno.cn',ref:'免费导出 · 试听版'}));
 await music.tick();
 const track=music.view().tracks.find(t=>t.id===id);
 assert.equal(track.versions[0].previewOnly,true);
 assert.equal(track.recommended,undefined);
 const prep={type:'approve',id,master:digest(raw),channels:['汽水音乐','网易云音乐'],confirmed:true,artist:'艺名',credits:'分工',rights:'私有凭证位置'};
 assert.throws(()=>apply(prep),/仅供试听/);
 assert.throws(()=>bundle(dir,{...track,approval:prep,master:prep.master}),/仅供试听/);
 assert.equal(fs.existsSync(path.join(dir,'outbox',id+'.zip')),false);
 const original=Buffer.from('new independent licensed source');
 apply({type:'audio',id},original);
 const newMaster=digest(original);
 const approved=apply({...prep,master:newMaster}).tracks.find(t=>t.id===id);
 music.exchange();
 assert.equal(approved.master,newMaster);assert.deepEqual(approved.releases,{});
 const files=unzipSync(fs.readFileSync(path.join(dir,'outbox',id+'.zip')));
 assert.ok(!Buffer.from(files['metadata.json']).toString().includes(prep.rights));
 assert.deepEqual(JSON.parse(Buffer.from(files['metadata.json'])).channels,prep.channels);
 assert.equal(fs.readdirSync(path.join(dir,'outbox')).filter(n=>n.startsWith(id)&&n.endsWith('release.json')).length,2);
 const receipt={type:'receipt',id,channel:'汽水音乐',status:'审核中',ref:'测试回执'};
 const result=apply(receipt).tracks.find(t=>t.id===id);
 assert.equal(result.releases['汽水音乐'].status,'审核中');
 assert.equal(result.releases['网易云音乐'],undefined);
});


test('定制订单实收独立记账、更新不累加，错误来源与超收不写入',t=>{
 const {apply,music}=setup(t);
 const {id}=apply({type:'plan',style:3}).tracks[0];
 const draft={type:'order',client:'甲',brief:'开业主题曲',channel:'私信',source:'',work:id,status:'已报价',quote:15000,paid:3000};
 const order=apply(draft).orders[0];
 assert.equal(order.paid,3000);
 const edit={...draft,id:order.id,status:'制作中',paid:6000};
 const db=apply(edit);
 assert.equal(db.orders.length,1);assert.equal(db.orders[0].paid,6000);
 assert.equal(db.tracks[0].totals.income,0);
 assert.throws(()=>apply({...edit,source:id}),/短视频/);
 assert.throws(()=>apply({...edit,paid:15500}),/报价/);
 assert.throws(()=>apply({...edit,work:'无此作品'}),/找不到作品/);
 assert.equal(music.view().rev,db.rev);
});
test('词稿限制行数、汉字和速度，避免音符与发音数量不匹配',()=>{
 const {checkSong}=require('./music-compose.cjs');
 const score={lines:Array(8).fill('黄昏飘着雨'),bpm:108};
 checkSong(score);
 for(const lines of [[],score.lines.slice(1),[...score.lines.slice(1),'abcde'],[...score.lines.slice(1),'太短']]){
  assert.throws(()=>checkSong({...score,lines}),/八行/);
 }
 assert.throws(()=>checkSong({...score,bpm:150}),/速度/);
});
test('本地人声样歌经 HTTP 入库、关联订单、阻止发行并导出仅供试听的竖屏片段',{skip:!process.env.OWT_TEST_SING},async t=>{
 const {apply,music,dir}=setup(t);
 const order=apply({type:'order',client:'试',brief:'新歌',channel:'本机',status:'咨询',quote:0,paid:0}).orders[0];
 const server=require('node:http').createServer((req,res)=>music.handle(req,res,(status,x)=>{res.writeHead(status);res.end(JSON.stringify(x))}));
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>{server.close();server.closeAllConnections()});
 const origin='http://127.0.0.1:'+server.address().port;
 const post=async o=>{
  const res=await fetch(origin+'/api/music',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({...o,rev:music.view().rev})});
  const body=await res.json();assert.equal(res.status,200,body.error);return body;
 };
 const x=await post({type:'compose',orderId:order.id,title:'小屋',bpm:108,style:'温暖电子流行',lines:Array(8).fill('小屋窗前雨丝斜')});
 assert.equal(x.generatedId,x.orders[0].work);
 const id=x.generatedId,v=x.tracks[0].versions[0];
 assert.equal(v.previewOnly,true);assert.deepEqual(v.issues,[]);assert.equal(v.chorus,20);assert.equal(v.ch,2);
 assert.throws(()=>apply({type:'approve',id,master:v.hash}),/仅供试听/);
 const result=await post({type:'clip',id,hash:v.hash,publicUse:true});
 const clip=result.tracks[0].versions[0].clip;
 assert.ok(clip.privateCut);assert.ok(fs.statSync(path.join(dir,'clips',clip.filename)).size>0);
 assert.equal(apply({type:'order',client:'试',brief:'短视频',channel:'线上',source:id,status:'咨询',quote:0,paid:0}).orders[0].source,id);
});
