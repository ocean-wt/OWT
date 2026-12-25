const dirs=['Agent 落地实施','数据治理与知识库','AI 评测与安全合规','销售与客服自动化','内容反同质化','AI 搜索可见性 · GEO','设备与私有化部署','垂直 SaaS / Copilot','多模态内容生产'];
function parseCSV(text){
 const rows=[];let row=[],cell='',quoted=false;
 for(let i=0;i<=text.length;i++){let c=text[i]??'\n';if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++}else quoted=!quoted}
 else if(!quoted&&(c===','||c==='\n')){row.push(cell.trim());cell='';if(c==='\n'){if(row.some(Boolean))rows.push(row);row=[]}}else if(c!=='\r')cell+=c}
 if(quoted)throw Error('CSV 引号未闭合');return rows
}
function csvRows(text,invalid){
 invalid.length=0;if(!text)return [];
 const rows=parseCSV(text),head=rows.shift()||[],seen=new Set();
 for(const k of ['访谈日期','客户代号','实收元','直接支出元','本人总工时'])if(!head.includes(k))throw Error('跟踪表缺少列 '+k);
 return rows.flatMap((arr,i)=>{try{
 const get=k=>arr[head.indexOf(k)]||'',num=k=>{const x=Number(get(k).replace(/[¥￥,]/g,''));if(!Number.isFinite(x)||x<0||x>1e9)throw Error(k+'无效');return x};
 const date=k=>{let d=get(k);if(!d&&k==='下次跟进日期')return '';const m=d.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);if(m){d=m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0');if(Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d)return d}throw Error(k+'无效')};
 if(arr.length!==head.length||!get('客户代号'))throw Error('列数或客户代号不完整');
 const dir=get('业务方向')?dirs.indexOf(get('业务方向')):1;if(dir<0)throw Error('业务方向与设置中名称不符');
 const cash=num('实收元'),again=num('第二次实收元'),quote=num('报价元'),refund=num('退款元');
 if(refund>cash+again)throw Error('退款超过收款');
 const key=JSON.stringify(arr);if(seen.has(key))throw Error('完全重复，已跳过');seen.add(key);
 return [{id:'csv'+i,name:get('客户代号'),dir,day:date('访谈日期'),follow:date('下次跟进日期'),cash,again,quote,refund,hours:num('本人总工时'),cost:num('直接支出元'),sample:!!get('样本和授权范围'),stage:get('拒绝原因')?5:quote||cash||again?3:get('样本和授权范围')?2:1,next:get('下一步'),channel:get('渠道'),note:[get('上月返工实例'),get('验收条件'),get('拒绝原因')].filter(Boolean).join(' · ')}]
 }catch(e){invalid.push('记录 '+(i+1)+' · '+e.message);return []}})
}
if(typeof module!=='undefined') module.exports={dirs,csvRows};
