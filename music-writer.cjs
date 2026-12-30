'use strict';
const fs=require('node:fs');
const modelPath=require('node:path').join(process.env.OWT_MODEL_DIR||'D:/OWT/models','Qwen2.5-0.5B-Instruct-Q4_K_M.gguf');
const {settings,genres,units}=require('./music-language.cjs');
async function write(input){
 const idea=typeof input==='string'?input:input.idea;
 const {language,genre}=settings(input);
 const chosen=genres[genre];
 if(!fs.existsSync(modelPath))throw Error('找不到本机 Qwen 文字模型');
 const {getLlama,LlamaChatSession}=await import('node-llama-cpp');
 const llama=await getLlama({gpu:false,build:'never'});
 const model=await llama.loadModel({modelPath});
 const context=await model.createContext({contextSize:1536,threads:3});
 if(input.full&&language==='zh'){
  const session=new LlamaChatSession({contextSequence:context.getSequence(),systemPrompt:'你是中文作词人。用生活细节写原创歌词，避免套话。每句七至九个汉字，不要标点，不模仿已有作品。'});
  const counts=[8,2,6,8,2,4,2,2];
  const grammar=await llama.createGrammar({grammar:'root ::= '+counts.map(n=>'line{'+n+'}').join(' ')+'\nline ::= [一-龥]{7,9} "\\n"'});
  const text=await session.prompt('故事：'+idea+'。共34行。依次写主歌八行交代场景，预副歌两行，副歌六行点题，第二主歌八行推进事件，预副歌两行，桥段四行反转，最后副歌变化两行，尾声两行。只输出歌词，每行一句。',{grammar,maxTokens:850,temperature:.82,repeatPenalty:{penalty:1.15,lastTokens:110}});
  const lines=text.trim().split('\n').map(s=>s.trim());
  if(lines.length!==34||new Set(lines).size<28||lines.some(s=>!/^[一-龥]{7,9}$/.test(s)))throw Error('歌词不完整或重复过多');
  const [verse,pre,chorus,next,rise,bridge,lift,outro]=counts.map(n=>lines.splice(0,n).join('|'));
  const {structure}=require('./music-stories.cjs');
  return {lyrics:structure(verse,pre,chorus,next,rise,bridge,lift,outro)};
 }
 if(language!=='zh'){
  const korean=language==='ko';
  const session=new LlamaChatSession({contextSequence:context.getSequence(),systemPrompt:korean?
   '당신은 한국어 작사가입니다. 순수 창작 가사를 한글로 쓰세요. 짧고 구체적인 이미지를 사용하세요.':
   'Write fresh original English song lyrics with concrete imagery. Do not copy any existing song.'});
  const grammar=await llama.createGrammar({grammar:[
   'root ::= "Title: " title "\\nVerse:\\n" line line line line "Chorus:\\n" line line line line',
   ...(korean?['title ::= syllable{2,9}','syllable ::= [가-힣]','line ::= syllable (" "? syllable){4,11} "\\n"']:
    ['title ::= word (" " word){0,2}','word ::= [a-zA-Z]{1,12}','line ::= word (" " word){3,7} "\\n"'])
  ].join('\n')});
  const prompt=(korean?'제목 한 줄, 1절 네 줄, 후렴 네 줄을 쓰세요. 한 줄은 한글 5~12음절입니다.':
   'Write a short title, four verse lines and four chorus lines, each line on its own. Use 4 to 8 words per lyric line.')+
   '\nGenre: '+genre+'\nWrite only about this scene: '+idea;
  for(let attempt=0;attempt<2;attempt++){
   if(attempt)session.resetChatHistory();
   const text=await session.prompt(prompt,{grammar,maxTokens:400,temperature:attempt?.75:.64,repeatPenalty:{penalty:1.08,lastTokens:90}});
   const [heading,,...body]=text.trim().split('\n').map(s=>s.trim());
   const title=heading.slice(7),lines=body.filter(line=>line!=='Chorus:');
   if(!title||/^(title|제목)$/i.test(title)||lines.length!==8||new Set(lines).size<5||lines.some(x=>!units(x,language).length||/^(verse|chorus)\b/i.test(x)))continue;
   return {title,lines,bpm:chosen.bpm,style:chosen.label,language,genre};
  }
  throw Error('歌词不完整或重复过多');
 }
 const session=new LlamaChatSession({contextSequence:context.getSequence(),systemPrompt:'你是作词人。用简洁的普通话写原创短歌，意象具体，韵脚自然，避免套话。'});
 const grammar=await llama.createGrammar({grammar:[
 'root ::= "风格：" ("温暖" | "轻快" | "梦幻" | "安静") "电子流行" "\\n速度：" ("84" | "96" | "108") "\\n歌名：" han{2,8} "\\n主歌：\\n" line line line line "副歌：\\n" line line line line',
 'han ::= [一-龥]',
 'line ::= han{5,9} "\\n"'
 ].join('\n')});
 const text=await session.prompt('按创意写一首全新中文歌。先选编曲气质、每分钟拍数和歌名，再写主歌和副歌各四行。每行七到八个字。创意：'+chosen.label+'，'+idea,{grammar,maxTokens:350,temperature:.82,repeatPenalty:{penalty:1.18,lastTokens:100}});
 const [style,bpm,name,,...body]=text.trim().split('\n');
 const lines=body.filter(s=>/^[一-龥]{5,9}$/.test(s));
 if(lines.length!==8||new Set(lines).size<5)throw Error('歌词不完整或重复过多，请换个主题重试');
 return {title:name.slice(3),bpm:genre==='pop'?Number(bpm.slice(3)):chosen.bpm,style:genre==='pop'?style.slice(3):chosen.label,lines,language,genre};
}
write(JSON.parse(fs.readFileSync(process.argv[2],'utf8'))).then(x=>{
 fs.writeFileSync(process.argv[3],JSON.stringify(x));process.exit(0);
}).catch(e=>{console.error(e.message);process.exit(1)});
