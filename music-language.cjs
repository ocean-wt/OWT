'use strict';
const languages={
 zh:{label:'中文',hint:'每行 5–9 个汉字'},
 en:{label:'英语',hint:'每行 3–9 个英文单词'},
 ko:{label:'韩语',hint:'每行 5–12 个韩文音节'}
};
const genres={
 pop:{label:'电子流行',bpm:96},
 ballad:{label:'抒情钢琴',bpm:84},
 groove:{label:'轻摇 R&B',bpm:92},
 dance:{label:'合成器舞曲',bpm:110}
};
function settings({language='zh',genre='pop'}){
 if(typeof language!=='string'||!Object.hasOwn(languages,language)||typeof genre!=='string'||!Object.hasOwn(genres,genre))throw Error('请选择支持的语言和曲风');
 return {language,genre};
}
function units(line,language='zh',full=false){
 if(typeof line!=='string'||line.length>100)return [];
 if(full&&language==='zh')return /^[一-龥]{1,20}$/.test(line)?[...line]:[];
 if(language==='zh')return /^[一-龥]{5,9}$/.test(line)?[...line]:[];
 const words=line.normalize('NFC').replace(/[.,!?;:，。！？、…-]/g,' ').replace(/’/g,"'").trim().toLowerCase();
 if(language==='ko'){
  const syllables=words.replace(/\s/g,'');
  return (full?/^[가-힣]{1,20}$/:/^[가-힣]{5,12}$/).test(syllables)?[...syllables]:[];
 }
 const list=words.split(/\s+/);
 return list.length>=(full?1:3)&&list.length<=(full?16:9)&&list.every(w=>w.length<=20&&/^[a-z]+(?:'[a-z]+)*$/.test(w))?list:[];
}
let synth;
async function foreignVoice(lines,language,full=false){
 if(!lines.length)return new Map();
 if(!synth){
  const init=(await import('@echogarden/espeak-ng-emscripten')).default;
  const engine=await init();synth=new engine.eSpeakNGWorker();
 }
 const code=language==='ko'?'ko':'en-us';
 if(synth.samplerate!==22050||synth.set_voice(code,'')!==0)throw Error('无法载入'+languages[language].label+'发音');
 synth.rate=160;
 const tokens=new Set(lines.flatMap(line=>units(line,language,full)));
 const bank=new Map();
 for(const token of tokens){
  const chunks=[];let size=0;
  synth.synthesize(token,pcm=>{chunks.push(pcm);size+=pcm.length;return 0});
  const signal=new Float32Array(size);let offset=0;
  for(const pcm of chunks){signal.set(pcm,offset);offset+=pcm.length}
  bank.set(token,signal);
 }
 return bank;
}
module.exports={languages,genres,settings,units,foreignVoice};
