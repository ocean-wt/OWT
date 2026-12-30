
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
 if(url.includes('qishui.com'))return Response.json({chart:{id:'7036274230471712007',title:'热歌榜',release_time:Math.floor(Date.now()/1000),
  track_ranks:rows.map((r,i)=>({track:{name:r.name,id:'700000000000000000'+i}}))}});
 if(url.includes('y.qq.com')){
  const topId=JSON.parse(new URL(url).searchParams.get('data')).detail.param.topid;
  return Response.json({code:0,detail:{code:0,data:{data:{topId,title:topId===26?'热歌榜':'抖音热歌榜',updateTime:date(),song:rows.map((r,i)=>({rank:i+1,songId:r.id,title:r.name}))}}}});
 }
 return new Response(url.includes('apple.com')?JSON.stringify({feed:{results:rows}}):rows.map(r=>`<a href="/song?id=${r.id}">${r.name}</a>`).join(''));
};
function setup(t,options={}){
 const temp=process.platform==='win32'&&fs.existsSync('F:/codex')?'F:/codex':os.tmpdir();
 const root=fs.mkdtempSync(path.join(temp,'owt-music-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const dir=path.join(root,'music');
 const music=create(root,{request,autoPreview:false,env:{},renderCover:()=>Buffer.from('test sleeve'),...options});
 const apply=(o,bytes)=>music.apply({rev:music.view().rev,...o},bytes);
 return {root,dir,music,apply};
}
test('妙响只保存创作稿，保留外语长句，不产生录音、授权或发行任务',t=>{
 const {root,dir,music,apply}=setup(t);
 const draft={type:'miaoxiang',title:'밤의 길',language:'ko',genre:'dance',prompt:'合成器舞曲，电子女声，128 BPM',
  lyrics:'[Verse]\n오늘 밤은 네가 떠난 거리를 혼자 천천히 걸어 볼래\n[Chorus]\n안녕',approval:{artist:'x'},provider:'x'};
 const song=apply(draft).tracks[0];
 assert.equal(song.studio,'miaoxiang');assert.equal(song.lyrics,draft.lyrics);
 assert.equal(song.approval,undefined);assert.equal(song.provider,undefined);
 assert.deepEqual(song.versions,[]);assert.equal(song.recommended,undefined);
 assert.throws(()=>apply(draft),/已有相同/);
 for(const invalid of [{language:'xx'},{genre:'xx'},{title:' '},{prompt:'x'.repeat(901)},{lyrics:' '}]){
  assert.throws(()=>apply({...draft,title:'Other',lyrics:'Other',...invalid}),/请选择|必填/);
 }
 apply({...draft,type:'edit',id:song.id,title:'새벽'});
 music.exchange();
 assert.deepEqual(fs.readdirSync(path.join(dir,'outbox')),[song.id+'.creation.json']);
 const saved=create(root).view().tracks[0];
 assert.equal(saved.title,'새벽');assert.equal(saved.language,'ko');assert.equal(saved.studio,'miaoxiang');
});
test('上海时间每日建稿、重启去重、不受待录音数量限制、暂停与恢复',async t=>{
 let now=Date.parse('2026-01-01T08:59:00+08:00');
 t.mock.method(Date,'now',()=>now);
 const {music,root,dir,apply}=setup(t);
 await music.tick();assert.equal(music.view().tracks.length,0);
 now+=60000;await Promise.all([music.tick(),music.tick()]);
 const {tracks,market}=music.view();
 assert.equal(market.sample,48);assert.equal(tracks.length,1);
 assert.equal(tracks[0].subject,'夜路');assert.equal(tracks[0].style,3);
 const f=path.join(dir,'outbox',tracks[0].id+'.creation.json');
 assert.equal(JSON.parse(fs.readFileSync(f)).style,tracks[0].prompt);
 await create(root,{request}).tick();assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'catalog.json'))).rev,music.view().rev);
 for(let i=0;i<6;i++){now+=86400000;await music.tick()}
 const week=music.view().tracks;
 assert.equal(week.length,7);
 assert.deepEqual(week.map(t=>t.language).reverse(),['zh','en','ko','zh','en','ko','zh']);
 assert.ok(week.every((t,i)=>t.full&&t.production.check.chars>0&&t.genre!==week[i+1]?.genre));
 now+=86400000;apply({type:'schedule',enabled:false});apply({type:'archive',id:tracks[0].id});await music.tick();
 assert.equal(fs.existsSync(f),false);assert.equal(music.view().tracks.length,7);
 apply({type:'schedule',enabled:true});await music.tick();assert.equal(music.view().tracks.length,8);
});
test('跨年轮换，题材冷却，库内标题、词、首句和移调旋律去重',()=>{
 const {plan}=require('./music-daily.cjs'),db={tracks:[],market:{}};
 const fields=[new Set(),new Set(),new Set(),new Set()];
 for(let i=0;i<90;i++){
  const day=new Date(Date.UTC(2026,11,1+i)).toISOString().slice(0,10);
  const t=plan(db,day),tune=t.daily.tune;
  const values=[t.title,t.lyrics,t.lyrics.match(/\[Chorus\]\n(.+)/)[1],tune.slice(1).map((v,j)=>v-tune[j]).join(',')];
  values.forEach((v,j)=>{assert.ok(!fields[j].has(v));fields[j].add(v)});
  assert.ok(!db.tracks.slice(0,3).some(x=>x.subject===t.subject));
  assert.notEqual(t.genre,db.tracks[0]?.genre);
  assert.equal(t.language,['zh','en','ko'][i%3]);
  db.tracks.unshift(t);
 }
});
test('汽水外部登记无需母带，月报覆盖并校验完播，不产生发行包',async t=>{
 const {music,apply,dir}=setup(t);
 const song=apply({type:'miaoxiang',language:'en',genre:'dance',title:'Ferry',lyrics:'A ticket for the ferry',prompt:'Upbeat'}).tracks[0];
 const id=song.id,o={type:'sodaReceipt',id,ref:'soda-demo',status:'已上线',confirmed:true};
 assert.throws(()=>apply({...o,confirmed:false}),/确认/);
 const r={type:'report',id,channel:'汽水音乐',period:date().slice(0,7),plays:500,saves:30,cents:700,completed:350};
 assert.throws(()=>apply(r),/先登记/);
 apply(o);apply(r);apply({...r,cents:800});
 assert.throws(()=>apply({...r,completed:501}),/范围/);
 const x=apply({type:'cost',id,cents:200});
 assert.equal(x.tracks[0].totals.net,600);assert.equal(x.tracks[0].approval,undefined);
 assert.equal(x.feedback.rows.find(r=>r.genre==='dance').completion,.7);
 assert.throws(()=>apply({type:'edit',id}),/已登记/);
 music.exchange();assert.deepEqual(fs.readdirSync(path.join(dir,'outbox')),[]);
 apply({...o,status:'下架'});
});
test('真实已报曲风按净额、收藏率、可比完播率择优，保留探索',()=>{
 const {feedback,plan}=require('./music-daily.cjs');
 const item=(genre,completed)=>({genre,title:'a',lyrics:'b',reports:{x:{plays:50,saves:2,cents:400,completed}},cost:200});
 const tracks=[item('pop',30),item('pop',30),item('dance',40),item('dance',40)];
 assert.equal(feedback(tracks.slice(1)).leader,null);
 assert.equal(feedback(tracks).leader,'dance');
 assert.equal(plan({tracks,market:{}},date()).genre,'dance');
 tracks[0].cost=0;assert.equal(feedback(tracks).leader,'pop');
 tracks[0].cost=200;tracks[1].reports.x.saves=4;assert.equal(feedback(tracks).leader,'pop');
 for(const t of tracks.slice(0,3))t.daily={};
 assert.notEqual(plan({tracks,market:{}},date()).genre,'pop');
});
test('后台样歌出错不影响次日建稿，编辑时丢弃过时结果，可独立关闭样歌',async t=>{
 let now=Date.parse('2026-01-01T09:00:00+08:00'),finish;
 t.mock.method(Date,'now',()=>now);
 const {music,apply}=setup(t,{autoPreview:true,renderDaily:()=>new Promise((_,reject)=>{finish=reject})});
 await music.tick();const first=music.view().tracks[0];
 assert.equal(first.sample.state,'queued');
 finish(Error('测试失败'));await new Promise(setImmediate);
 assert.equal(music.view().tracks[0].sample.state,'failed');
 now+=86400000;await music.tick();const second=music.view().tracks[0];
 assert.equal(second.language,'en');
 apply({type:'edit',id:second.id,title:'Changed',lyrics:second.lyrics,prompt:second.prompt});
 finish(Error('过时错误'));await new Promise(setImmediate);assert.equal(music.view().tracks[0].sample,undefined);
 apply({type:'autoPreview',enabled:false});now+=86400000;await music.tick();
 assert.equal(music.view().tracks.length,3);assert.equal(music.view().tracks[0].sample,undefined);
});
test('榜单失效时标记缓存、停止使用过期信号',async t=>{
 let offline=false;
 const {music}=setup(t,{request:url=>offline?Promise.reject(Error('offline')):request(url)});
 await music.tick(true);offline=true;await music.tick(true);
 const x=music.view();assert.equal(x.market.sample,0);assert.equal(x.strategy.theme,'');
 assert.ok(x.market.charts.every(c=>c.key==='dy'?c.blocked:c.failed&&c.count===12));
});
test('公开榜单与抖音参考周榜分开，授权后只采集音乐榜元数据',async t=>{
 const calls=[];
 const api=async(url,opts)=>{
  calls.push(url);
  if(url.includes('client_token')){
   assert.equal(JSON.parse(opts.body).client_secret,'test-secret');
   return Response.json({data:{access_token:'test-token'}});
  }
  if(url.includes('/billboard/')){
   assert.equal(opts.headers['access-token'],'test-token');
   return Response.json({data:{list:Array.from({length:10},(_,i)=>({rank:i+1,title:'海边'+i,author:'作者',use_count:20-i,share_url:'https://www.douyin.com/music/'+(100000000000+i)})).reverse()}});
  }
  return request(url);
 };
 const env={OWT_DOUYIN_CLIENT_KEY:'test-key',OWT_DOUYIN_CLIENT_SECRET:'test-secret'};
 const {music,dir}=setup(t,{request:api,env});
 await music.tick(true);
 const {market}=music.view(),dy=market.charts.find(c=>c.key==='dy');
 assert.equal(market.sample,58);assert.equal(dy.count,10);assert.equal(dy.top[0].uses,20);
 assert.equal(market.charts.find(c=>c.key==='dyRef').reference,true);
 assert.equal(market.charts.find(c=>c.key==='soda').top[0].id,'7000000000000000000');
 assert.doesNotMatch(fs.readFileSync(path.join(dir,'catalog.json'),'utf8')+JSON.stringify(calls),/test-secret|test-token|test-key/);
});
test('手动榜单校验、当日优先，次日撤下，未授权不请求抖音',async t=>{
 let now=Date.parse('2026-01-01T10:10:00+08:00');
 t.mock.method(Date,'now',()=>now);
 const {music,apply,root}=setup(t);
 await music.tick();
 const op={type:'chartImport',key:'dy',rows:[{rank:1,title:'海岸',artist:'甲'}]};
 for(const invalid of [{key:'dyRef'},{key:'__proto__'},{rows:[]},{rows:[{rank:2,title:'乙'}]},{rows:[op.rows[0],{...op.rows[0],rank:2}]}])assert.throws(()=>apply({...op,...invalid}));
 apply(op);apply({...op,key:'soda'});await music.tick(true);
 const chart=key=>music.view().market.charts.find(c=>c.key===key);
 assert.equal(chart('dy').manual,true);assert.equal(chart('soda').count,1);
 assert.equal(create(root).view().market.sample,38);
 now+=15*3600000;
 assert.equal(music.view().market.sample,0);assert.equal(music.view().strategy.theme,'');assert.ok(chart('dy').cached);
 now+=9*3600000;await music.tick();
 assert.equal(chart('dy').blocked,true);assert.equal(chart('dy').cached,true);
 assert.equal(chart('soda').count,12);assert.equal(music.view().market.sample,48);
});
test('单榜异常后保留缓存，一小时后只重试失败来源',async t=>{
 let now=Date.parse('2026-01-01T10:10:00+08:00'),bad=false;
 t.mock.method(Date,'now',()=>now);
 const calls=[];
 const {music}=setup(t,{request:async url=>{
  calls.push(url);
  if(bad&&url.includes('qishui.com'))return Response.json({chart:{id:'other'}});
  return request(url);
 }});
 await music.tick();bad=true;await music.tick(true);
 assert.equal(music.view().market.sample,36);
 assert.ok(music.view().market.charts.find(c=>c.key==='soda').cached);
 bad=false;calls.length=0;now+=3600000;await music.tick();
 assert.equal(calls.length,1);assert.match(calls[0],/qishui/);assert.equal(music.view().market.sample,48);
});
test('研究按日留档，同日不覆盖基线，按同平台 ID 比较，不合并同名异唱',()=>{
 const {research,history}=require('./music-research.cjs');
 const rows=[{id:'1',title:'只有你',artist:'甲'},{id:'2',title:'小站',artist:'乙'}];
 const prev=history({at:date(-1)+' 10:20',rows:rows.slice().reverse()},date());
 const days=history({at:date()+' 10:20',rows,history:prev},date());
 assert.deepEqual(days,prev);assert.equal(days.length,1);
 const sources=[{key:'qq',chart:{rows,history:days}},{key:'soda',chart:{rows:[{id:'3',title:'只有你',artist:'丙'},{id:'4',title:'小 站',artist:'乙'}]}}];
 const {themes,shared,rising}=research(sources);
 assert.equal(themes.find(t=>t.name==='想念').hits,0);
 assert.deepEqual(shared.map(g=>g.title),['小站']);
 assert.equal(rising[0].prev,2);assert.equal(rising[0].rank,1);assert.equal(rising[0].days,2);
 assert.equal(history({at:date(-8)+' 09:01',rows},date()).length,0);
 assert.equal(research([{key:'dy',chart:{manual:true,history:prev,rows}}]).rising.length,0);
});
test('十二套发行与获客稿联动，纯歌词无标签，库内重复与副歌改动可追踪',()=>{
 const {proposals}=require('./music-research.cjs');
 const {prepare,writingZip}=require('./music-production.cjs');
 const db={tracks:[],market:{themes:['想念','季节','夜路','回家','告白','告别'].map(name=>({name,distinct:2,evidence:[],supported:true}))}};
 for(let i=0;i<12;i++){
  const t=proposals(db)[0];assert.ok(t.full);t.id=String(i);db.tracks.push(t);
  const p=prepare(t,db.tracks);
  assert.deepEqual(p.check.issues,[],t.title);assert.equal(p.check.lines,44);
  assert.ok(p.hook.includes(t.pitch.hook));assert.ok(p.copy.includes(t.title));assert.equal(p.shots.length,3);
  const files=unzipSync(writingZip(t,db.tracks));
  assert.equal(Object.keys(files).length,7);
  assert.doesNotMatch(Buffer.from(files['01-发行/纯歌词.txt']).toString(),/\[Verse/);
  assert.equal(Buffer.from(files['02-获客/副歌.txt']).toString(),p.hook);
 }
 const a=db.tracks[0],b=db.tracks[1];
 assert.equal(proposals(db).length,0);
 const other=prepare({...a,lyrics:b.lyrics},db.tracks);
 assert.ok(other.check.matches.length>0);
 assert.equal(other.check.hook[0],b.pitch.hook);
 assert.ok(prepare({...a,lyrics:'[Verse]\n只有一句话'},db.tracks).check.issues.length>=2);
});
test('旧选题只允许无改动的草稿扩写一次，改稿同步分镜和双版内容',t=>{
 const {apply,root,dir}=setup(t);
 const {proposals}=require('./music-research.cjs');
 const p=proposals({market:{themes:[{name:'告白',supported:true,distinct:2,evidence:[]}]},tracks:[]})[0];
 const song=apply({type:'plan',style:0}).tracks[0];
 const file=path.join(dir,'catalog.json'),db=JSON.parse(fs.readFileSync(file));
 const lyrics=['[Verse]','闭馆铃声响过啦','书还停在第一页','我绕到地图那边','你也走回这条街','[Chorus]','多绕一排书架吧','等我把话说完呀','你把书签递给我','上面写着星期八'].join('\n');
 Object.assign(db.tracks[0],{title:p.title,pitch:p.pitch,lyrics});fs.writeFileSync(file,JSON.stringify(db));
 const x=create(root),op={type:'expand',id:song.id};
 const a=x.apply({...op,rev:db.rev}).tracks[0];assert.equal(a.originalDraft.lyrics,lyrics);
 assert.ok(a.production.check.chars>=250);
 assert.throws(()=>x.apply({...op,rev:x.view().rev}),/扩写/);
 const edited=x.apply({type:'edit',rev:x.view().rev,id:song.id,title:p.title,lyrics:a.lyrics.replaceAll(p.pitch.hook,'在窗前读完这页吧'),prompt:a.prompt,question:'哪一页？',shots:['翻书','合书','离开']}).tracks[0];
 assert.equal(edited.production.question,'哪一页？');assert.match(edited.production.script,/在窗前读完这页吧/);
 assert.match(edited.production.script,/合书/);assert.equal(edited.originalDraft.lyrics,lyrics);
});
test('选题需多榜且有多个独立歌名，采用保留依据、避开同题与旧钩子',t=>{
 const {music,apply}=setup(t);
 const put=(key,titles)=>apply({key,type:'chartImport',rows:titles.map((title,i)=>({title,rank:i+1}))});
 put('qq',['想念海岛','想念海岛二']);
 assert.deepEqual(music.view().strategy.pitches,[]);
 put('qq',['想念海岛']);put('soda',['想念海岛']);
 assert.deepEqual(music.view().strategy.pitches,[]);
 put('soda',['想念海岛','想念云层']);
 const p=music.view().strategy.pitches[0];
 const op={type:'pitch',title:p.title},draft=apply(op).tracks[0];
 assert.equal(draft.pitch.distinct,2);assert.equal(draft.pitch.evidence.length,2);
 assert.ok(draft.lyrics.includes(p.hook));assert.doesNotMatch(draft.prompt+draft.lyrics,/想念海岛|想念云层/);
 assert.throws(()=>apply(op),/选题/);
 put('soda',['只有你']);assert.equal(music.view().tracks[0].pitch.distinct,2);
 assert.deepEqual(music.view().strategy.pitches,[]);
 for(const name of ['告别','告白'])assert.ok(concept({market:{themes:[{name,hits:2}]},tracks:[]},0).lyrics.includes('[Chorus]'));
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

test('制作稿：整曲时间轴无重叠，在非整拍采样速度下仍按累计小节对齐',()=>{
 const {structure}=require('./music-study.cjs');
 for(const bpm of [80,83,96,107,112]){
  const parts=structure(bpm,{intro:{bars:1},bridge:{bars:4}});
  let frames=0;
  for(const p of parts){assert.equal(p.start,frames);frames+=p.frames}
  assert.equal(frames,Math.round(23*240*44100/bpm));
  assert.equal(parts.find(p=>p.key==='hook').bars,8);
 }
 assert.throws(()=>structure(108,{intro:{bars:99}}),/范围/);
});

test('锁定副歌、段外 PCM 不变、听众无偏好与版本回退、复用和订单入库',{skip:!process.env.OWT_TEST_SING},async t=>{
 const {apply,music,root,dir}=setup(t);
 const order=apply({type:'order',client:'测试',brief:'晚归',channel:'本地',status:'制作中',quote:0,paid:0}).orders[0];
 const server=require('node:http').createServer((req,res)=>music.handle(req,res,(code,x)=>{res.writeHead(code);res.end(JSON.stringify(x))}));
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>{server.close();server.closeAllConnections()});
 const origin='http://127.0.0.1:'+server.address().port;
 let s;
 async function post(step,values={},expected=200){
  const body={type:'study',step,id:s?.id,base:s?.current,pending:s?.pending,rev:music.view().rev,...values};
  const res=await fetch(origin+'/api/music',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)});
  const x=await res.json();assert.equal(res.status,expected,x.error);
  if(expected===200)s=x.studies.find(row=>row.id===x.studyId);
  return x;
 }
 const raw=async i=>{
  const r=await fetch(`${origin}/api/music/study?id=${s.id}&hash=${s.takes[i].fileHash}`);
  assert.equal(r.status,200);const w=new (require('wavefile').WaveFile)(Buffer.from(await r.arrayBuffer()));return Buffer.from(w.data.samples);
 };
 const input={orderId:order.id,idea:'晚归',audience:'下班路上',goal:'第一句可辨',title:'小屋',style:'轻快',bpm:107,lines:Array(8).fill('小屋窗前雨丝斜')};
 await post('start',{...input,refs:[{},{},{},{}]},400);
 const draft=await post('start',{...input,lines:[...Array(4).fill(''),...input.lines.slice(4)]});assert.equal(draft.tracks.length,0);assert.equal(draft.orders[0].work,'');
 await post('finish',{note:'不能直接入库'},400);
 await post('extend',{note:'缺主歌'},400);
 await post('extend',{note:'副歌保留',verse:input.lines.slice(0,4)});
 const hook=await raw(0),full=await raw(1),part=s.takes[1].parts.find(p=>p.key==='hook');
 assert.ok(full.subarray(part.start*4,(part.start+part.frames)*4).equals(hook));
 const edit={key:'verse',change:'vocal',value:2,problem:'主歌太轻',preserve:'旋律'};
 await post('edit',{...edit,rev:0},409);
 await post('edit',edit);assert.equal(s.pending,2);
 const edited=await raw(2),verse=s.takes[2].parts.find(p=>p.key==='verse');
 assert.ok(edited.subarray(0,verse.start*4).equals(full.subarray(0,verse.start*4)));
 assert.ok(edited.subarray((verse.start+verse.frames)*4).equals(full.subarray((verse.start+verse.frames)*4)));
 assert.ok(!edited.equals(full));
 await post('finish',{note:'尚未选择'},400);
 const vote={choice:null,note:'没区别',who:'匿名一'};
 await post('vote',vote);await post('vote',vote,400);
 await post('choose',{choice:2,note:'选新版'});
 await post('restore',{index:1});assert.equal(s.current,1);
 await post('restore',{index:2});
 const result=await post('finish',{note:'保留人声',reuse:true,pattern:'短句'});
 const track=result.tracks[0],v=track.versions[0];assert.equal(v.hash,digest(edited));assert.equal(v.chorus,part.start/44100);
 assert.equal(track.id,result.orders[0].work);assert.equal(v.previewOnly,true);
 assert.throws(()=>apply({type:'approve',id:track.id,master:v.hash}),/仅供试听/);
 assert.ok(!fs.existsSync(path.join(dir,'outbox',track.id+'.zip')));
 const restored=create(root).view().studies[0];assert.equal(restored.takes[2].votes[0].choice,null);assert.equal(restored.asset.pattern,'短句');
 const clipResult=await postClip();assert.equal(clipResult.start,v.chorus);assert.ok(clipResult.privateCut);
 async function postClip(){
  const res=await fetch(origin+'/api/music',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({type:'clip',id:track.id,hash:v.hash,rev:music.view().rev,publicUse:true})});
  const x=await res.json();assert.equal(res.status,200,x.error);return x.tracks[0].versions[0].clip;
 }
});

test('外语词稿按词或音节分拍，拒绝混用和不支持的语言',()=>{
 const {units}=require('./music-language.cjs'),{checkSong}=require('./music-compose.cjs');
 assert.deepEqual(units("We're riding home!",'en'),["we're",'riding','home']);
 assert.equal(units('다시 만날 그날에','ko').length,7);
 for(const [language,line] of [['ko','Too many words'],['en','두 바퀴의 여름'],['en','a b'],['ko','서울'],['other','夜雨落窗前']]){
  assert.throws(()=>checkSong({language,lines:Array(8).fill(line),bpm:96}));
 }
});
test('英语与韩语：换曲风改变伴奏，改词保留原始副歌版本',async t=>{
 const {dir}=setup(t),study=require('./music-study.cjs'),{section}=require('./music-compose.cjs');
 const db={tracks:[],studies:[]};
 const config={step:'start',idea:'旅行',goal:'副歌清晰',audience:'通勤',bpm:100,style:'试听'};
 for(const [language,words,change] of [['en','We follow tiny lights',"We keep dancing until the streets turn gold"],['ko','밤바람이 불어','거리 위로 파란 바람이 불어와']]){
  const made=await study.run(dir,db,{...config,title:language,language,genre:'groove',lines:[...Array(4).fill(''),...Array(4).fill(words)]});
  study.store(dir,made);const {s,take}=made;
  const edited=await study.run(dir,db,{step:'edit',id:s.id,base:0,key:'hook',change:'line',index:4,value:change,problem:'开头',preserve:'伴奏'});
  assert.equal(take.song.lines[4],words);assert.equal(edited.take.song.lines[4],change);
  assert.notEqual(edited.take.fileHash,take.fileHash);assert.equal(edited.take.seconds,take.seconds);
  if(language==='en'){
   const hashes=new Set();
   for(const genre of ['ballad','dance','groove','pop']){
    const frames=await section({...take.song,genre,lines:Array(8).fill(words)},take.parts[0]);hashes.add(digest(frames));
   }
   assert.equal(hashes.size,4);
  }
 }
});
