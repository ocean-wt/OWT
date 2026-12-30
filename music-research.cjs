'use strict';
const {date}=require('./sources.cjs');
const {arrange}=require('./music-stories.cjs');
const rules=[
 ['想念',/想你|想他|想她|想念|思念|怀念|想起|回忆|忘不掉|惦记|记得|忘记|miss you|memories|그리워/i],
 ['季节',/春天|夏天|秋天|冬天|初雪|雨|下雪|的雪|的冬|夏夜|季节|季候风|晴天|阴天|\b(summer|rain|snow|winter)\b|겨울|여름/i],
 ['夜路',/夜路|夜晚|深夜|夜曲|晚安|凌晨|失眠|路灯|末班车|街角|晚风|黄昏|午夜|夏夜|\b(night|midnight)\b|밤길/i],
 ['回家',/回家|故乡|返乡|归途|归乡|家乡|远方|归来|家门|乡愁|\bhome(sick)?\b|고향/i],
 ['告白',/喜欢|告白|表白|恋爱|恋人|情歌|心动|爱你|爱我|爱情|暧昧|暗恋|在一起|\bin love\b|사랑해/i],
 ['告别',/再见|离开|分手|告别|离去|互删|走以后|放手|别离|散场|放下|失去|\b(goodbye|letting go)\b|이별/i]
];
const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/\s+/gu,'').trim();
// One last successful snapshot per Shanghai day. Keep platform IDs, never audio or lyrics.
function history(last,today){
 const days=(last?.history||[]).filter(x=>x.day>=date(-7)&&x.day<today);
 const day=last?.at?.slice(0,10);
 if(day&&day<today&&day>=date(-7)&&last.rows?.length&&!last.manual&&!days.some(x=>x.day===day)){
  days.push({day,ids:last.rows.map(t=>t.id)});
 }
 return days.slice(-7);
}
function research(sources){
 const groups=new Map(),rising=[],matches=rules.map(([name])=>({name,hits:0,evidence:[],titles:new Set(),share:0}));
 let sample=0;
 for(const {key,name,chart} of sources){
  const {rows,manual}=chart;
  sample+=rows.length;
  const previous=chart.history?.find(x=>x.day===date(-1));
  const old=new Map(previous?.ids.map((id,i)=>[id,i+1]));
  const days=new Map();
  for(const snapshot of chart.history||[])for(const id of snapshot.ids)days.set(id,(days.get(id)||0)+1);
  const seen=new Set(),counts=rules.map(()=>[]);
  for(const [index,t] of rows.entries()){
   const title=norm(t.title),rank=index+1;
   const prev=t.previous??old.get(t.id);
   if(!manual&&prev>rank)rising.push({title:t.title,artist:t.artist,key,name,rank,prev,from:t.previous?'上期':previous.day,seen:1+(days.get(t.id)||0),days:1+(chart.history?.length||0)});
   if(t.artist&&norm(t.artist)){
    const id=JSON.stringify([title,norm(t.artist)]);
    if(!groups.has(id))groups.set(id,{title:t.title,artist:t.artist,places:[]});
    const group=groups.get(id);
    if(!group.places.some(p=>p.key===key))group.places.push({key,name,rank,manual});
   }
   if(seen.has(title))continue;
   seen.add(title);
   rules.forEach(([,pattern],i)=>{
    if(pattern.test(t.title)){
     const m=matches[i];
     m.hits++;m.titles.add(title);counts[i].push(t.title);
    }
   });
  }
  for(const [i,titles] of counts.entries())if(titles.length){
   const m=matches[i],n=titles.length;
   m.evidence.push({key,name,n,total:seen.size,manual,examples:titles.slice(0,2)});
   m.share+=n/seen.size;
  }
 }
 const themes=matches.map(({titles,share,evidence,...x})=>({...x,evidence,distinct:titles.size,
  percent:sources.length?Math.round(share*1000/sources.length)/10:0,
  supported:evidence.length>=2&&titles.size>=2
 })).sort((a,b)=>Number(b.supported)-Number(a.supported)||b.evidence.length-a.evidence.length||b.percent-a.percent||b.distinct-a.distinct);
 const shared=[...groups.values()].filter(g=>g.places.length>1);
 const best=g=>Math.min(...g.places.map(x=>x.rank));
 shared.sort((a,b)=>b.places.length-a.places.length||best(a)-best(b));
 rising.sort((a,b)=>(b.prev-b.rank)-(a.prev-a.rank)||a.rank-b.rank);
 return {sample,themes,shared:shared.slice(0,5),rising:rising.slice(0,5),sourceCount:sources.length};
}
// Editorial seeds are independent of the charts. Only a theme key selects a story.
const stories={
 想念:[
  ['两人份的刻度','独居的人第一次把米量对了，却在饭熟时摆出两双筷子。','一个人做晚饭的人','groove',
   '量杯停在一人份|米粒贴着旧刻痕|电锅跳了一声响|我又摆好两双筷','我学会了少煮饭|还没学会少等人|把多的筷子放回去|听见抽屉轻轻问'],
  ['倒带到笑声','修复一段家庭录音，最舍不得剪掉的是开唱前的笑场。','整理家庭录像的人','ballad',
   '磁带转过半圈沙|有人试着喊我名|拍子还差那么点|你先笑得唱不成','把笑声留在歌前面|别剪掉那几秒钟|那时谁也没唱准|却把整间屋唱暖']
 ],
 季节:[
  ['一楼先开花','同一栋楼从一层到顶层接力报春，最后一个收到春天的人是夜班保安。','通勤路上看城市的人','pop',
   '一楼窗前冒新芽|三楼晾出碎花裙|五楼传来开窗声|门岗刚刚换了班','春天一层一层上楼|也给门口留一朵|天亮我才下了班|正好接它回家去'],
  ['晾在屋里的夏天','连雨天把家变成晾衣场，孩子在床单之间找回海边。','雨天窝在家里的年轻家庭','dance',
   '阳台装不下阵雨|白床单横过客厅|你把沙发当小岛|我在门口学潮汐','把夏天晾在屋里|电扇吹出一片海|外面还有几场雨|我们就多浪几拍']
 ],
 夜路:[
  ['绿灯借我十秒','夜班骑手停下来扶正倒在路口的小树苗，第一次主动错过绿灯。','夜班通勤和骑行的人','groove',
   '车轮碾过一条光|绿灯只剩十秒钟|路边小树歪着头|我把车停在风中','今晚不追这盏绿灯|把一点时间还给风|等它重新站稳了|我再慢慢往前冲'],
  ['月亮值早班','清晨收摊的人和刚出摊的人交换一杯豆浆。','凌晨还在工作的听众','ballad',
   '折起最后一张桌|隔壁蒸笼刚冒烟|你递给我热豆浆|我替你把招牌悬','月亮今天值早班|陪我收完这条街|我的晚安刚说完|你的早安就来了']
 ],
 回家:[
  ['钥匙不必转两圈','一把换过锁的旧钥匙一直留在钥匙串上，摇一下就有人开门。','回老家过周末的人','ballad',
   '老门换了新锁眼|旧钥匙还挂腰间|还没按响那门铃|屋里拖鞋跑得快','钥匙叮当响两声|家就先开了门|哪怕旧锁不认我|还有人认得脚步声'],
  ['饭桌往左挪','多年来第一次全家到齐，所有人默契地为折叠桌让出位置。','异地生活的家庭','pop',
   '折叠桌从床下醒|墙边添了两把椅|我把行李塞门后|你给小碗烫热水','饭桌再往左挪一点|好让笑声坐中间|这些年走过的远路|都能围成一个圈']
 ],
 告白:[
  ['多绕一排书架','两个人在图书馆闭馆前反复经过同一排书，最后交换了书签。','校园生活短视频观众','pop',
   '闭馆铃声响过啦|书还停在第一页|我绕到地图那边|你也走回这条街','多绕一排书架吧|等我把话说完呀|你把书签递给我|上面写着星期八'],
  ['留一格给明天','拍立得只剩一张相纸，两人决定留到下次见面。','约会日常短视频观众','groove',
   '相机还剩一张纸|晚霞正好落肩头|你却把镜头盖上|把手伸进我衣袖','留一格给明天吧|今天已经够好看|等到下次再碰面|把这句话拍下来']
 ],
 告别:[
  ['退还半张地图','合租结束后把一起标注的街区地图沿河剪开，各自找新路。','刚毕业搬家的人','groove',
   '红笔圈过早餐铺|蓝线通往洗衣房|我沿小河剪一刀|把东岸交你收藏','一人半张旧地图|剩下半张自己画|再走不熟悉的路|也有地方种朵花'],
  ['把闹钟还给周末','分手后取消替对方设置的早班提醒，第一次睡到自然醒。','周末独处的听众','ballad',
   '六点一刻的铃声|替你赶过多少车|手指轻轻往左划|早晨忽然空出来','把闹钟还给周末|把早晨还给我|窗帘漏进来的光|今天不用叫醒谁']
 ]
};
const format={
 groove:['轻摇 R&B',92,'Mandarin R&B, syncopated electric piano, brushed drums, close vocal'],
 ballad:['抒情钢琴',84,'Mandarin piano ballad, felt piano, soft cello, intimate vocal'],
 pop:['电子流行',96,'Mandarin synth pop, bright keys, tight kick, clear lead vocal'],
 dance:['合成器舞曲',110,'Mandarin dance pop, pulsing synth bass, crisp claps, layered chorus']
};
function composition(seed){
 const [title,,,,verse,chorus]=seed;
 const genre=seed[3],[,bpm,style]=format[genre];
 const prompt=style+', '+bpm+' BPM, 4/4, full song 2:30–4:00, two contrasting verses, lift into each chorus, stripped bridge, layered final chorus, clean ending';
 return {lyrics:arrange(title,verse,chorus),prompt};
}
function expand(t){
 const seed=stories[t.pitch?.theme]?.find(x=>x[0]===t.pitch.title);
 if(!seed||t.versions.length||t.archived||t.approval||t.editedAt||t.originalDraft)return false;
 const old=['[Verse]',...seed[4].split('|'),'[Chorus]',...seed[5].split('|')].join('\n');
 if(t.lyrics!==old)return false;
 t.originalDraft={lyrics:t.lyrics,prompt:t.prompt};
 Object.assign(t,composition(seed),{editedAt:Date.now()});return true;
}
function proposals(db,explore=false){
 const signals=explore?Object.keys(stories).map(name=>({name,evidence:[],distinct:0,supported:true})):db.market.themes||[];
 const used=new Set(),taken=new Set();
 for(const t of [...db.tracks,...(db.studies||[])]){
  used.add(norm(t.title));if(t.pitch)used.add(norm(t.pitch.title));
  for(const line of (t.lyrics||'').split('\n'))taken.add(norm(line));
 }
 for(const chart of Object.values(db.market))if(Array.isArray(chart?.rows))for(const r of chart.rows)used.add(norm(r.title));
 const picks=[];
 for(const {name,distinct,evidence,supported} of signals){
  if(!supported||!stories[name])continue;
  const seed=stories[name].find(([title,,,,,hook])=>!used.has(norm(title))&&!taken.has(norm(hook.split('|')[0]))&&!used.has(norm(hook.split('|')[0])));
  if(!seed)continue;
  const [title,idea,audience,genre,,chorus]=seed;
  const [sound,bpm]=format[genre];
  const hook=chorus.split('|')[0];
  const goal='试听 15 秒后，五分钟内不看歌词能否复述“'+hook+'”？';
  const pitch={date:date(),theme:name,distinct,evidence,title,idea,audience,hook,goal,sound,bpm,genre};
  const {lyrics,prompt}=composition(seed);
  const reason=(explore?'自主选题 · '+name+'。':name+' · '+evidence.length+' 个榜单，'+distinct+' 个不同歌名。')+idea+' '+goal;
  picks.push({title,pitch,full:true,subject:name,genre,bpm,language:'zh',style:3,lyrics,prompt,reason});
 }
 const recent=db.tracks.slice(0,3).map(t=>t.pitch?.theme||t.subject);
 // Keep evidence order, but rotate away from topics already used in recent work.
 return picks.sort((a,b)=>Number(recent.includes(a.subject))-Number(recent.includes(b.subject))).slice(0,3);
}
module.exports={history,research,proposals,expand};
