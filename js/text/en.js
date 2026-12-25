// 小小送貨日：英文對照表（英文試玩 ?try=en 用；平常的中文遊戲不會下載這個檔案）
// 左邊是遊戲裡的中文（要一字不差），右邊是英文。想改英文，改右邊就好。
// 句子裡會變的數字、名字寫成 {0}、{1}…；英文要變化（單數複數、大小寫）時，右邊寫成 (a,b)=>`…`，a、b 就是 {0}、{1}。
// 目前只有介面和第一天會看到的內容；沒有寫在這裡的，畫面上會照樣顯示中文。
// 名詞：小小送貨日 Little Delivery Day、雲泊鎮 Cloudmoor、小泡 Bubble、靈力 Spirit、穿牆 Phase、委託 Request、咖啡簿 Journal、配料台 topping bar
// 泡泡裡的話一句最多約 65 個字母，太長會變成很小的字
// 引號用 "、刪節號用 ...（彎的引號和「…」在中文字型裡會變得很寬）

const low=s=>s.charAt(0).toLowerCase()+s.slice(1);                 // 放在句子中間：開頭改小寫（Hot cocoa → hot cocoa）
const num=(n,one,many=one+'s')=>`${n} ${Number(n)===1?one:many}`;   // 單數、複數

export const TEXT={
// ---- 飲料、配料、收集物、季節 ----
'拿鐵':'Latte','熱可可':'Hot cocoa','抹茶':'Matcha','月光牛奶':'Moon milk',
'奶泡':'Milk foam','肉桂':'Cinnamon','棉花糖':'Marshmallow','花瓣糖':'Petal sugar','當季配料':'Seasonal topping',
'落葉':'Leaves','羽毛':'Feathers','發光石':'Glowstones','流星屑':'Stardust',
'春':'Spring','夏':'Summer','秋':'Autumn','冬':'Winter','晴':'Sunny','雨':'Rain','霧':'Fog','雪':'Snow','彩虹':'Rainbow',
'夜':'Night','清晨':'Dawn','上午':'Morning','午後':'Afternoon','黃昏':'Dusk',
'春天的信，總是比較香。':'Letters always smell sweeter in spring.','我要做花瓣可頌！':'I\'m going to make petal croissants!','……粉紅的流星。':'...A pink shooting star.',

// ---- 點心 ----
'可頌':'Croissant','檸檬塔':'Lemon tart','星星餅乾':'Star cookie','蜂蜜蛋糕':'Honey cake','甜甜圈':'Donut','布丁':'Pudding',
'蜂蜜蛋糕啊。今天是好日子。':'Honey cake. It\'s a good day, then.','鬆鬆軟軟的，慢慢吃最好。':'Soft and fluffy. Best eaten slowly.','酸酸的。眼睛都亮了。':'So tart. That opened my eyes.','咬一口星星，喀滋一聲。':'One bite of a star. Crunch.','中間的洞，鴿子看得到我。':'The pigeons can see me through the hole.','它抖得比我還厲害。':'It wobbles even more than I do.',
'檸檬塔！我可以吃十個！':'Lemon tart! I could eat ten!','酸酸甜甜！眼睛會瞇起來！':'Sweet and sour! It makes me squint!','星星的角，一個都沒斷！':'Not one star point broke!','切得好直！不是我切的！':'What a straight cut! Wasn\'t me!','我把洞烤得好圓！你看！':'I baked the hole so round! Look!','它在抖！是不是怕我！':'It\'s shaking! Is it scared of me?!',
'星星。……可以吃的。':'A star. ...One you can eat.','……這顆，我認得。':'...I know this one.','像彎彎的月亮。':'Like a crescent moon.','酸的。……像流星掉下來。':'Sour. ...Like a falling star.','跟星星的光，同一個顏色。':'The same color as starlight.','土星的環。……好吃。':'Saturn\'s ring. ...Tasty.','……不要晃。它會醒。':'...Don\'t shake it. It\'ll wake up.',

// ---- 客人的喜好線索 ----
'「如果奶泡多到像一朵雲就好了…」':'"If only the foam were piled up like a cloud..."',
'「要是聞起來有一點香料味就更好了。」':'"It\'d be even better if it smelled a little spicy!"',
'「夜空裡要是有一顆軟軟的粉紅星星…」':'"If only the night sky had one soft pink star..."',

// ---- 客人的故事（咖啡簿）----
'Mori 每天坐在噴泉邊數鴿子，今天數到 12 隻。':'Mori sits by the fountain every day, counting pigeons. Today he got to twelve.',
'他說拿鐵的奶泡讓他想起以前住過的那朵雲。':'He says latte foam reminds him of the cloud he used to live on.',
'原來 Mori 在等一封信，從很遠的燈塔寄來。':'It turns out Mori is waiting for a letter from a lighthouse far away.',
'Pip 是麵包店的學徒，可頌總是捲得有點歪。':'Pip is the bakery\'s apprentice. Her croissants always come out a little crooked.',
'她用一塊比較不歪的可頌，換了你一個微笑。':'She traded you one of her less crooked croissants for a smile.',
'Pip 想在店門口掛一串會發光的鈴鐺。':'Pip wants to hang a string of glowing bells above the bakery door.',
'Vega 住在高台上，說那裡看得最遠。':'Vega lives up on the terrace. She says you can see the farthest from there.',
'她常常半夜醒著，說是在聽星星講話。':'She is often awake at midnight, listening to the stars talk, or so she says.',
'Vega 承認：她其實只是喜歡看大家爬樓梯的樣子。':'Vega confesses: she just likes watching everyone climb the stairs.',
'Mori 把你撿來的圓石頭排在窗台上，說每一顆都像一朵縮小的雲。':'Mori lined up the round stones you found along his windowsill. He says each one is a tiny cloud.',
'Pip 的檸檬塔第一次沒有烤焦，她說是因為檸檬是你摘的。':'For the first time, Pip\'s lemon tart did not burn. She says it is because you picked the lemons.',
'Vega 在星圖的角落多畫了一個小點：「這是你。很亮。」':'Vega drew one more dot in the corner of her star chart. "This is you. Very bright."',

// ---- Mori 說的話 ----
'早啊，小朋友。':'Good morning, little one.','今天風很舒服。':'Such a gentle breeze today.','老樣子，麻煩你了。':'The usual, if you please.','來一杯暖暖的。':'Something warm, please.',
'鴿子今天數到 12 隻。':'Twelve pigeons so far today.','不急、不急。':'No hurry, no hurry.','謝謝你，好孩子。':'Thank you, dear.','嗯，真暖和。':'Mm. Nice and warm.',
'這奶泡……像那朵雲。':'This foam... just like that cloud.','你怎麼知道的？':'Now how did you know?','有可頌？Pip 做的嗎？':'A croissant? Did Pip make it?','配咖啡剛好。':'Just right with coffee.',
'夕陽也是慢慢下山的。':'Even the sun takes its time going down.','今天辛苦了，小朋友。':'You worked hard today, little one.','明天見，小朋友。':'See you tomorrow, little one.',
'來啦，小朋友。':'There you are, little one.','早。鴿子先到了。':'Morning. The pigeons beat you here.','慢慢走，咖啡不會跑。':'Take your time. Coffee can\'t run away.','喔，是你。今天也好。':'Oh, it\'s you. A good day again.',
'第十二隻，剛剛才來。':'Number twelve only just arrived.','坐久一點，風會變甜。':'Sit a while and the wind turns sweet.','我在聽噴泉講話。':'I\'m listening to the fountain talk.','眼鏡又起霧了。':'My glasses fogged up again.','鴿子喜歡你經過的時候。':'The pigeons like it when you pass by.',
'影子變長了，我也該起身了。':'The shadows are long. Time I got up too.','今天，過得剛剛好。':'Today was just the right size.','不急，你有空再弄。':'No hurry. Whenever you have a moment.','今天想喝點暖的。':'I fancy something warm today.',
'手都暖起來了。':'My hands are warm again.','捧著就很舒服了。':'Just holding it feels nice.','嗯，今天也很好喝。':'Mm. Lovely, as always.',
'花粉多，鴿子一直打噴嚏。':'So much pollen. The pigeons keep sneezing.','春天的風，最會慢慢走。':'Nothing strolls like a spring breeze.',

// ---- Pip 說的話 ----
'早安早安！':'Morning, morning!','你來啦！我剛出爐！':'You\'re here! Fresh from the oven! The bread, I mean!','我要這個，拜託拜託！':'This one! Please, please!','等我一下下，我要點這個！':'Wait, wait! I want this one!',
'麵團還在發，我偷溜出來！':'The dough is still rising, so I snuck out!','你有聞到香味嗎？':'Can you smell that?','好香好香！':'It smells so good!','謝啦！我要喝光光！':'Thanks! I\'ll drink every drop!',
'有肉桂！你是天才嗎！':'Cinnamon! Are you a genius?!','這是烤箱打開的味道！':'It smells like opening the oven!','是我捲的可頌耶！':'Hey, I rolled that croissant!','這個……捲得好正！':'This one\'s... so straight!',
'我要回去收麵包了！':'Time to bring in the bread!','今天辛苦啦！明天見！':'Good work today! See you tomorrow!','明天也要來喔！':'Come again tomorrow, okay?',
'你來啦你來啦！':'You\'re here, you\'re here!','早安！今天的麵粉好香！':'Morning! The flour smells great today!','我剛剛還在想你！':'I was just thinking about you!','嘿！要不要看我的新捲法！':'Hey! Want to see my new way to roll?',
'第三盤在烤了！別走喔！':'Tray three is in the oven! Don\'t go!','我數到十，可頌就會好！':'I\'ll count to ten and they\'ll be done!','帽子又掉進麵粉裡了……':'My hat fell in the flour again...','師傅說，聞得到就是快好了！':'My teacher says if you can smell it, it\'s nearly done!','奶油軟了！要快快快！':'The butter\'s soft! Quick, quick, quick!',
'最後一顆可頌，是你的！':'The last croissant is yours!','烤箱要睡覺了，我還不想！':'The oven\'s sleepy. I\'m not!','我捲了五十顆，好渴喔！':'I rolled fifty of them! So thirsty!','拜託！我手上都是麵粉！':'Please! My hands are all flour!',
'哇！冒煙了！……是熱氣！':'Whoa, smoke! ...Oh, it\'s steam!','等等！我配可頌一起喝！':'Hold on! I\'ll have it with a croissant!','喝完我要再捲二十顆！':'After this, I\'ll roll twenty more!',
'花瓣可以烤進麵包嗎？':'Can you bake petals into bread?','春天的麵團，長得好快！':'Dough grows so fast in spring!',

// ---- Vega 說的話 ----
'……早。':'...Morning.','太陽好刺眼。':'The sun is so bright.','……這個。':'...This one.','星星說今天喝這個。':'The stars said this one today.','……':'...','我在看樓梯。':'I\'m watching the stairs.',
'……謝謝。':'...Thank you.','剛剛好。':'Just right.','粉紅色的星星……！':'A pink star...!','……你很懂。':'...You get it.','甜的。……再一個。':'Sweet. ...One more.','嗯，可以。':'Mm. It\'ll do.',
'星星快出來了。':'The stars are almost out.','……今天，辛苦了。':'...You did well today.','……晚點見。':'...See you later.',
'……你今天比較早。':'...You\'re early today.','白天的星星，在睡覺。':'By day, the stars are asleep.','……嗯。你來了。':'...Mm. You came.',
'……有一朵雲，停很久。':'...One cloud hasn\'t moved for ages.','今天的風，從燈塔來。':'Today\'s wind is from the lighthouse.','你走路，沒有聲音。很好。':'You make no sound when you walk. Good.','我在等天黑。':'I\'m waiting for dark.','……第八階有點鬆。':'...The eighth step is loose.',
'……天快黑了。終於。':'...Nearly dark. Finally.','第一顆星，在你後面。':'The first star is right behind you.','……熱的。什麼都可以。':'...Something hot. Anything.','跟昨天一樣安靜的那種。':'A quiet one. Like yesterday\'s.',
'……溫度對了。':'...The right temperature.','我會慢慢喝。':'I\'ll drink it slowly.','……放這裡。謝謝。':'...Leave it here. Thank you.',
'花開的聲音，有點吵。':'Flowers are a bit loud when they open.','……春天的星星，比較淡。':'...Spring stars are paler.',

// ---- 客人在路上聊天 ----
'今天的可頌，捲得很好看。':'Today\'s croissants look lovely.','真的嗎！？我只歪了一點點！':'Really?! Only a tiny bit crooked!','不急，麵包會等你的。':'No hurry. The bread will wait for you.','可是麵團不會等我啦！':'But the dough won\'t!','妳的帽子上，有一朵雲。':'There\'s a cloud on your hat.','是麵粉啦！……你要吃嗎？':'That\'s flour! ...Want some?',
'昨晚的星星亮嗎？':'Were the stars bright last night?','……亮。有一顆在等信。':'...Yes. One was waiting for a letter.','妳又整晚沒睡吧。':'Up all night again, weren\'t you?','……白天太吵了。':'...Daytime is too loud.','白天也有星星嗎？':'Are there stars in the daytime?','……有。只是沒人抬頭。':'...Yes. Nobody looks up, that\'s all.',
'Vega！要不要吃剛出爐的？':'Vega! Want one fresh from the oven?','……要。兩個。':'...Yes. Two.','妳在看什麼？':'What are you looking at?','……妳的帽子，像一顆星星。':'...Your hat. It looks like a star.','妳晚上不會肚子餓嗎？':'Don\'t you get hungry at night?','……會。麻煩多烤一顆。':'...I do. Bake one extra, please.',

// ---- 聊小店買的裝飾（第一天買得起的）----
'門口有花了。鴿子也多了兩隻。':'Flowers by the door. And two more pigeons.','花不急著開，我也不急。':'The flowers are in no hurry. Nor am I.','花箱好可愛！我可以天天聞嗎！':'So cute! Can I smell them every day?!','我差點拿花瓣去裝飾可頌！':'I almost put petals on my croissants!','……花。放得很整齊。':'...Flowers. Neatly placed.','我數過了。花比昨天多一朵。':'I counted. One more bloom than yesterday.',
'掛了彩旗，像要過節一樣。':'Bunting! It feels like a festival.','風來了，旗子會先告訴我。':'When the wind comes, the flags tell me first.','哇！今天有慶典嗎？沒有？沒有也好棒！':'Wow! Is there a festival? No? Still great!','旗子一飄，我就想多烤一盤！':'When the flags flutter, I want to bake more!','……好多顏色。有點吵。但不討厭。':'...So many colors. A bit loud. Not bad.','旗子說，今天有風。':'The flags say it\'s windy today.',
'有陽傘的位子啊。留一個給老朋友吧。':'Seats with parasols. Let\'s save one for an old friend.','坐著喝咖啡，時間走得比較慢。':'Time slows down when you sit with a coffee.','露天座位！配我的可頌剛剛好！':'Outdoor seats! Perfect with my croissants!','下次我們坐那裡吃點心好不好？':'Can we have snacks there next time?','……有傘。白天也能待了。':'...A parasol. Now I can stay out by day.','傘下的影子，很舒服。':'The shade under it is nice.',

'那張小圓桌，坐起來挺舒服。':'That little round table is very comfortable.','我帶可頌過去！等我一下！':'I\'ll bring croissants! Wait for me!',

// ---- 第一天邊玩邊教（{E} 會換成「press E」或「tap the green button」）----
'歡迎來到雲泊鎮':'Welcome to Cloudmoor',
'你是咖啡店的新店員，小泡。\n按住 W A S D，先走走看。':'You are Bubble, the café\'s new helper.\nHold W A S D to drift around.',
'你是咖啡店的新店員，小泡。\n按住左下角的圓圈拖曳，先走走看。':'You are Bubble, the café\'s new helper.\nDrag the circle at the bottom left to drift around.',
'看看四周':'Look around','按住滑鼠拖曳，可以轉動畫面；滾輪可以拉近、拉遠。':'Drag with the mouse to turn the view. Scroll to zoom in and out.','在螢幕右半邊拖曳，可以轉動畫面；兩根手指可以拉近、拉遠。':'Drag on the right half of the screen to turn the view. Pinch to zoom.',
'準備好就開店':'Open when you\'re ready','跟著綠色箭頭，到咖啡店門口的牌子旁邊，{E}翻牌開店。\n不趕時間，想先逛逛也可以。':'Follow the green arrow to the sign by the café door, then {E} to flip it.\nThere\'s no rush. You can look around first.',
'有人點單了':'Someone\'s ordering','頭上有杯子的，就是想喝咖啡的客人。\n跟著箭頭走到咖啡機，{E}沖煮。':'A cup over someone\'s head means they\'d like a drink.\nFollow the arrow to the coffee machine and {E} to brew.',
'送過去吧':'Off you go','飲料放到托盤上了。\n跟著箭頭找到客人，靠近後{E}交出去。':'The drinks are on your tray.\nFollow the arrow to your guest, get close and {E} to hand it over.',
'一趟多送幾杯':'More cups per trip','托盤放得下 3 杯。同一趟送出第 2 杯、第 3 杯，愛心會比較多。':'Your tray holds 3 cups. The 2nd and 3rd cup of a trip earn extra hearts.',
'猜猜客人的喜好':'Guess what they love','客人剛剛說的話，藏著喜歡的配料。\n沖好後，到咖啡機右邊的配料台加上去試試。':'What your guest just said hints at a favorite topping.\nAfter brewing, try adding it at the topping bar, to the right of the machine.',
'地上的小東西':'Little finds','落葉、羽毛和發光石，走過去就會撿起來，可以到小店換裝飾。':'Walk over leaves, feathers and glowstones to pick them up. Trade them for decorations in the shop.',
'自己選順序':'Choose your own order','一次好幾個人點單時，按 R 可以選先送給誰。\n不選也沒關係，箭頭會帶路。':'When several guests order at once, press R to choose who comes first.\nOr don\'t. The arrow will lead the way.','一次好幾個人點單時，點「安排這趟」可以選先送給誰。\n不選也沒關係，箭頭會帶路。':'When several guests order at once, tap "Plan this trip" to choose who comes first.\nOr don\'t. The arrow will lead the way.',
'今天的委託':'Today\'s requests','居民想請你幫點小忙。\n點右上角的「委託」看看，沒做完也沒關係。':'The neighbors could use a little help.\nOpen "Requests" at the top right. It\'s fine to leave some undone.',
'穿牆抄近路':'Shortcuts through walls','你是小幽靈，可以穿過牆壁。\n按一下 Shift 開始，再按一次停下來。':'You\'re a little ghost, so walls are no trouble.\nPress Shift to start phasing, and again to stop.','你是小幽靈，可以穿過牆壁。\n點右下角的「穿牆」開始，再點一次停下來。':'You\'re a little ghost, so walls are no trouble.\nTap "Phase" at the bottom right to start, and again to stop.',
'愛心可以做什麼':'What hearts are for','可以讓托盤變大、走得更快，還能布置小鎮。\n按 B 打開小店看看。':'Get a bigger tray, move faster, or decorate the town.\nPress B to open the shop.','可以讓托盤變大、走得更快，還能布置小鎮。\n點右上角的 ☰，打開小店看看。':'Get a bigger tray, move faster, or decorate the town.\nTap ☰ at the top right to find the shop.',
'點綠色按鈕':'tap the green button','按 E ':'press E','好，想看說明的話，點「?」就有':'All right! Press "?" if you ever want the guide','不用教我，自己玩':'Skip the tips','知道了':'Got it',

// ---- 固定在畫面上的字（按鈕、面板標題、操作說明）----
'（試玩）':' (preview)','試玩中':'Preview','試玩':'Preview','小小送貨日':'Little Delivery Day','雲泊鎮':'Cloudmoor','第 1 天 · 0/8':'Day 1 · 0/8',
'咖啡簿':'Journal','小店':'Shop','委託':'Requests','選單':'Menu','靈力':'Spirit','小地圖':'Mini map','關閉':'Close','操作說明':'How to play','開始送貨':'How to play',
'沒有時間限制，慢慢來。每天有 8 張訂單，跟著<b>綠色箭頭</b>沖咖啡、送咖啡，全部送完就打烊。一趟送越多杯、猜中客人最愛的配料，愛心越多。路上的落葉、羽毛和發光石可以換裝飾，愛心也能慢慢布置小鎮。':'There is no timer, so take it slow. Each day brings 8 orders. Follow the <b>green arrow</b> to brew and deliver them, then close up for the day. Carry more cups per trip and guess favorite toppings to earn more hearts. Trade leaves, feathers and glowstones for decorations, and spend hearts to dress up the town, little by little.',
'雲泊鎮一季 7 天，春夏秋冬會換景色、天氣和限定配料。打烊後可以選「夜間營業」：夜裡 Mori 睡著了，Vega 最有精神，還能做月光牛奶、撿流星屑換夜晚裝飾。':'A season in Cloudmoor lasts 7 days, each with its own scenery, weather and special topping. The full game also has night shifts, when Mori is fast asleep and Vega is wide awake.',
'移動':'Move','跳':'Jump','沖煮、送餐、聊天':'Brew, deliver, chat','按一下開始穿牆，再按一次停止；會消耗靈力，用完會自動停':'Press to phase through walls, press again to stop. It uses Spirit and stops when you run out',
'安排這趟：自己選送給誰、先後順序（不用也沒關係）':'Plan this trip: choose who to visit and in what order (optional)','自動走：第二天起，排好順序後讓小泡自己去送。按方向鍵就換你走':'Auto-walk: from day 2, let Bubble follow your plan. Press a movement key to take over',
'咖啡簿（含客人喜好）':'Journal, with everyone\'s favorites','小店：升級、布置小鎮':'Shop: upgrades and town decorations','載入模型':'Load models','選取 Blender 匯出的 char_player、char_mori、char_pip、char_vega、char_juno、char_lulu、char_pom 的 .glb 檔，換成精緻模型':'Pick .glb character files exported from Blender to swap in your own models',
'點擊':'Tap / click','走過去；點客人或咖啡機會自動互動':'Go there. Pick a guest or the coffee machine to interact','搖桿':'Joystick','按住螢幕左半邊拖曳就能移動，越往外推走越快':'Drag on the left half of the screen to move. Push farther to go faster','穿牆':'Phase','點「穿牆」開始，再點一次停止；靈力用完會自動停':'Tap "Phase" to start, again to stop. It stops when you run out of Spirit',
'安排這趟':'Plan this trip','在咖啡機旁可以自己選送給誰、先後順序（不用也沒關係）':'By the coffee machine, choose who to visit and in what order (optional)','自動走':'Auto-walk','第二天起，排好順序後讓小泡自己去送。動一下搖桿就換你走':'From day 2, let Bubble follow your plan. Move the joystick to take over',
'轉視角':'Camera','右半邊拖曳；兩指縮放':'Drag on the right half. Pinch to zoom','互動':'Interact','走近後按下方綠色按鈕，或直接點客人、咖啡機':'Get close and tap the green button, or tap a guest or the machine','拖曳／滾輪':'Drag / scroll','轉動視角／縮放':'Turn the view / zoom',
'今日委託':'Today\'s requests','週報旁邊的委託板。完成會得到額外愛心，沒做完也沒關係，明天會換新的。':'Pinned up next to the Weekly. Finish them for extra hearts. If not, no worries: there are new ones tomorrow.',
'每位客人送到第 1、3、5、8、12 杯時，會多知道一點他的故事。':'You learn a little more about each guest at their 1st, 3rd, 5th, 8th and 12th cup.','客人書籤':'Guest bookmarks','上一頁':'Previous','‹ 上一頁':'‹ Previous','下一頁':'Next','下一頁 ›':'Next ›',
'配料台':'Topping bar','幫托盤上的飲料加配料。每位客人都有最愛的口味，猜中會多拿愛心。':'Add toppings to the drinks on your tray. Everyone has a favorite, and a right guess earns extra hearts.','加好了，出發':'All set, let\'s go','目前知道的喜好':'What you know so far',
'讓小泡自己走':'Let Bubble walk','照順序一站一站送。想自己走，隨時動一下就好':'Bubble follows your plan stop by stop. Move at any time to take over',
'布置房間':'Decorate','打烊小結':'End of day','打烊了':'Closing time','今天辛苦了。小鎮的燈一盞一盞亮起來。':'You did well today. One by one, the town lights are coming on.','夜間營業（4 杯）':'Night shift (4 cups)','開始下一天':'Start the next day','看一看':'Take a look','改天再去':'Another day','跟著綠色箭頭走到<b>咖啡機</b>':'Follow the green arrow to the <b>coffee machine</b>',
'主角':'Bubble','已換成精緻模型：':'Models loaded: ','沒辦法載入：':'Could not load: ','（檔名要包含 player、mori、pip、vega、juno、lulu 或 pom）':' (the file name must include player, mori, pip, vega, juno, lulu or pom)',
'穿牆（Shift）':'Phase (Shift)','停止':'Stop','停止穿牆':'Stop phasing','音效 開':'Sound: on','音效 關':'Sound: off','畫質 高':'Quality: high','畫質 低':'Quality: low','畫質':'Quality',

// ---- 招牌（畫在 3D 場景裡）----
'小小儀式咖啡':'Little Ritual Coffee','小小儀式':'Little Rituals','今日推薦':'Today\'s pick','燕麥拿鐵':'Oat latte','咖啡':'Coffee','往這裡':'this way','Mori 的家':'Mori\'s home','觀星屋':'Stargazer','每日麵包':'Daily Bread','Juno 畫室':'Juno\'s Studio','Lulu 的小夜燈屋':'Lulu\'s Nightlight','雲泊郵局':'Post Office','雲邊觀景台':'Cloud Lookout','檸檬果園':'Lemon Orchard','配料':'Toppings','準備中':'Closed','營業中':'Open','樓上 ↑':'Upstairs ↑',

// ---- 週報、開店 ----
'《雲泊週報》':'The Cloudmoor Weekly: ','咖啡店來了新店員小泡，今天開始營業。':'The café has a new helper. Welcome, Bubble!',
'週報旁邊貼了 {0} 張委託':n=>`${num(n,'request')} pinned up next to the Weekly`,'早上咖啡店還沒開，可以先四處逛逛、撿清晨的露水。準備好了到門口翻牌開店':'The café isn\'t open yet. Wander around and gather morning dew, then flip the sign when you\'re ready','按住左下角拖曳移動，右邊拖曳轉視角':'Drag at the bottom left to move, on the right to turn the view',
'開店牌':'Shop sign','已經在營業了':'We\'re already open','開店了！今天有 {0} 張訂單':'We\'re open! {0} orders today','開店了！':'You\'re open!','早安！今天也要一杯！':'Morning! One for me, please!','等好久了！':'I\'ve been waiting!',
'撿到清晨的露水 +1 ♥（開店後就會蒸發）':'Morning dew +1 ♥ (it dries up once you open)',

// ---- 咖啡機、托盤、配料台 ----
'咖啡機':'Coffee machine','甜點櫃':'Pastry case','無':'None','、':', ','。':'. ','（':' (','）':')',
'<small>＋{0}</small>':a=>`<small>+ ${low(a)}</small>`,'<span class="cup empty">托盤 {0}/{1}</span>':'<span class="cup empty">Tray {0}/{1}</span>','<span class="cup empty">點心 {0}/{1}</span>':'<span class="cup empty">Pastries {0}/{1}</span>',
'這些暫時沒人要，小泡先喝掉一杯{0}，騰出位子':a=>`Nobody wants these right now. Bubble drank one ${low(a)} to make room`,'托盤滿了':'The tray is full','托盤滿了，先送一些出去':'The tray is full. Deliver a few first','先沖好的已經夠了，去翻牌開店吧':'That\'s plenty for now. Go flip the sign!',
'先沖好了：':'Brewed ahead: ','。開店後客人點到就能直接送（放太久會變涼）':'. Deliver them as soon as someone orders','托盤上的飲料已經夠送了':'You already have enough drinks','今天的訂單都送完了':'All of today\'s orders are done','現在沒有人點單，四處逛逛吧':'No orders right now. Have a look around','沖好了：':'Brewed: ','想加配料，可以去右邊的配料台':'For toppings, try the topping bar on the right','托盤是空的，先沖飲料再來加配料':'The tray is empty. Brew something first',
'<small>給 {0}{1}</small>':'<small>for {0}{1}</small>','・委託要加':': add ','・最愛':': loves ','{0}：最愛{1}':(a,b)=>`${a} loves ${low(b)}`,'{0}：{1}':'{0}: {1}','<li>還不知道大家的喜好。送咖啡時多注意客人說的話。</li>':'<li>Nothing yet. Listen closely to what your guests say.</li>',
'在小店買「點心櫃」就能拿點心':'Buy the Pastry case in the shop to carry treats','拿了{0}（{1}/{2}）':'Packed: {0} ({1}/{2})','想換口味的話，在甜點櫃再按一次':'To swap flavors, use the pastry case again','每送一杯會配一個點心。送到最愛的那一種，會多拿愛心。':'Every cup comes with a pastry. Bring someone their favorite for an extra heart.','幫我配好':'Choose for me','<small>{0} 最愛</small>':'<small>{0}\'s favorite</small>','少拿一個{0}':a=>`One less ${low(a)}`,'多拿一個{0}':a=>`One more ${low(a)}`,'拿好了（{0}/{1}）':'Done ({0}/{1})','出發（{0}/{1}）':'Let\'s go ({0}/{1})','把點心櫃再升一級，就有{0}。':a=>`Upgrade the Pastry case once more to unlock: ${low(a)}.`,'甜點櫃有新口味：':'New in the pastry case: ','點心櫃':'Pastry case',

// ---- 送飲料 ----
'托盤上沒有{0}，先回咖啡機沖一杯':a=>`No ${low(a)} on the tray. Go back and brew one first`,'這杯原本要留給 {0}，記得再沖一杯':'That cup was meant for {0}. Remember to brew another',
'一趟第 {0} 杯 +{1}':(a,b)=>`cup ${a} of this trip +${b}`,'最愛的{0} +2':a=>`favorite: ${low(a)} +2`,'季節配料 +1':'seasonal topping +1','點心 +{0}':'pastry +{0}','最愛的{0} +{1}':(a,b)=>`favorite: ${low(a)} +${b}`,'{0} 眼睛瞇起來了！原來最愛吃{1}':(a,b)=>`${a} is beaming! The favorite pastry is ${low(b)}`,'彩虹 +1':'rainbow +1','生日 ×2':'birthday ×2','委託 +{0}':'request +{0}',
'委託完成：{0}':'Request done: {0}','委託完成：{0}　+{1} ♥':'Request done: {0}  +{1} ♥','今天的委託都完成了！':'All of today\'s requests are done!','{0}也不錯。':a=>`${a} is nice too.`,'{0} 收到了！ +{1} ♥':'Delivered to {0}! +{1} ♥','{0} 眼睛發亮了！原來最愛{1}':(a,b)=>`${a}'s eyes lit up! The favorite is ${low(b)}`,'{0} 好像喜歡什麼配料……記在咖啡簿裡了':'{0} seems to have a favorite topping... Noted in the journal','咖啡簿新增一頁：{0}':'New journal page: {0}','這趟安排的都送完了！':'Every stop on your plan is done!',
'委託＋':'Request: ','最愛＋':'Loves: ','{0}＋{1}':'{0} + {1}','有話想說':'Can we talk?',

// ---- 咖啡簿 ----
'送到第 {0} 杯解鎖':n=>`Unlocks at ${num(n,'cup')}`,'完成 {0} 次委託解鎖':n=>`Unlocks at ${num(n,'request')}`,
'最愛：{0}':a=>`Loves ${low(a)}`,'最愛的點心：{0}':a=>`Favorite pastry: ${low(a)}`,'最愛的點心：？？？':'Favorite pastry: ???','喜好線索：{0}':'Hint: {0}','喜好：？？？':'Favorite: ???',
'生日：{0}季第 {1} 天':'Birthday: {0}, day {1}','已送 {0} 杯':n=>num(n,'cup'),'小故事':'Stories',
'委託的小故事':'Request stories','已完成 {0} 次委託':n=>`${num(n,'request')} done`,
'咖啡簿多了一頁：{0} 的委託小故事':'New journal page: a request story with {0}',

// ---- 小店 ----
'小鎮裝飾':'For the town','用收集物換裝飾':'Trade your finds','夜晚裝飾（用夜間營業撿到的流星屑換）':'For the night (stardust is found on night shifts)',
'大托盤':'Bigger tray','托盤多放 1 杯':'Carry 1 more cup','輕飄飄':'Light as air','移動速度變快':'Move faster','靈力瓶':'Spirit bottle','穿牆可以撐更久':'Phase through walls for longer','從甜點櫃拿點心，順手送給客人。每升一級多拿 1 個，也多一種口味':'Take pastries from the case to go with your deliveries. Each level adds 1 more','收集袋':'Gathering bag','每天鎮上多出現 4 個收集物':'4 more little finds around town every day','咖啡店燈串':'Café string lights','店裡掛上彩色燈泡，每天打烊多拿 3 ♥':'Colored bulbs for the café. 3 extra ♥ at closing time',
'四季花圃':'Flower boxes','咖啡店門口的木頭花箱，花會跟著季節換；第二級加到廣場旁':'Wooden planters by the café door that change with the seasons. Level 2 adds more by the square','廣場彩旗':'Bunting','從咖啡店屋簷一路拉到噴泉廣場':'Strung from the café roof to the fountain square','露天座位':'Outdoor seating','廣場西邊的陽傘和小圓桌':'Parasols and little tables west of the square','花花鞦韆':'Flower swing','麵包店後面的草地，靠近會盪得比較高':'On the grass behind the bakery. It swings higher when you come near','熱氣球':'Hot-air balloon','繫在麵包店旁邊，慢慢地浮上浮下':'Tied up beside the bakery, slowly bobbing up and down',
'落葉花環':'Leaf wreath','掛在咖啡店門口':'Hangs by the café door','羽毛風鈴':'Feather chime','掛在門口，風吹會輕輕搖':'Sways by the door in the breeze','星光石燈':'Starlight lamps','讓噴泉廣場亮起來':'Light up the fountain square','月亮燈':'Moon lamp','廣場長椅旁的一枚月亮':'A small moon beside the bench in the square','星星小路':'Starry path','往觀景台的小路兩旁，插上星星燈':'Star lights along the path to the lookout','螢火蟲':'Fireflies','傍晚以後，花田、池塘和噴泉邊會有點點微光':'Tiny glows by the flowers, pond and fountain after dusk','許願樹':'Wishing tree','廣場南邊，掛滿星星和願望紙條的樹':'A tree south of the square, hung with stars and wishes',
'你有 <b>{0}</b> ♥ · 落葉 {1} · 羽毛 {2} · 發光石 {3} · 流星屑 {4}':'You have <b>{0}</b> ♥ · Leaves {1} · Feathers {2} · Glowstones {3} · Stardust {4}','<span class="lv">已擁有</span>':'<span class="lv">Owned</span>','已完成':'Done','買到了：{0}':'You got it: {0}','撿到{0}（{1}）':(a,b)=>`Found something! ${a}: ${b}`,

// ---- 委託 ----
'{0} 想喝一杯加{1}的{2}':(a,b,c)=>`${a} would like a ${low(c)} with ${low(b)}`,'{0} 今天特別想要{1}，上面加{2}':(a,b,c)=>`${a} is craving a ${low(b)} topped with ${low(c)} today`,'{0} 說：「如果有{1}{2}就好了……」':(a,b,c)=>`${a} says: "If only I had a ${low(c)} with ${low(b)}..."`,'{0} 想嚐嚐這個季節的{1}，配{2}':(a,b,c)=>`${a} wants to try this season's ${low(b)} on a ${low(c)}`,
'Pip 需要 {0} 顆檸檬做檸檬塔':'Pip needs {0} lemons for a lemon tart','Pip 的檸檬用完了，想請你去果園摘 {0} 顆':'Pip is out of lemons. Could you pick {0} from the orchard?','Pip 想做檸檬可頌，需要 {0} 顆檸檬':'Pip wants to make lemon croissants and needs {0} lemons','檸檬':'lemons','謝謝！今天的檸檬塔一定很好吃！':'Thank you! Today\'s tart will be amazing!',
'Mori 想要 {0} 顆池塘邊的圓石頭當紙鎮':'Mori would like {0} round stones from the pond as paperweights','風大，Mori 的明信片一直被吹走，想要 {0} 顆圓石頭壓著':'The wind keeps taking Mori\'s postcards. {0} round stones would hold them down','圓石頭':'round stones','壓住明信片剛好。不急、不急，謝謝你。':'Just right for my postcards. No hurry... thank you.',
'Vega 想知道觀景台今天看不看得到燈塔':'Vega wonders if you can see the lighthouse from the lookout today','……燈塔今天也亮著。星星說的。':'...The lighthouse is lit today too. The stars said so.','看到燈塔了！回去告訴 Vega':'You can see the lighthouse! Go and tell Vega',
'Mori 想知道池塘的荷花開了沒':'Mori wonders if the lotus in the pond is in bloom','開了啊……以前那朵雲也是這個顏色。':'In bloom, is it... That cloud was the same color.','荷花開了！回去告訴 Mori':'The lotus is in bloom! Go and tell Mori',
'{0}夠了，拿去給 {1}':'That\'s enough {0}! Take them to {1}','撿到{0}（{1}/{2}）':(a,b,c)=>`${a.charAt(0).toUpperCase()+a.slice(1)}: ${b}/${c}`,
'完成':'Done','沖好送去（{0}＋{1}）':(a,b)=>`Brew and deliver (${low(a)} + ${low(b)})`,'拿去給 {0}':'Take them to {0}','回去告訴 {0}':'Go and tell {0}','去看看（地圖上有星星）':'Go and see (look for the star on the map)','<li>今天沒有委託</li>':'<li>No requests today</li>',
'把{0}拿去還給 {1}':'Take the {0} back to {1}','把{0}拿去給 {1}':'Take the {0} to {1}',

// ---- 突然發生的小事 ----
'迷路的鴿子':'lost pigeon','一隻鴿子迷路了……Mori 一直在數':'A pigeon has gone missing... Mori keeps counting','牠回來了……第 13 隻。謝謝你。':'There it is... number thirteen. Thank you.','被風吹走的帽子':'windblown hat','一陣風把帽子吹走了！':'A gust of wind took someone\'s hat!','我的備用帽子……不急、不急，謝謝你。':'My spare hat... No hurry, no hurry. Thank you.',
'掉下高台的望遠鏡':'fallen telescope','咚！高台那邊好像有東西掉下來了':'Thud! Something fell off the terrace','……謝謝。星星會記得的。':'...Thank you. The stars will remember.','麵包店冒出黑煙！Pip 好像慌了':'Black smoke from the bakery! Pip sounds worried','救命！烤箱冒煙了！':'Help! The oven is smoking!','謝謝你……我差點把烤箱燒掉了！':'Thank you... I nearly burned the oven down!','麵包店的煙散了 +3 ♥':'The smoke has cleared +3 ♥',
'雲鳥':'cloud bird','一隻雲鳥停在咖啡店門口':'A cloud bird has landed by the café door','雲鳥蹭了蹭你，留下兩根羽毛飛走了（羽毛 +2）':'The cloud bird nuzzled you, left two feathers and flew off (feathers +2)','撿起了{0}，拿去還給 {1}':'You picked up the {0}. Take it back to {1}','{0}還給 {1} 了！ +3 ♥':'{1} has the {0} back! +3 ♥',

// ---- 下方的按鈕和提示 ----
'翻牌開店':'Flip the sign','沖煮 {0} 杯':n=>`Brew ${num(n,'cup')}`,'喝掉一杯，重新沖煮':'Drink one and brew again','看看咖啡機':'Check the coffee machine','加配料':'Add toppings','拿點心':'Take pastries','換點心':'Swap pastries',
'把{0}交給 {1}':(a,b)=>`Give ${b} the ${low(a)}`,'{0} 想要{1}':(a,b)=>`${a} wants a ${low(b)}`,'和 {0} 打招呼':'Say hello to {0}','{0}・{1}':'{0} · {1}',
'點<b>綠色按鈕</b>':'Tap the <b>green button</b>: ','按 <b>E</b> ':'Press <b>E</b>: ','沖煮飲料':'Brew the drinks','加委託要的配料':'Add the requested topping','有人指定配料，先到右邊的<b>配料台</b>':'Someone asked for a topping. Try the <b>topping bar</b> on the right',
'今天的訂單都送完了，準備打烊':'All of today\'s orders are done. Time to close up','托盤上的飲料暫時沒人點，等等看':'Nobody wants these drinks yet. Give it a moment','今天還有 {0} 張訂單會來，四處逛逛、撿點東西吧':n=>`${num(n,'more order')} to come today. Have a look around`,
'跟著綠色箭頭走到<b>咖啡機</b>（{0} 公尺）':'Follow the green arrow to the <b>coffee machine</b> ({0} m)','{0}把飲料交給 {1}':'{0}Hand {1} the drink','{0}把<b>{1}</b>送給 {2}（{3} 公尺）':(a,b,c,d)=>`${a}Take the <b>${low(b)}</b> to ${c} (${d} m)`,'這趟還有 {0} 站：':n=>`${num(n,'stop')} left · `,
'準備中：想逛就逛，準備好了到咖啡店門口<b>翻牌開店</b>（{0} 公尺）':'Not open yet. When you\'re ready, <b>flip the sign</b> by the café door ({0} m)',
'靈力還沒恢復，休息一下再穿牆':'Your Spirit is still recovering. Rest a moment','靈力用完了，休息一下再穿牆':'Out of Spirit. Rest a moment before phasing again','這條路走不過去，換個方向試試':'No way through here. Try another direction',
'雲海裡的燈塔……浮島就是繫在那裡。Mori 等的信，就是從那邊寄出來的':'A lighthouse in the sea of clouds... That\'s where the island is moored. Mori\'s letter was sent from there',
'{0}・第 {1} 天 · {2} · {3}':'{0} · Day {1} · {2} · {3}',

// ---- 安排這趟 ----
'調整這趟':'Change the plan','現在還沒有人點單，等一下再安排':'No orders yet. Plan your trip in a moment','開店後有人點單，才能安排順序':'You can plan a trip once you\'re open and someone has ordered','點一下客人加入，再點一下取消。托盤還可以放 {0} 杯。':n=>`Pick a guest to add them, pick again to remove. Room for ${num(n,'more cup')}.`,'離咖啡機比較遠，現在只能調整托盤上已經有的飲料。':'You\'re away from the machine, so you can only plan the drinks already on your tray.',
'<em>委託：要加{0}</em>':a=>`<em>Request: add ${low(a)}</em>`,'最愛{0}':a=>`Loves ${low(a)}`,'喜好還不知道':'Favorite unknown','已有杯子，還沒加{0}':a=>`cup ready, needs ${low(a)}`,'已有杯子':'cup ready','會幫你沖':'to brew','托盤放不下了':'tray is full','要回咖啡機沖':'brew it first',
'<li class="{0}"><button type="button" class="pick" data-pick="{1}" aria-pressed="{2}" {3}><i>{4}</i><span><b>{5}</b>　<span class="dot" style="background:{6}"></span>{7}<small>{8}</small><small>約 {9} 公尺{10}</small></span></button>':'<li class="{0}"><button type="button" class="pick" data-pick="{1}" aria-pressed="{2}" {3}><i>{4}</i><span><b>{5}</b> &nbsp;<span class="dot" style="background:{6}"></span>{7}<small>{8}</small><small>about {9} m{10}</small></span></button>',
'<span class="mv"><button type="button" data-mv="-1" data-id="{0}" aria-label="{1} 往前" {2}>▲</button><button type="button" data-mv="1" data-id="{3}" aria-label="{4} 往後" {5}>▼</button></span>':'<span class="mv"><button type="button" data-mv="-1" data-id="{0}" aria-label="{1} earlier" {2}>▲</button><button type="button" data-mv="1" data-id="{3}" aria-label="{4} later" {5}>▼</button></span>',
'<li>現在沒有人點單</li>':'<li>No orders right now</li>','先選一位客人':'Choose a guest first','沖 {0} 杯，照這個順序送':n=>`Brew ${num(n,'cup')} and go`,'照這個順序送':'Go in this order','取消安排，改回跟著箭頭':'Cancel the plan and follow the arrow','不安排，跟著箭頭就好':'No plan, just follow the arrow','這趟的順序：':'This trip: ','改回跟著箭頭走':'Back to following the arrow',

// ---- 打烊 ----
'沒送出去的 {0} 杯，小泡自己喝掉了。暖呼呼的～':'Bubble drank the {0} leftover cups. So warm!','沒送出去的那杯，小泡自己喝掉了。暖呼呼的～':'Bubble drank the leftover cup. So warm!',
'小泡的第 {0} 天打烊了':'Closing time, day {0}','送出 {0} 杯飲料':n=>`Delivered ${num(n,'drink')}`,'得到 {0} ♥':'Earned {0} ♥','，燈串加碼 +{0} ♥':', plus {0} ♥ from the string lights','猜中客人最愛 {0} 次':n=>`Guessed a favorite ${num(n,'time')}`,'撿到 {0} 個收集物':n=>`Picked up ${num(n,'little find')}`,'咖啡簿新增 {0} 頁':n=>`${num(n,'new journal page')}`,'沒送出去的 {0} 杯，小泡自己喝掉了':n=>`Bubble drank ${num(n,'leftover cup')}`,
'直接睡覺':'Go to bed','{0}，開始第 {1} 天':'{0} and start day {1}',

// ---- 坐下來休息、小鎮的回應 ----
'長椅':'Bench',
'鞦韆':'Swing',
'坐一下':'Sit down',
'盪鞦韆':'Swing',
'站起來':'Stand up',
'坐著休息，想坐多久都可以。按<b>方向鍵</b>就站起來':'Rest as long as you like. Press an <b>arrow key</b> to stand up',
'坐著休息，想坐多久都可以。推<b>搖桿</b>就站起來':'Rest as long as you like. Push the <b>stick</b> to stand up',
'噴泉的水落下來，又升上去。':'The water falls, and then it climbs again.',
'風從麵包店那邊來，有奶油的味道。':'The breeze comes from the bakery. It smells like butter.',
'鴿子低著頭，好像在找昨天掉的東西。':'The pigeons look down, as if they lost something yesterday.',
'路燈先亮了一盞，其他的才跟上。':'One street lamp lights up first. The others follow.',
'影子拉得好長，長到咖啡店門口。':'The shadows stretch all the way to the cafe door.',
'雲海慢慢往後退，好像是小島在走。':'The clouds drift back, as if the island were moving.',
'欄杆外面什麼都沒有，只有風。':'Past the railing there is nothing but wind.',
'遠遠的，燈塔站在雲上。':'Far away, the lighthouse stands on the clouds.',
'雲海染成橘色，一層一層的。':'The clouds turn orange, layer by layer.',
'盪高一點，就看得到麵包店的屋頂。':'Swing a little higher and you can see the bakery roof.',
'平常就飄著，盪起來還是不一樣。':'You float every day, but this still feels different.',
'夕陽也跟著一上一下。':'The sunset goes up and down with you.',
'有一隻鴿子停在你頭上。先別動。':'A pigeon landed on your head. Hold still.',
'鴿子靠過來了。慢慢來，牠們就不怕了。':'The pigeons are coming closer. Take it slow and they won\'t be scared.',
'慢慢走，牠們就不怕你了。':'Walk slowly and they won\'t be afraid of you.',
'牠們只是嚇一跳，等一下就回來。':'They were only startled. They\'ll be back.',
'牠們認得你了。':'They know you now.',
'十二隻，都在。':'Twelve of them. All here.'
};

const CJK=/[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]/;
export const MISS=new Set();   // 還沒有英文的句子（檢查用）
const get=k=>Object.prototype.hasOwnProperty.call(TEXT,k)?TEXT[k]:undefined;

// 一句話：k＝中文（會變的地方是 {0}、{1}…），v＝要填進去的東西
export function text(k,v=[]){let e=get(k);if(e===undefined){if(CJK.test(k))MISS.add(k);e=k;}
  return typeof e==='function'?e(...v):v.length?e.replace(/\{(\d+)\}/g,(m,i)=>v[i]??''):e;}
// data.js 的資料：一層一層找，有英文的字直接換掉
export function fill(o){for(const k in o){const v=o[k];if(typeof v==='string'){const e=get(v);if(typeof e==='string')o[k]=e;}else if(v&&typeof v==='object')fill(v);}}
// index.html 上固定的字：整段（裡面可以有粗體）對得到就換整段，不然就換裡面的文字和輔助說明
export function page(el){
  for(const a of ['aria-label','title'])if(el.hasAttribute(a)&&CJK.test(el.getAttribute(a)))el.setAttribute(a,text(el.getAttribute(a)));
  if(/^(SCRIPT|STYLE)$/.test(el.tagName))return;
  const all=el.children.length&&get(el.innerHTML.trim());if(typeof all==='string'){el.innerHTML=all;return;}
  for(const n of [...el.childNodes]){if(n.nodeType===1)page(n);
    else if(n.nodeType===3&&CJK.test(n.data)){const t=n.data.trim();n.data=n.data.replace(t,()=>text(t));}}}
// 泡泡裡的英文：照單字換行，一行放得下就一行；兩行、三行時讓每行差不多長
export function lines(g,t,max){const font=fs=>{g.font=`700 ${fs}px "Noto Sans TC",sans-serif`;},words=t.split(/\s+/);
  const wrap=W=>{const L=[''];for(const w of words){const c=L.at(-1)?L.at(-1)+' '+w:w;if(L.at(-1)&&g.measureText(c).width>W)L.push(w);else L[L.length-1]=c;}return L;};
  for(const [fs,n] of [[38,1],[36,2],[32,3],[29,3],[26,3]]){font(fs);let L=wrap(max);if(L.length>n&&fs>26)continue;
    for(let W=max-12;W>90;W-=12){const k=wrap(W);if(k.length>L.length||k.some(l=>g.measureText(l).width>max))break;L=k;}
    return {fs,L};}}
