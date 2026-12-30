'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const test=require('node:test'),assert=require('node:assert/strict');
const {create,parse,feeds}=require('./gigs.cjs');
const site=key=>feeds.find(f=>f.key===key);
const event=(url,title,tag='进行中')=>'<a href="'+url+'"><span>'+tag+'</span><h3>'+title+'</h3></a>';
const wiki='https://yunyinghui.feishu.cn/wiki/JgPywwvKSillWKkW5GhcnuvInjg';
const sample={
 mix:event(wiki+'?from=from_copylink','AI短片灵感赛'),
 contest:'千问办公 AI短片灵感赛 提交时间 2026年12月27日 至 2027年1月22日',
 agatha:'阿加莎三期 本期收题要求 合计须在96,000–256,000字符内',
 talent:'正在加载机会…',baidu:'经典任务',epwk:'<a href="https://task.epwk.com/1/">LOGO 设计</a>'
};
function setup(t){
 const dir=fs.mkdtempSync(path.join(process.platform==='win32'?'F:/codex':os.tmpdir(),'owt-gigs-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const texts={...sample};let n=0,ts=Date.parse('2026-12-30T00:50:00Z');
 const request=async url=>{n++;const key=feeds.find(f=>f.url===url).key;if(!texts[key])throw Error();return texts[key]};
 return {dir,texts,count:()=>n,at:s=>ts=Date.parse(s),g:create(dir,request,()=>ts)};
}
const stats={phase:'进行中',price:30,quantity:10,pass:80,estimate:4,hours:2,submitted:5,accepted:3,cost:10,cash:90,rev:0};
test('线上活动去重，忽略结束、线下、伪造来源和脚本',()=>{
 const active=event('/activities/test','一月数据标注招募');
 const v=parse(site('mix'),active+active+event('/activities/ss','旧标注','已结束')+event('/activities/h','线下活动')+event('javascript:alert(1)','伪造')+event('https://www.mixailab.com.evil.test/','伪造')+'<script>'+event('/activities/z','秘密')+'</script>');
 assert.equal(v.items.length,1);assert.equal(v.items[0].kind,'招募待核实');
 assert.throws(()=>parse(site('mix'),'登录'));
});
test('公开兼职标题匹配，空壳页和历史案例不当新招募',()=>{
 for(const key of ['talent','baidu'])assert.match(parse(site(key),sample[key]).note,/本人核实/);
 const a=parse(site('talent'),'<a href="/jobs/87">专家出题</a><a href="/jobs/88">数据标注 全职</a><a href="/jobs/89">已结束 代码评测</a>');
 assert.equal(a.items.length,1);
 assert.equal(parse(site('epwk'),'<a href="https://task.epwk.com/14/">数据标注</a>投标中<a href="https://task.epwk.com/15/">模型评测</a>已结束').items.length,1);
});
test('北京时间九点补采，失败保留上次核实时间，过期和动态页面不虚报',async t=>{
 const {g,at,count,texts}=setup(t);
 await g.refresh();const first=g.view();
 assert.equal(first.rows.length,2);assert.equal(first.rows.filter(r=>r.kind==='社区活动').length,1);
 assert.equal(first.rows[0].change,'首次发现');
 g.tick();assert.equal(count(),feeds.length);
 at('2026-12-30T01:00:00Z');g.tick();g.tick();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(count(),feeds.length*2);
 at('2026-12-31T01:00:00Z');texts.agatha='';await g.refresh();
 assert.ok(g.view().rows.find(x=>x.apply?.endsWith('/jobs')).stale);
 assert.equal(g.view().sources.find(x=>x.key==='agatha').success,'2026-12-30 09:00');
 at('2026-12-31T01:05:00Z');texts.agatha=sample.agatha.replace('256,000','200,000');await g.refresh();
 assert.equal(g.view().rows.find(x=>x.kind==='资质待核实').change,'规则有变');
 at('2027-01-22T16:01:00Z');assert.ok(!g.view().rows.find(r=>r.kind==='社区活动'));
});
test('进度跨重启保存，约束金额与通过数量，活动积分不作为现金',async t=>{
 const {g,dir}=setup(t);await g.refresh();
 const id=g.view().rows.find(x=>x.kind==='社区活动').id;
 assert.match(g.record({...stats,id}),/现金/);
 const v={...stats,title:'代码众测 第 1 批',platform:'人工核实'};
 for(const patch of [{accepted:6},{pass:101},{hours:-1},{price:1.001}])assert.ok(g.record({...v,...patch}));
 assert.equal(g.record(v),undefined);assert.match(g.record(v),/更新/);
 assert.match(g.record({...v,rev:1}),/已登记/);
 assert.equal(create(dir).view().rows.find(x=>x.record).record.cash,90);
 assert.deepEqual(fs.readdirSync(dir),['personal.json']);
});
