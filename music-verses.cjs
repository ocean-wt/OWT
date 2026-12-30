'use strict';
// Original, parallel phrase groups. Keep each little scene together across section changes.
const {structure}=require('./music-stories.cjs');
const scenes=[
 ['夜路','修车摊','Bike Shop','자전거 가게',
 '桥下的修车摊|还亮着一盏白灯|师傅把车轮倒转|像在给时间上弦',
 'Under the bridge a bicycle shop|Keeps a white bulb burning|A man spins a wheel backwards|Winding up the hour',
 '다리 밑 자전거 가게|하얀 등이 켜져 있어|거꾸로 도는 바퀴가|시간의 태엽을 감아'],
 ['回家','渡口','Ferry Steps','나루터',
 '渡口的木头长椅|晒干了昨夜的浪|对岸有个小孩子|挥着一件黄衬衫',
 'On the wooden ferry steps|Last night’s tide is drying|A kid across the water|Waves a yellow shirt',
 '나루터 나무 의자에|어젯밤 파도가 말라|건너편 작은 아이가|노란 옷을 흔들어'],
 ['告别','旧影院','Picture House','옛 극장',
 '最后一场电影散了|银幕卷回天花板|有人扫起满地星星|倒进蓝色垃圾筐',
 'The last show lets out|The screen rolls out of sight|Someone sweeps a floor of stars|Into a blue plastic bin',
 '끝난 영화의 자막이|천장 위로 사라져|바닥에 쏟아진 별을|파란 통에 쓸어 담아'],
 ['告白','面包房','Bakery','빵집',
 '面包房的玻璃窗|被热气画成白墙|我用指尖挖个洞|看见你也在张望',
 'Steam paints the bakery window|A wall of milky white|I draw a little circle|Your eye meets mine inside',
 '빵집 유리창에 서린|김이 하얀 벽이 돼|작은 동그라미 너머|너도 나를 보고 있어'],
 ['季节','屋顶','Rooftop','옥상',
 '屋顶铺开一排床单|风把蓝天切成方块|猫从阴影里穿过|背上落了一片白',
 'Sheets across the rooftop|Cut the sky in squares|A cat slips through the shadows|Wearing a patch of white',
 '옥상에 널린 이불이|하늘을 네모로 잘라|그늘을 지나는 고양이|등에 흰빛이 앉아'],
 ['想念','旧琴行','Piano Store','악기점',
 '琴行在换招牌|梯子靠着旧橱窗|有人试了两个音|第三个一直没响',
 'New letters for the piano store|A ladder by the glass|Somebody tries two notes|The third one never comes',
 '간판을 바꾸는 악기점|창에 기댄 사다리|누군가 두 음을 치고|세 번째는 비워 둬'],
 ['成长','运动场','Running Track','운동장',
 '跑道刚刷过白漆|球门还歪向一旁|没人发令的比赛|影子比我跑得快',
 'Fresh paint on the running track|One goal leans to the right|Nobody fires the starting gun|My shadow takes the lead',
 '하얗게 칠한 달리기 선|기울어진 골대 하나|출발 신호도 없는데|그림자가 앞서가'],
 ['相遇','洗衣店','Laundromat','빨래방',
 '洗衣店的圆窗里|红围巾追着白衬衣|两把椅子隔得远|都朝着同一场戏',
 'Through the round glass doors|Red wool chases cotton|Two chairs sit far apart|Both watching the same show',
 '빨래방 둥근 창 안에|목도리가 셔츠를 쫓아|멀찍이 놓인 두 의자|같은 영화를 보네']
];
const keepsakes=[
 ['蓝邮票','Blue Stamp','파란 우표','口袋摸出一枚邮票|还没去过任何地方|边角起了一圈毛|海的颜色没变样','A stamp inside my pocket|Has never left this town|Its edges have gone soft|The sea is just as blue','주머니 속 우표 하나|여길 떠난 적 없어|가장자린 해져 가도|바다는 여전히 파래'],
 ['小铜铃','Little Bell','작은 종','钥匙圈上挂的铜铃|碰到纽扣轻轻响|那么细小的声音|竟然也会拐个弯','The bell beside my keys|Brushes a coat button|Such a little sound|Can turn a corner too','열쇠 옆에 달린 종이|단추 끝에 부딪혀|이렇게 작은 소리도|모퉁이를 돌아가'],
 ['纸飞机','Paper Plane','종이비행기','一张过期的收据|折成尖尖的机翼|背面还有半行字|写着欢迎再光临','An old receipt folds up|Into two pointed wings|Half a sentence underneath|Please come back again','기한이 지난 영수증|뾰족한 날개가 돼|뒷면에 남은 한마디|다시 찾아주세요'],
 ['半张相片','Half a Photo','반쪽 사진','相片只剩左半边|有人举起的手掌|像在接一场小雨|也像等谁来击掌','The left half of a photo|A hand held in the air|Catching drops of rain|Or waiting for a high five','왼쪽만 남은 사진에|누가 손을 들었어|빗방울을 받는 걸까|손뼉을 기다릴까'],
 ['绿纽扣','Green Button','초록 단추','掌心多出一粒绿扣|原来它也有年轮|线头打了两个结|一个紧来一个松','A green button in my hand|Has rings like a tree|Two knots in the thread|One tight and one loose','손바닥에 초록 단추|나이테가 보이네|실 끝에 맺힌 두 매듭|하나는 느슨해'],
 ['空信封','Empty Envelope','빈 봉투','信封背面没有落款|里面只装了一阵风|我把耳朵贴上去|听见很远的车声','No name on the envelope|Nothing inside but air|I hold it to my ear|Traffic from a distant street','이름도 없는 봉투엔|바람만 가득 들어|가만히 귀를 대보니|먼 길의 차 소리야'],
 ['旧怀表','Pocket Watch','회중시계','停在三点的旧怀表|比我更懂得偷懒|轻轻晃它也不走|倒把心跳晃乱了','My watch stopped at three|Better at resting than me|I shake it once for luck|My pulse skips instead','세 시에 멈춰 선 시계|나보다 잘 쉬는구나|한 번 흔들어 보니|내 맥박만 흔들려'],
 ['红铅笔','Red Pencil','빨간 연필','铅笔只剩一指长|还能写下几句话|我在指尖转了转|决定先画一扇窗','One last inch of pencil|Enough for a few words|I roll it in my fingers|And draw a window first','손가락만 한 연필로|몇 마디 쓸 수 있을까|손끝에서 돌리다가|창문부터 그려 봐']
];
const turns=[
 ['别急着把今天收好|我还有个小愿望','Don’t put today away|I have one more wish','오늘을 접어 두지 마|작은 소원이 있어'],
 ['我试着放慢脚步|让呼吸走在前头','I slow my footsteps down|Let my breath go first','걸음을 조금 늦춰|숨이 먼저 가도록'],
 ['人声退到很远|有句话慢慢浮上来','The voices drift away|One sentence floats back up','사람들 소리 멀어져|한마디가 떠올라'],
 ['我没看手里的电话|第一次听清了风','I leave my phone alone|And hear the wind in full','전화기는 내려놓고|바람을 끝까지 들어'],
 ['本来只想路过|却把沉默唱出声','I meant to pass straight through|But silence found a tune','그냥 지나치려다|침묵에 가락을 붙여'],
 ['把所有理由忘掉|数到三就开口','Forget the list of reasons|Count to three and speak','이유는 다 잊어버려|셋을 세고 말해 봐'],
 ['没有谁按下暂停|这一刻却那么长','Nobody pressed pause|How long a moment lasts','멈춘 사람도 없는데|이 순간은 참 길어'],
 ['肩上的包往下滑|我腾出一只手来','My bag slips down my shoulder|One hand is free at last','가방이 어깨를 미끄러져|한 손이 비었어']
];
const answers=[
 ['如果明天还会经过|让我认得这束光|它从很小的缝隙|一直照到我脸上','If I come this way tomorrow|Let me know this light|Through the smallest opening|It found my face tonight','내일 다시 지나가면|이 빛을 알아볼래|작은 틈을 지나와|내 얼굴에 닿은 빛'],
 ['我不再练习遗忘|也不问谁在远方|有些事轻轻放下|手心反而会发烫','I quit rehearsing how to forget|Whoever left can go|Some things warm your fingers|After you let go','잊는 연습은 그만해|먼 곳은 묻지 않아|가만히 내려놓으면|손끝이 더 따뜻해'],
 ['我给昨天留个座|也给今天挪个窝|一路背来的沉默|现在能坐下歇一歇','I save a seat for yesterday|And make some room for now|The silence on my shoulders|Can finally sit down','어제의 자리를 남겨|오늘도 곁에 앉아|등에 업은 침묵이|이제 좀 쉬어도 돼'],
 ['风把日历翻过去|没有问我要去哪|我把答案唱两遍|第二遍才像真话','The wind turns the page|Without asking where I’m bound|I sing my answer twice|It rings true the second time','바람이 달력을 넘겨|갈 곳은 묻지 않아|대답을 두 번 부르니|이제야 내 말 같아'],
 ['把没说完的那句话|留给下一次见面吧|哪怕只剩一个字|也能让春天发芽','Save the unfinished sentence|For the day we meet again|Even a single word|Can split a seed in rain','못다 한 말 한마디|다음 만남에 남겨|한 글자만 있어도|봄은 싹을 틔울 거야'],
 ['我把脚尖转个向|不照原来的路走|原来世界这么宽|就在转身的时候','I turn my shoes around|And miss my usual street|The world gets wider here|With just a turn of feet','신발 끝을 돌려 봐|늘 걷던 길을 비켜|돌아서는 그 순간|세상이 넓어지네'],
 ['有人在远处招手|我也跟着挥一挥|不是每一个问候|都得认出对方是谁','Somebody waves far away|I wave a little too|You can say hello|Before you know to whom','저 멀리 손을 흔들어|나도 따라 흔들어|서로 이름을 몰라도|인사는 할 수 있어'],
 ['我把今天寄给你|不写地址和日期|只要你也停一停|就能听见这首曲','I send today to you|No address and no date|If you stop a second|You’ll hear it on the way','오늘을 네게 보낼게|주소도 날짜도 없이|잠깐 멈춰 서 보면|이 노래가 들릴 거야']
];
const endings=[
 ['走出去又回过头|这次我笑出了声','I turn for one more look|This time I laugh out loud','걷다가 한 번 돌아봐|이번엔 웃음이 나'],
 ['天边亮起一条线|像谁画的下划线','A line across the sky|Underlines the day','하늘 끝에 선 하나|오늘에 밑줄을 그어'],
 ['对面传来一声好|我也轻轻答声好','A voice calls out hello|I send a quiet echo','건너에서 안녕 하면|나도 작게 안녕 해'],
 ['我给自己放半天假|从这一秒就开始','I take the afternoon off|Starting with this second','반나절은 쉬어 갈래|바로 지금부터야'],
 ['不必把故事讲完|我知道下一页在哪','No need to finish the story|I know the next page','끝까지 말하지 않아도|다음 장을 알고 있어'],
 ['让它在这里多停一会|等晚风把结尾吹散','Let it stay a little longer|Till the wind takes the ending','조금만 더 머물러|바람이 끝을 데려가'],
 ['我把袖口卷起来|继续往人群里走','I roll up my sleeves|And join the moving crowd','소매를 걷어 올리고|사람들 틈으로 걸어'],
 ['有些声音不用录下|我已经学会怎么唱','No need to press record|I know the tune by heart','녹음하지 않아도 돼|이미 부를 수 있어']
];
const frames=[
 ['','',''],['雨后','After Rain','비 온 뒤'],['星期天','Sunday','일요일'],['初雪','First Snow','첫눈 오는 날'],
 ['黄昏','At Dusk','해 질 무렵'],['风起时','In the Wind','바람 불 때'],['天亮前','Before Dawn','동트기 전'],['放假那天','Day Off','쉬는 날']
];
function verse(language,scene,object,n){
 const i=['zh','en','ko'].indexOf(language),a=scenes[scene],b=keepsakes[object],place=a[i+1],prop=b[i];
 const action=n%8;
 const frame=frames[Math.floor(n/8)%8][i];
 const title=[frame+place+'的'+prop,prop+' at the '+place+(frame?' · '+frame:''),(frame?frame+' ':'')+place+'의 '+prop][i];

 const hook=[frame+['留住','想起','带上','唱起','收好','捡起','记得','送你'][action]+prop,
  (frame?frame+', ':'')+['Keep','Remember','Carry','Sing about','Save','Pick up','Find','Take'][action]+(object===3?' that torn photo':' the '+prop.toLowerCase()),
  (frame?frame+' ':'')+prop+[' 남겨 줘',' 떠올려',' 챙겨 가',' 노래해',' 간직해',' 주워 봐',' 기억해',' 받아 줘'][action]][i];
 const reply=[
  ['车轮停了夜还在走','The wheel stops but the night rolls on','바퀴가 멎어도 밤은 흘러'],
  ['把河对岸拉到身旁','Pull the far bank close to me','강 건너를 곁에 데려와'],
  ['散场了也别急着走','Stay until the lights come up','불이 켜져도 잠깐만'],
  ['趁玻璃还没起雾','Before the glass clouds over','유리에 김이 서리기 전에'],
  ['等风晾干最后一场雨','Let the wind dry out the rain','바람이 비를 말릴 때까지'],
  ['第三个音留给我唱','Save the third note for my voice','세 번째 음은 내가 부를게'],
  ['我和影子一起撞线','My shadow and I cross together','그림자와 함께 선을 넘어'],
  ['等那条围巾兜一圈','One more turn around the drum','목도리가 한 바퀴 돌 때']
 ][scene][i];
 const turn=Math.floor(n/8);
 const pair=offset=>turns[(n+scene+3*turn+offset)%8][i],answer=j=>answers[(scene+action+object+turn+j)%8][i],end=j=>endings[(object+action+3*turn+j)%8][i];
 const chorus=[hook,reply,answer(0)].join('|');
 const returnTo=[
  ['转过街角我才发现','Past the corner I can see','모퉁이를 돌고 나니'],
  ['后来我又梦见','Last night I dreamed about','어젯밤 꿈속에서'],
  ['后来谁也没再提起','We never spoke again about','우리 다시 말하지 않았지'],
  ['我把那天画在纸上','I sketch the day from memory','그날을 종이에 그려'],
  ['午后有人捎了话来','A message finds me in the afternoon','오후에 소식이 들려'],
  ['我问身边的人','I ask the one beside me','곁에 있는 너에게 물어'],
  ['如今我闭上眼睛','Now I close my eyes','이제 눈을 감아 봐'],
  ['电话那头你先笑了','You laugh into the phone','전화 너머 네가 웃어']
 ][action][i];
 const image=[place+'还有那'+prop,'The '+place.toLowerCase()+' and '+(object===3?'that torn photo':'the '+prop.toLowerCase()),place+' 그리고 '+prop][i];
 const bridge=[returnTo,image,...answer(5).split('|').slice(0,2)].join('|');
 const lyrics=structure(a[4+i]+'|'+b[3+i],pair(0),chorus,pair(3)+'|'+answer(3)+'|'+end(1),pair(5),bridge,end(3),end(0));
 return {title,lyrics,subject:a[0],hook,idea:place+' · '+prop,question:[
  '哪一盏灯陪你走过最晚的夜路？','你还留着上次回家路上的什么东西？','上一次道别，你有没有回头？','你藏了多久才把那句话说出来？',
  '你从哪个小细节发现季节变了？','哪件小东西会让你突然想起一个人？','哪一刻你发现自己长大了？','你记得第一次见面的声音吗？'
 ][scene],shots:[a[1]+'，镜头跟随主人公',b[0]+' 特写，切入副歌','回到同一个机位，人物走出画面']};
}
module.exports={verse,scenes};
