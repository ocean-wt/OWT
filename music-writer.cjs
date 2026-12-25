'use strict';
const fs=require('node:fs');
const modelPath=require('node:path').join(process.env.OWT_MODEL_DIR||'D:/OWT/models','Qwen2.5-0.5B-Instruct-Q4_K_M.gguf');
async function write(idea){
 if(!fs.existsSync(modelPath))throw Error('找不到本机 Qwen 文字模型');
 const {getLlama,LlamaChatSession}=await import('node-llama-cpp');
 const llama=await getLlama({gpu:false,build:'never'});
 const model=await llama.loadModel({modelPath});
 const context=await model.createContext({contextSize:1536,threads:3});
 const session=new LlamaChatSession({contextSequence:context.getSequence(),systemPrompt:'你是作词人。用简洁的普通话写原创短歌，意象具体，韵脚自然，避免套话。'});
 const grammar=await llama.createGrammar({grammar:[
 'root ::= "风格：" ("温暖" | "轻快" | "梦幻" | "安静") "电子流行" "\\n速度：" ("84" | "96" | "108") "\\n歌名：" han{2,8} "\\n主歌：\\n" line line line line "副歌：\\n" line line line line',
 'han ::= [一-龥]',
 'line ::= han{5,9} "\\n"'
 ].join('\n')});
 const text=await session.prompt('按创意写一首全新中文歌。先选编曲气质、每分钟拍数和歌名，再写主歌和副歌各四行。每行七到八个字。创意：'+idea,{grammar,maxTokens:350,temperature:.82,repeatPenalty:{penalty:1.18,lastTokens:100}});
 const [style,bpm,name,,...body]=text.trim().split('\n');
 const lines=body.filter(s=>/^[一-龥]{5,9}$/.test(s));
 if(lines.length!==8||new Set(lines).size<5)throw Error('歌词不完整或重复过多，请换个主题重试');
 return {title:name.slice(3),bpm:Number(bpm.slice(3)),style:style.slice(3),lines};
}
write(JSON.parse(fs.readFileSync(process.argv[2],'utf8'))).then(x=>{
 fs.writeFileSync(process.argv[3],JSON.stringify(x));process.exit(0);
}).catch(e=>{console.error(e.message);process.exit(1)});
