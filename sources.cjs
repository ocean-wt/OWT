'use strict';
const {createHash}=require('node:crypto');
const date=(offset=0,now=Date.now())=>new Date(now+28800000+offset*86400000).toISOString().slice(0,10);
const stamp=(now=Date.now())=>new Date(now+28800000).toISOString().slice(0,16).replace('T',' ');
const keywords=[
 ['智能体','智能问数','大模型应用','流程自动化','AI助手'],
 ['数据治理','知识库','数据清洗','数据质量','数据中台','数据标准','电量核对','数据采集与分析'],
 ['大模型评测','人工智能测评','数据安全评估','数据合规','大模型安全','模型评估'],
 ['智能客服','智能外呼','智能营销','智能坐席','语音客服','智能话务'],
 ['原创内容','原创稿件','内容策划','原创作品','文案策划','内容创作'],
 ['生成式引擎优化','AI搜索优化','AI搜索可见性','生成式搜索优化','GEO优化'],
 ['算力服务器','私有化部署','一体机部署','大模型一体机','推理服务器','算力中心','智能算力'],
 ['行业大模型','业务管理系统','数据分析平台','智能排产','智能导诊','教学平台','供应链管理','库存管理','能源管理平台','能耗监测','Copilot'],
 ['数字人','视频制作','多模态','宣传片制作','短视频','视频生成','虚拟主播']
];
const peers=[
 ['Dify','langgenius/dify',0,'应用编排与工作流','将重复录入改成带异常复核和导出的流程。'],
 ['RAGFlow','infiniflow/ragflow',1,'文档解析与知识检索','用合同和表格测来源页码、数字和单位能否对上。'],
 ['Langfuse','langfuse/langfuse',2,'模型调用追踪与评估','用真实业务中的错答、漏答和引用错误设计验收题。'],
 ['Chatwoot','chatwoot/chatwoot',3,'跨渠道客服与坐席协作','演示一张退款争议工单如何带明细转给人工。'],
 ['Ollama','ollama/ollama',6,'本地模型运行','用脱敏报表实测内网响应时间和机器成本。']
].map(([name,repo,dir,focus,idea])=>({name,repo,dir,focus,idea}));
for(const repo of (process.env.OWT_COMPETITORS||'').split(',').map(s=>s.trim()).slice(0,15)){
 if(/^[\w-]+\/[\w.-]+$/.test(repo)&&!repo.endsWith('/..')&&!repo.endsWith('/.')&&!peers.some(p=>p.repo.toLowerCase()===repo.toLowerCase()))peers.push({name:repo,repo,dir:7,focus:'自选竞品 · GitHub 正式发布',idea:'对照客户原话，核实新版本是否解决了同类需求。'});
}
const id=url=>createHash('sha256').update(url).digest('hex').slice(0,20);
const clean=s=>s.replace(/<[^>]*>/g,'').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,'&').replace(/&quot;/gi,'"').replace(/\s+/g,' ').trim();
function classify(title){
 const norm=title.replace(/\s+/g,'').toLowerCase();
 const tags=keywords.map((group,i)=>({i,word:group.find(k=>norm.includes(k.toLowerCase()))})).filter(t=>t.word);
 return {tags,energy:/能耗|电力|能源|电网|售电|用电|电价|能效|碳排放|储能|电量|发电|光伏/.test(title)};
}
function parseBids(html,search){
 const rows=[];let valid=0;
 for(const [block] of html.matchAll(/<li\b[^>]*>[\s\S]*?<\/li>/gi)){
  const a=block.match(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
  if(!a)continue;
  const url=new URL(a[1],'https://www.ccgp.gov.cn/cggg/dfgg/jzxcs/').href.replace(/^http:/,'https:');
  if(!/^https:\/\/www\.ccgp\.gov\.cn\/cggg\/(?:zy|df)gg\/(?:gkzb|jzxcs)\/\d+\/t\d+_\d+\.htm$/.test(url))continue;
  const title=clean(a[2]),text=clean(block.slice(block.indexOf(a[0])+a[0].length));
  const published=text.match(/(\d{4}[.-]\d\d[.-]\d\d) \d\d:\d\d/)?.[1].replaceAll('.','-');
  if(!published)continue;
  valid++;
  const match=classify(title);
  if(!match.tags.length||/中标公告|成交公告|终止公告|废标公告|结果公告|更正公告|暂停公告/.test(title))continue;
  const buyer=text.match(/采购人[：:]\s*([^|]+)/)?.[1].trim()||'';
  const region=(search?text.split('|')[3]:text.match(/地域：\s*(\S+)/)?.[1])?.trim()||'';
  rows.push({id:id(url),url,title,published,buyer,region,...match});
 }
 if(!valid&&!(search&&/共找到\s*0\s*条内容/.test(clean(html))))throw Error('未识别公告列表');
 return {rows,valid};
}
function requirements(html){
 const text=clean(html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ');
 const section=text.split(/采购需求\s*[：:]/)[1]?.split(/合同履[约行]|二、申请人|申请人的资格|合同执行/)[0]||'';
 const scope=section.replace(/^.*?(?:简要规格描述或项目基本概况介绍、用途|项目基本概况)\s*[：:]/,'').split(/说明\s*[：:]/)[0].trim();
 const compact=text.replace(/\s/g,'');
 const noSub=/不(?:允许|接受|得|准)(?:合同|项目|进行|将.*?项目)?分包|禁止(?:合同)?分包|不得转包[、或和]分包/.test(compact);
 const noJoint=/不(?:允许|接受|支持)联合体|[（(]否[）)]接受联合体|[（(]不接受[）)]联合体/.test(compact);
 return {scope:scope.slice(0,340),noSub,noJoint};
}
function details(html){
 const cells=Array.from(html.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi),m=>clean(m[1]));
 const get=re=>{const i=cells.findIndex(c=>re.test(c));return i<0?'':cells[i+1]||''};
 if(!cells.includes('采购项目名称'))throw Error('未识别公告详情');
 const amount=get(/^预算金额$/).replace(/[,，\s]/g,'').match(/^[¥￥]?(\d+(?:\.\d+)?)(万?)元/);
 const budget=amount&&Number(amount[1])>0?Math.round(Number(amount[1])*(amount[2]?1e4:1)*100)/100:null;
 const text=clean(html);
 const when=/(\d{4})[年-](\d{1,2})[月-](\d{1,2})日?\s*(\d{1,2})[:：时](\d{1,2})/;
 const raw=text.match(/(?:提交投标文件截止时间|响应文件提交截止时间|截止时间)[：: ]+(\d{4}[年-][^，。]{8,30})/)?.[1];
 const deadline=(raw||get(/^响应文件递交截止时间$|^响应文件提交截止时间$|^投标截止时间$/)).match(when);
 const m=deadline||get(/^开标时间$|^响应文件开启时间$/).match(when);
 const time=m?m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0')+' '+m[4].padStart(2,'0')+':'+m[5].padStart(2,'0'):'';
 return {budget,time,kind:deadline?'提交截止':time?'开标或开启':'待核实',...requirements(html)};
}
function feeds(){
 const terms=[...keywords.map(k=>k[0]),'供应链管理','知识库','视频制作','数据安全评估','业务管理系统','教学平台','智能导诊','智能排产'];
 return [...terms.map(kw=>{
  const params=new URLSearchParams({searchtype:1,page_index:1,bidSort:0,buyerName:'',projectId:'',pinMu:0,bidType:1,dbselect:'bidx',kw,start_time:date(-29).replaceAll('-',':'),end_time:date().replaceAll('-',':'),timeType:3,displayZone:'',zoneId:'',pppStatus:0,agentName:''});
  return {name:kw,url:'https://search.ccgp.gov.cn/bxsearch?'+params,type:'search'};
 }),{name:'地方竞争性磋商',url:'https://www.ccgp.gov.cn/cggg/dfgg/jzxcs/',type:'list'},
 {name:'国家能源局',url:'https://www.nea.gov.cn/',type:'news'},
 ...peers.map(p=>({name:p.name,url:`https://api.github.com/repos/${p.repo}/releases?per_page=5`,type:'releases',repo:p.repo}))];
}
async function readWeb(url){
 const res=await fetch(url,{signal:AbortSignal.timeout(9500),redirect:'error',headers:{'User-Agent':'OWT/1.0 (local market research)'}});
 if(!res.ok)throw Error('HTTP '+res.status);
 let n=0;const chunks=[];
 for await(const b of res.body){n+=b.length;if(n>3500000)throw Error('页面过大');chunks.push(b)}
 return new TextDecoder('utf8',{fatal:true}).decode(Buffer.concat(chunks));
}
function parse(feed,html){
 if(feed.type==='news'){
  const rows=new Map();
  for(const [,d,path,title] of html.matchAll(/<a\b[^>]*href=["'](?:https?:\/\/www\.nea\.gov\.cn\/)?(\d{8})\/([a-f0-9]+\/c\.html)["'][^>]*>([\s\S]*?)<\/a>/gi)){
   const url=feed.url+d+'/'+path,t=clean(title);
   if(t.length>8)rows.set(url,{url,title:t,published:d.slice(0,4)+'-'+d.slice(4,6)+'-'+d.slice(6)});
  }
  if(!rows.size)throw Error('未识别行业动态');
  return {rows:[...rows.values()],valid:rows.size};
 }
 if(feed.type==='releases'){
  const rows=JSON.parse(html).filter(r=>!r.prerelease&&!r.draft&&r.published_at&&r.html_url.startsWith('https://github.com/'+feed.repo+'/releases/')).map(r=>({
   url:r.html_url,title:r.tag_name,published:date(0,Date.parse(r.published_at)),
   note:(r.body||'').split(/\r?\n/).map(line=>line.replace(/https?:\/\/\S+|[#*`]/g,'').replace(/^\s*[-+]\s*/,'').trim()).find(t=>t.length>28&&!t.startsWith('!['))?.slice(0,155)||''
  }));
  if(!rows.length)throw Error('未读到正式版本');
  return {rows,valid:rows.length};
 }
 return parseBids(html,feed.type==='search');
}
module.exports={date,stamp,peers,keywords,feeds,parse,readWeb,details,classify};
