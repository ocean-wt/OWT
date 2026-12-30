'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const test=require('node:test'),assert=require('node:assert/strict');
const {create,industries,today}=require('./work.cjs');
const {overview,state,ledgerGuard}=require('./decisions.cjs');
const ledger={rate:100,records:[],csv:''};
function setup(t){
 const root=fs.mkdtempSync(path.join(process.platform==='win32'?'F:/codex':os.tmpdir(),'owt-cases-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const w=create(root),run=(type,value,expected=200)=>{const r=w.apply({type,value,rev:w.read().rev});assert.equal(r.status,expected,r.error);return w.read()};
 const goal=run('goal',{detail:'把报价核对从两小时缩短到一小时'}).factories.find(x=>x.factory==='data');
 const op=run('convert',{id:goal.id}).opportunities[0];
 const proof=(kind,data={},status=200)=>run('proof',{kind,target:op.id,party:'客户甲',ref:'原件-'+kind,day:today(),note:'核对样本',...data},status);
 return {root,w,run,proof,op};
}
const plan={metric:'时间',unit:'分钟',baseline:120,direction:'降低',targetValue:60,due:today(),sample:'报价单-7',stop:'第二次不达标就停'};
test('待验证线索不能冒充证据；计划先于复测、拒绝与反例不能被覆盖',t=>{
 const {w,run,proof,op}=setup(t);assert.equal(op.evidence,'');
 run('opportunity',{...op,stage:'已验证'},400);run('opportunity',{...op,stage:'项目中'},400);
 proof('复测',{actual:1},400);proof('客户反馈',{answer:'确认'});
 const old=proof('验证计划',plan).proofs[0];proof('验证计划',plan,400);
 proof('复测',{planId:old.id,actual:54,sample:'换样本'},400);
 const a=proof('复测',{planId:old.id,actual:70,sample:plan.sample});assert.equal(state(a,op.id).passed,false);
 assert.equal(overview(a,ledger).queue[0].action,plan.stop);
 const next=proof('验证计划',{...plan,note:'改流程再试'}).proofs[0];
 const b=proof('复测',{planId:next.id,actual:60,sample:plan.sample,ref:'复测2'});assert.equal(b.opportunities[0].stage,'已验证');
 assert.equal(b.proofs.filter(x=>x.kind==='复测').length,2);
 const no=proof('客户反馈',{answer:'拒绝',note:'预算取消'});assert.equal(state(no,op.id).passed,false);proof('订单',{amount:500},400);
 const done=proof('停止',{note:'预算已取消'});assert.equal(overview(done,ledger).queue.length,0);
 assert.equal(w.apply({rev:0,type:'capacity',value:0}).status,409);
});
test('真实订单、排期、退回重交、验收入账、退款工时和复盘在重启后仍可核对',t=>{
 const {root,run,proof,op}=setup(t);
 const p={opportunityId:op.id,stage:'进行中',progress:30,due:today(),name:'报价试单',remaining:8,criteria:'相同样本用时不超过60分钟'};
 run('project',p,400);assert.equal(proof('订单',{amount:900}).opportunities[0].stage,'已接单');run('capacity',4);
 const d=run('project',p),id=d.projects[0].id;assert.equal(overview(d,ledger).queue[0].type,'capacity');
 run('project',p,400);run('project',{...p,id,stage:'已交付'},400);run('project',{...p,id,stage:'待验收'},400);
 const deliver=delivery=>run('project',{...p,id,stage:'待验收',delivery,remaining:0});
 deliver('v1');const back=proof('验收',{target:id,answer:'退回'});assert.equal(back.projects[0].stage,'进行中');
 deliver('v2');const accepted=proof('验收',{target:id,answer:'通过',ref:'v2 签字'});assert.equal(accepted.opportunities[0].stage,'已交付');
 const r={id:'a',cash:900,again:0,refund:100,hours:3,cost:50,projectId:id};
 assert.match(ledgerGuard(accepted,ledger,r,'upsert'),/流水/);r.receipt='流水1';
 const book={...ledger,records:[r]};assert.match(ledgerGuard(accepted,book,{...r,id:'b'},'upsert'),/累计/);
 assert.match(ledgerGuard(accepted,book,'a','delete'),/保留/);
 const v=overview(accepted,book);assert.equal(v.projects[id].net,45000);assert.equal(v.projects[id].balance,10000);assert.equal(v.queue[0].action,'核对账目');
 r.refund=0;proof('复盘',{target:id,answer:'继续',next:'复用报价模板'});
 const reloaded=create(root).read();assert.equal(overview(reloaded,book).queue.length,0);assert.equal(reloaded.proofs.find(x=>x.answer==='退回').delivery,'v1');
});
test('跨业务只分列账本、订单、平台结算；已取消订单和已归档成果不催办',t=>{
 const {run,op}=setup(t);const db=run('proof',{target:op.id,kind:'停止',note:'不适合一人交付'});
 const m={orders:[{id:'m',client:'甲',paid:4000,quote:7000,status:'已交付'},{status:'已取消',paid:0}],tracks:[{reports:{a:{cents:9900}}}]};
 const x=overview(db,ledger,m);assert.equal(x.queue.length,1);assert.equal(x.queue[0].id,'m');assert.equal(x.streams.orders,4000);assert.equal(x.streams.ledgerCount,0);assert.equal(x.streams.settled,9900);
});

test('采购转商机从已缓存原文取值，不用客户端预算或摘要冒充客户证据',t=>{
 const {root}=setup(t);
 const bid={id:'12345678901234567890',url:'https://example.test/bid',title:'批量对账',scope:'交付比对报告',published:today(),budget:50000};
 const w=create(root,id=>id===bid.id?bid:null);
 const intake=()=>w.apply({rev:w.read().rev,type:'opportunity',value:{bidId:bid.id,name:'新采购',url:'',stage:'待评估',industry:industries[0],follow:today(),original:{title:'编造来源'}}});
 const first=intake();assert.equal(first.status,200);assert.equal(first.data.opportunities[0].original.title,bid.title);
 assert.equal(intake().status,400);assert.equal(overview(first.data,ledger).streams.ledger,0);
});
test('原件摘要格式与订单重复校验；只存文件指纹，拒绝把原件内容写进凭据',t=>{
 const {proof,run}=setup(t);
 const file={name:'确认单.pdf',size:230,sha256:'a'.repeat(64),contents:'原始内容'};
 proof('订单',{amount:12,file:{...file,sha256:'x'}},400);
 const db=proof('订单',{amount:12,file});assert.ok(!('contents' in db.proofs[0].file));
 const op=run('opportunity',{name:'另一个项目',industry:industries[0],stage:'待评估',follow:'',url:''}).opportunities[0];
 proof('订单',{target:op.id,amount:15,file,party:'客户乙',ref:'另一个编号'},400);
});
