'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const test=require('node:test'),assert=require('node:assert/strict');
const {create}=require('./runs.cjs');
const {date,stamp}=require('./sources.cjs');
function fixture(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'owt-runs-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 let now=Date.parse('2026-12-31T09:05:00+08:00');
 t.mock.method(Date,'now',()=>now);
 const runs=create(root),m={enabled:true,autoPreview:true,market:{charts:[]},tracks:[]},
 i={sources:[],gigs:{sources:[],rows:[]}},work={factories:[]},ledger={records:[]};
 const view=()=>runs.view(m,i,work,ledger),task=key=>view().tasks.find(t=>t.key===key);
 return {root,runs,m,i,work,ledger,view,task,tomorrow:()=>{now+=86400000}};
}
test('首页用上海自然周业务记录核算，不计报价或音乐播放，昨日成果不冒充今日',t=>{
 const {m,i,work,ledger,view,task,tomorrow}=fixture(t);
 ledger.records=['2026-12-27','2026-12-28','2026-12-31','2027-01-01'].map(day=>({day,cash:35.25,again:6,refund:4,cost:5,quote:500}));
 assert.equal(view().week.net,6450);
 assert.equal(view().week.count,2);
 m.tracks.push({id:'s',daily:{day:date()},created:stamp(),title:'作品',sample:{state:'failed',message:'本地制作失败'}});
 m.planned=date();
 i.gigs.rows=[{change:'首次发现'},{change:'首次发现',stale:true},{change:'规则有变'},{change:'首次发现',expired:true}];
 work.factories=[{sampleDay:date(),id:'a',runId:'a'},{sampleDay:date(),id:'b',runId:'a'}];
 assert.deepEqual(view().added,{drafts:1,gigs:1,opportunities:1});
 assert.equal(view().catalog.language,'en');assert.equal(task('lyrics').status,'done');
 assert.equal(task('sample').status,'error');assert.equal(task('sample').reason,'本地制作失败');
 tomorrow();assert.equal(task('lyrics').status,'waiting');assert.equal(task('sample').status,'waiting');
 assert.equal(view().added.drafts,0);assert.equal(view().added.opportunities,0);
});
test('区分采集失败、部分失败、未授权和运行中，暂停与历史跨重启保留',t=>{
 const {runs,root,task,i,m}=fixture(t);
 i.sources=[{name:'甲',error:'读取失败'},{name:'乙'}];i.updated=stamp();
 assert.equal(task('market').status,'partial');
 m.market={attempt:stamp(),charts:[{blocked:true,name:'需授权'},{at:stamp(),name:'今日'}]};
 assert.equal(task('charts').status,'done');
 m.market.charts[1].failed=true;assert.equal(task('charts').status,'error');
 runs.pause('market',true);assert.equal(task('market').status,'paused');
 const done=runs.start('brief');assert.equal(task('brief').status,'running');
 done('生成成功');assert.equal(task('brief').status,'done');
 runs.start('gigs');
 const again=create(root);assert.ok(again.paused('market'));assert.equal(again.history('brief')[0].result,'生成成功');
 assert.equal(again.history('gigs')[0].status,'error');
});
test('手动建稿与定时检查同日幂等，暂停榜单独立生效，恢复后再采集',async t=>{
 const {runs,root,tomorrow}=fixture(t);let calls=0;
 const music=require('./music.cjs').create(root,{runs,autoPreview:false,env:{},request:async()=>{calls++;throw Error('offline')},renderCover:()=>Buffer.from('sleeve')});
 runs.pause('charts',true);music.operation('lyrics','pause');await music.tick();
 assert.equal(music.summary().tracks.length,0);assert.equal(calls,0);
 music.operation('lyrics','resume');await music.operation('lyrics','run');await music.tick();
 assert.equal(music.summary().tracks.length,1);assert.equal(calls,0);
 assert.equal(runs.history('lyrics').length,1);
 tomorrow();runs.pause('charts',false);await music.operation('charts','run');
 assert.ok(calls>0);assert.equal(music.summary().tracks.length,1);
 assert.equal(runs.history('charts')[0].status,'error');
 await music.tick();assert.equal(music.summary().tracks.length,2);
});
test('个人任务暂停不会随市场检查自动触发，恢复后保存真实错误原因',async t=>{
 const {runs,root}=fixture(t);let calls=0;
 const gigs=require('./gigs.cjs').create(root,async()=>{calls++;throw Error('offline')},Date.now,runs);
 runs.pause('gigs',true);gigs.tick();assert.equal(calls,0);
 runs.pause('gigs',false);gigs.tick();await gigs.refresh();
 assert.ok(calls>0);assert.equal(runs.history()[0].status,'error');assert.match(runs.history()[0].reason,/待复核/);
});
