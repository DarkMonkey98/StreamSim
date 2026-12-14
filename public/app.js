// StreamSim v1.4.3 — simulated audience that watches your stream and chats.
'use strict';
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const chance = (p) => Math.random() < p;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function fmt(n) {
  n = Math.round(n);
  if (n >= 1e6) return (n / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
  return n.toLocaleString();
}

const S = {
  viewers: 0, target: 250, hype: 0, paused: false, live: false, source: 'rtmp',
  startedAt: Date.now(), liveSince: null,
  mix: { react: 70, about: 45, dreams: 55, banter: 40 },
  profile: { name: 'Matt', doing: '', about: '', dream: '' },
  title: '', theme: 'twitch',
  stats: { follows: 0, subs: 0, bits: 0, msgs: 0 },
  scene: { motion: 0, brightness: 120, sat: 0, hue: '', colorName: '', activity: 'calm', aiDesc: '', aiMood: '', lastEventAt: 0, screenText: '', screenWords: [], screenAt: 0 },
  transcript: [], lastHeardAt: 0, lastTalkAt: 0, silenceWarned: false,
  chant: null, recent: [], msgTimes: [], viewerHistory: [],
  familyFriendly: true, chatSpeed: 45,
};

/* ---------------- 5-minute memory ----------------
   Everything chat can call back to: events, your words, questions,
   topics, streaks. Items expire after 5 minutes. */
const MEMORY_MS = 5 * 60 * 1000;
S.memory = [];   // {at, kind, text}
S.topics = {};   // topic -> {count, lastAt, quote}
const TOPIC_WORDS = [
  ['the game', /\b(game|boss|level|ranked|match|enemy|health|weapon|gun|quest|mission|spawn|loot)\b/i],
  ['the car', /\b(car|civic|engine|drive|driving|wheel|tire|garage|exhaust)\b/i],
  ['music', /\b(music|song|album|beat|sing|singing|guitar|playlist|track)\b/i],
  ['work', /\b(work|job|boss at work|meeting|shift|office|permit|inspection)\b/i],
  ['food', /\b(food|eat|hungry|pizza|snack|dinner|lunch|coffee|drink)\b/i],
  ['dreams & goals', /\b(dream|hope|wish|someday|future|goal|plan|plans|want to|wanna)\b/i],
  ['money', /\b(money|pay|paid|broke|expensive|cheap|price|cost|buy|bought)\b/i],
  ['being tired', /\b(tired|sleep|sleepy|exhausted|awake|nap)\b/i],
  ['the stream', /\b(stream|chat|viewers|follow|sub|raid|clip|overlay|obs|twitch)\b/i],
  ['family & friends', /\b(mom|dad|brother|sister|family|friend|girlfriend|kids)\b/i],
  ['winning', /\b(win|won|victory|champion|first place|lets go|let's go)\b/i],
  ['struggling', /\b(died|dead|lost|fail|stuck|hard|difficult|frustrat\w*|again)\b/i],
];
function pruneMemory() {
  const cutoff = Date.now() - MEMORY_MS;
  S.memory = S.memory.filter((m) => m.at >= cutoff);
  for (const k of Object.keys(S.topics)) if (S.topics[k].lastAt < cutoff) delete S.topics[k];
}
function remember(kind, text) {
  if (!text) return;
  S.memory.push({ at: Date.now(), kind, text: String(text).slice(0, 160) });
  if (S.memory.length > 90) S.memory.shift();
  pruneMemory();
}
function noteTopics(text) {
  for (const [topic, re] of TOPIC_WORDS) {
    if (re.test(text)) {
      const t = S.topics[topic] || (S.topics[topic] = { count: 0, lastAt: 0, quote: '' });
      t.count++; t.lastAt = Date.now(); t.quote = String(text).slice(0, 90);
    }
  }
  pruneMemory();
}
function topTopic() {
  pruneMemory();
  const entries = Object.entries(S.topics).sort((a, b) => b[1].count - a[1].count || b[1].lastAt - a[1].lastAt);
  return entries.length ? entries[0][0] : null;
}
function ago(at) {
  const s = Math.round((Date.now() - at) / 1000);
  if (s < 25) return 'just now';
  if (s < 75) return 'a minute ago';
  if (s < 150) return 'a couple minutes ago';
  return 'a few minutes ago';
}
function memoryOf(kind) { pruneMemory(); return S.memory.filter((m) => m.kind === kind); }
function streakOf(kind) { return memoryOf('event').filter((m) => m.text === kind).length; }
function memorySummary() {
  pruneMemory();
  return S.memory.slice(-14).map((m) => `[${ago(m.at)}] ${m.kind}: ${m.text}`).join('\n');
}

/* ---------------- personas ---------------- */
const NAME_A = ['quiet','sleepy','turbo','cosmic','velvet','midnight','golden','rusty','neon','paper','lucky','brave','tiny','mellow','feral','gentle','static','hollow','amber','crimson','dusty','electric','frosty','goblin','harbor','ivory','jolly','kind','lunar','maple','noble','olive','pixel','rapid','solar','tidal','urban','vivid','willow','young','zephyr','bacon','comet','drift','ember','flannel','glacier','hazel','indigo','juniper'];
const NAME_B = ['fox','owl','wolf','bear','hawk','otter','lynx','crow','deer','frog','moth','orca','panda','raven','snake','tiger','viper','whale','yak','zebra','ghost','knight','pilot','sailor','wizard','bard','chef','drifter','echo','flame','grove','harbor','island','jacket','kettle','lantern','meadow','needle','ocean','pepper','quilt','river','saddle','tundra','umbrella','valley','walnut','yonder','zephyr','pickle','waffle','noodle','biscuit','muffin','pretzel','sprout','cobble','thistle'];
const COLORS = ['#ff4500','#2e8b57','#1e90ff','#b22222','#daa520','#ff69b4','#00ced1','#ff7f50','#9acd32','#ff6347','#40e0d0','#ee82ee','#7fff00','#ffd700','#ff1493','#00bfff','#adff2f','#ffa500','#ba55d3','#5f9ea0'];
const ARCHETYPES = ['hype','cozy','dreamer','philosopher','gamer','questioner','emote','regular','newcomer','wholesome','chaotic','lurker'];
const DREAMS = [
  'open a tiny bakery someday','see the northern lights in person','pay off my car and just breathe',
  'learn guitar well enough to play for my family','move somewhere with mountains','write a book, even a bad first one',
  'take my parents on a real vacation','build my own PC from scratch','run a marathon before I turn 40',
  'own a little house with a garden','get good enough at drawing to sell prints','travel to Japan in spring',
  'start a small business doing what I love','learn to cook like my grandma did','adopt a dog from the shelter',
  'finish my degree, finally','see the ocean for the first time','make a game people actually play',
  'get out of debt completely','learn Spanish and actually use it','build a treehouse for my kids',
  'sing in front of people without shaking','restore an old car with my own hands','live somewhere quiet with good stars',
  'become the person my younger self needed','grow most of my own food','record an album in my bedroom',
  'climb a real mountain','have a workshop of my own','be debt-free and boring about money',
  'find work that doesn\'t drain me','watch my kids grow up happy','make my mom proud',
  'sleep through the night without worrying','learn to swim properly','own a motorcycle and ride the coast',
  'have friends over for dinner every week','get strong enough to do a pull-up, then ten',
  'write letters to people I love while I still can','see a total eclipse',
];
const WANTS = [
  'a nap that actually fixes me','coffee that never goes cold','one full day with no notifications',
  'to win just one ranked game tonight','pizza and zero responsibilities','my package to arrive early',
  'a hoodie that fits perfect','someone to duo with who isn\'t toxic','the weekend to start right now',
  'a song that hits exactly right','to finish this project I keep avoiding','rain on the window and nowhere to be',
  'a second monitor','my plants to stop dying','a text back from that one person',
  'to feel proud of something this week','breakfast for dinner','a long drive with good music',
  'my back to stop hurting','one honest compliment','to laugh until it hurts',
];
const bots = [];
const usedNames = new Set();
/* Username generator: mimics the patterns real chatters use (lowercase
   mashups, birth years, underscores, fandom words, the odd typo) without
   copying any real person's name. */
const FIRST_NAMES = ['mike','sarah','jake','emma','chris','alex','sam','jordan','taylor','casey','riley','jamie','morgan','drew','kyle','ashley','brian','nicole','kevin','lauren','ryan','megan','justin','amber','tyler','rachel','brandon','kayla','austin','hannah','derek','erin','marcus','julia','nathan','olivia','caleb','mia','ethan','zoe','luke','ava','noah','ella','owen','ruby','leo','nora','adam','lily','ben','grace','tom','anna','joe','kate','dan','amy','rob','kim','tim','sue','max','ivy','cole','jade','reed','paige','seth','tara','wade','faye','hugo','lena','omar','priya','kenji','yuki','mateo','sofia','ivan','anya','lars','freya','diego','carmen'];
const HANDLE_WORDS = ['boost','drift','clutch','pixel','loot','respawn','vtec','civic','turbo','apex','nova','echo','static','velvet','midnight','coffee','waffle','pickle','noodle','goblin','wizard','knight','ghost','shadow','storm','ember','frost','solar','lunar','cosmic','rusty','dusty','sleepy','quiet','feral','mellow','brave','lucky','tiny','giant','rapid','sneaky','grumpy','happy','salty','spicy','crispy','soggy','wobbly','chunky','skinny','funky','groovy','retro','vapor','neon','glitch','cipher','orbit','comet','meteor','tundra','harbor','meadow','willow','maple','cedar','birch','stone','river','ocean','desert','canyon','summit','valley','ridge','cliff','cave','forge','anvil','hammer','wrench','gear','piston','axle','rotor','diesel','octane','nitro','slip','grip','quest','raid','dungeon','craft','mine','build','farm','hunt','fish','camp','trail','peak','wave','tide','reef','dune','mesa','grove','fern','moss','pine','oak','elm','ash'];
const HANDLE_SUFFIX = ['tv','plays','live','gg','irl','zone','club','fan','gaming','streams','vibes','arc','era','core','max','pro','god','king','queen','dad','mom','uncle','bro','guy','girl','dude','man','kid','cat','dog','fox','owl','wolf','bear','frog','duck','goat','pig','cow','bee','ant','elk','yak','emu','koi','jay','rex','max','sam','tom','ben','joe','kim','amy','sue','tim','rob','dan','kat','liz','meg','jen','ash','sky','ray','jay','kay','fay','may','joy','hope','faith','grace','rose','lily','iris','ruby','pearl','opal','jade','onyx','flint','slate','basalt'];
const HANDLE_NUMBERS = [2,3,4,5,6,7,8,9,10,11,12,13,17,21,22,23,24,27,33,42,44,55,69,77,88,99,100,101,123,200,300,360,420,500,666,777,888,999,1000,2000,2010,2020,2024];
const PLACES = ['ohio','texas','denver','austin','miami','chicago','seattle','portland','atlanta','phoenix','dallas','boston','vegas','reno','tulsa','omaha','fargo','boise','tampa','orlando','nashville','memphis','louisville','cincy','indy','detroit','milwaukee','minneapolis','nyc','atx','pdx','tucson','fresno','tulsa','wichita','toledo','akron','dayton','lexington','knoxville','chattanooga','savannah','charleston','richmond','norfolk','roanoke','asheville','greenville','columbia','augusta','macon','columbus','montgomery','birmingham','huntsville','jackson','little rock'.replace(' ','')];
function realisticName() {
  const style = Math.random();
  const w = () => pick(HANDLE_WORDS), f = () => pick(FIRST_NAMES), suf = () => pick(HANDLE_SUFFIX);
  const num = () => chance(0.55) ? pick(HANDLE_NUMBERS) : randi(2, 999);
  let name;
  if (style < 0.17) name = f() + randi(1978, 2009);                        // mike1998
  else if (style < 0.27) name = f() + num();                               // sarah42, jake420
  else if (style < 0.39) name = (() => { let a=w(), b=w(); while (b===a) b=w(); return a + b; })() + (chance(0.55) ? num() : '');    // sleepyfrog, boostdrift42
  else if (style < 0.48) name = f() + '_' + w() + (chance(0.3) ? num() : '');                           // sarah_coffee
  else if (style < 0.54) name = (() => { let a=w(), b=w(); while (b===a) b=w(); return a + '_' + b; })() + (chance(0.4) ? num() : '');
  else if (style < 0.60) name = pick(['just','its','im','the','not','real','probably','maybe','definitely','officially']) + f() + (chance(0.5) ? num() : '');
  else if (style < 0.66) name = f() + pick(PLACES) + (chance(0.45) ? num() : ''); // mikeohio
  else if (style < 0.72) name = w() + '_' + suf() + (chance(0.45) ? num() : '');
  else if (style < 0.78) name = f() + suf() + (chance(0.55) ? num() : ''); // jaketv, emmagaming
  else if (style < 0.82) name = f() + f() + (chance(0.55) ? num() : '');    // mikesarah (couple/shared acct)
  else if (style < 0.86) name = pick(['xX','x']) + w() + f() + pick(['Xx','x','']); // old-school
  else if (style < 0.90) name = f()[0] + f() + num();                      // mmike42 initials
  else if (style < 0.93) name = w() + pick(['_ttv','ttv','_tv','tv','_live','live']);
  else if (style < 0.96) name = pick(['cofee','teh','recieve','seperate','definately','occured','wierd','freind','libary','goverment','existance','enviroment','tommorrow','wich','thier','alot','noone','happend','becuase']) + w(); // typo names
  else if (style < 0.98) name = (() => { const base = w(); const i = base.search(/[aeo]/); return i < 0 ? base : base.slice(0,i) + ({a:'4',e:'3',o:'0'})[base[i]] + base.slice(i+1); })() + (chance(0.5) ? num() : ''); // leet-lite, rare
  else name = w() + randi(100, 9999);
  name = name.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 24);
  if (name.length < 4) name += randi(10, 99);
  // Real chat capitalization: mostly lowercase, some Capitalized, rare ALL CAPS / CamelCase
  const cap = Math.random();
  if (!name.startsWith('xX') && cap < 0.07) name = name[0].toUpperCase() + name.slice(1);
  else if (cap < 0.085) name = name.toUpperCase();
  else if (cap < 0.11) name = name.replace(/_([a-z])/g, (m, c) => c.toUpperCase()).replace(/^./, (c) => c.toUpperCase());
  return name;
}
function makeBot(preset) {
  let name = preset && preset.name;
  if (!name) {
    do { name = realisticName(); } while (usedNames.has(name.toLowerCase()));
  }
  if (usedNames.has(name.toLowerCase())) return bots.find((b) => b.name.toLowerCase() === name.toLowerCase());
  usedNames.add(name.toLowerCase());
  const arch = (preset && preset.arch) || pick(ARCHETYPES);
  const roll = Math.random();
  const badge = (preset && preset.badge) || (roll < 0.03 ? '🛡' : roll < 0.10 ? '⭐' : roll < 0.16 ? '💎' : roll < 0.22 ? '👑' : '');
  const bot = {
    name, color: (preset && preset.color) || pick(COLORS), arch, badge,
    dream: (preset && preset.dream) || pick(DREAMS), want: pick(WANTS),
    activity: (preset && preset.activity) || (arch === 'lurker' ? rand(0.05, 0.3) : arch === 'regular' || arch === 'hype' ? rand(1.2, 2.4) : rand(0.4, 1.4)),
    msgs: (preset && preset.msgs) || 0, joinedAt: Date.now(), mood: rand(-1, 1), lastMsg: '', greeted: false,
    custom: !!(preset && preset.custom), visits: (preset && preset.visits) || 1,
    firstSeen: (preset && preset.firstSeen) || Date.now(),
  };
  bots.push(bot);
  return bot;
}
/* Persistent regulars + custom crowd, remembered between streams */
function loadSavedCrowd() {
  let loaded = 0;
  try {
    for (const p of JSON.parse(localStorage.getItem('streamsim-regulars') || '[]')) {
      makeBot({ ...p, visits: (p.visits || 1) + 1 }); loaded++;
    }
    for (const p of JSON.parse(localStorage.getItem('streamsim-custom') || '[]')) {
      makeBot({ ...p, custom: true, activity: 1.8 }); loaded++;
    }
  } catch {}
  return loaded;
}
function saveRegulars() {
  try {
    const top = bots.filter((b) => !b.custom && b.msgs >= 3)
      .sort((a, b) => b.msgs - a.msgs).slice(0, 60)
      .map((b) => ({ name: b.name, color: b.color, arch: b.arch, badge: b.badge, dream: b.dream, msgs: b.msgs, visits: b.visits, firstSeen: b.firstSeen }));
    localStorage.setItem('streamsim-regulars', JSON.stringify(top));
  } catch {}
}
const savedCrowdCount = loadSavedCrowd();
setInterval(saveRegulars, 30000);
window.addEventListener('beforeunload', saveRegulars);
while (bots.length < 220) makeBot();
function pickBot() {
  // weighted by activity; occasionally a brand-new face shows up
  if (chance(0.04)) return makeBot();
  let total = 0;
  for (const b of bots) total += b.activity;
  let r = Math.random() * total;
  for (const b of bots) { r -= b.activity; if (r <= 0) return b; }
  return pick(bots);
}

/* ---------------- message templates ---------------- */
const EMOTES = ['PogChamp','KEKW','LUL','monkaS','o7','<3','Pog','HYPERCLAP','PepeHands','catJAM','BASED','W','GG','letsgooo','PogU','Sadge','Aware','peepoHappy','EZ','Clap','🔥','😂','👀','💜','✨','🙌','😭','🤯'];
const emoteSpam = () => Array.from({ length: randi(2, 6) }, () => pick(EMOTES)).join(' ');
const P = () => S.profile;
const nm = () => P().name || 'streamer';

const REACT = [
  () => pick(['wait what just happened','did anyone else see that','okay that was clean','no way','HELLO??','that was actually insane','clip it. CLIP IT','bro is locked in today','the focus right now','I felt that one','smooth. very smooth','that timing though','how did that work','my heart is racing and I\'m just watching','this is the run, I can feel it','absolute cinema','the way my jaw dropped','okay okay okay','W stream moment','I blinked and everything changed']),
  () => pick(['the vibes are immaculate rn','this is so cozy to watch','I could watch this all night','background stream of the year','this is my comfort stream now','the pacing today is perfect','something about this stream just calms me down','peak content and it\'s not even close','I came for 5 minutes, it\'s been an hour']),
  () => S.scene.aiDesc ? pick([`the ${S.scene.aiDesc} is sending me`,`not the ${S.scene.aiDesc} 💀`,`${S.scene.aiDesc} — iconic`,`okay but the ${S.scene.aiDesc} though`]) : pick(['look at the screen rn','the colors on screen rn are wild','this part looks so good','the lighting here is perfect']),
  () => pick(['chat are we seeing this','someone explain what I just witnessed','I need a replay of that','that deserves a round of applause','standing ovation from my couch','10/10 no notes','and the crowd goes mild... jk WILD','this is why I never miss a stream']),
];
const EVENT_LINES = {
  bigplay: ['THAT WAS INSANE','POGCHAMP','NO WAYYYY','CLIP IT NOW','HE DID THAT','absolute legend behavior','my jaw is on the floor','that\'s the play of the week','W W W W','I screamed irl','HOW','teach me your ways','that was frame perfect','goated'],
  fail: ['💀💀💀','oh nooo','F in the chat','we don\'t talk about that one','it happens to the best of us','KEKW','the confidence before it happened though','rip','F','that hurt to watch','shake it off, next one','I felt that in my soul','classic'],
  funny: ['😂😂😂','I\'m crying','KEKW KEKW','stoppp I can\'t breathe','that timing was perfect','my stomach hurts','clip that for the compilation','LUL','I rewound that three times already','comedy gold'],
  quiet: ['this is nice','just vibing with chat','peaceful stream hours','I love these quiet moments','no rush, we\'re here','cozy mode activated','this is exactly what I needed tonight','<3','the calm before something, probably'],
  scary: ['monkaS','I jumped irl','NOPE NOPE NOPE','my heart!!','turn around turn around','I\'m watching through my fingers','that got me good','horror stream arc is real'],
  win: ['GGGGGG','LETS GOOOO','WE WON','champion behavior','that\'s how it\'s done','W stream W streamer','celebration time 🎉','never doubted for a second (I doubted)','victory!!','run it back run it back'],
  scenechange: ['oh new scene','wait where are we now','scene change pog','ooh this looks different','new area lets go','the transition was clean','what is this place','exploring time'],
  action: ['it\'s getting intense','here we go here we go','lock in chat','this part is always chaos','my palms are sweating','focus focus focus','things are HAPPENING'],
  calm: ['chill arc','breathing room','nice and calm now','vibe check: passed','this is the part I relax to'],
  dark: ['why is it so dark in there','I can\'t see anything monkaS','turn a light on pls','spooky lighting hours','the darkness is a character at this point'],
  bright: ['MY EYES','so bright lol','flashbang stream','the sun has entered the chat','sunglasses on'],
  loud: ['that was LOUD','my ears!!','volume warning next time lol','I jumped','the neighbors heard that one'],
  talking: ['he\'s talking lets go','story time?','I love when he explains stuff','chat shhh he\'s cooking','the voice of reason has spoken'],
  silence: ['he\'s focused chat, let him cook','quiet = locked in','thinking hard rn','we wait. we vibe.','the concentration is real','someone say something nice','still here, still watching'],
  raid: ['RAID RAID RAID','welcome raiders!!','hello new friends','we come in peace','raid hype lets gooo','welcome welcome, grab a seat','the cavalry has arrived'],
  greeting: ['hey everyone','hello chat o/','made it! what did I miss','good to be here','hi hi hi','evening all','just got here, vibes look good','o7 reporting for duty'],
};
const ABOUT = [
  () => pick([`${nm()} is genuinely one of my favorite streamers`,`the consistency from ${nm()} lately is unmatched`,`${nm()} never misses, it\'s actually impressive`,`we don\'t deserve ${nm()} honestly`,`${nm()} appreciation post`,`been watching ${nm()} for a while now, never gets old`,`${nm()} has the best energy, not forced at all`,`this is why ${nm()} is my comfort streamer`]),
  () => P().doing ? pick([`watching ${nm()} ${P().doing} is my whole evening plan`,`the ${P().doing} arc is my favorite arc`,`nobody does ${P().doing} like ${nm()} does`,`I learn something every time ${nm()} is ${P().doing}`]) : pick([`what\'s the plan for today ${nm()}?`,`how long are we streaming today?`,`${nm()} what are we getting into tonight`]),
  () => P().about ? pick([`fun fact chat: ${P().about}`,`respect to ${nm()} — ${P().about}`,`that\'s our streamer: ${P().about}`]) : pick([`${nm()} how was your day fr`,`${nm()} you eating enough? hydrating?`,`reminder for ${nm()}: stretch, water, blink`]),
  () => P().dream ? pick([`rooting for ${nm()} to ${P().dream} fr`,`when ${nm()} finally gets to ${P().dream} I\'ll be here cheering`,`chat we\'re all here until ${nm()} can ${P().dream}`,`${nm()} + ${P().dream} = inevitable`]) : pick([`${nm()} what\'s the dream? like the big one`,`${nm()} where do you see this channel in a year?`,`manifesting big things for ${nm()}`]),
  () => pick([`how are you actually doing today ${nm()}?`,`${nm()} you seem in a good mood today, love to see it`,`proud of you ${nm()}, genuinely`,`${nm()} thanks for streaming, needed this today`,`you make hard days easier ${nm()}, no joke`,`${nm()} the growth lately is real, we see it`]),
  () => pick([`chat, ${nm()} remembered my username last stream and I almost cried`,`regulars check in — who\'s been here longest?`,`I tell everyone about this stream`,`this community is actually wholesome, rare W`,`mods are asleep, post compliments about ${nm()}`]),
];
const DREAM_LINES = [
  (b) => pick([`honestly my dream is to ${b.dream}`,`one day I want to ${b.dream}. one day.`,`chat can I confess something? I really want to ${b.dream}`,`saving up so I can ${b.dream} someday`,`if I could do anything, I\'d ${b.dream}`]),
  (b) => pick([`right now I just want ${b.want}`,`all I want today is ${b.want}`,`manifesting ${b.want} for all of us`,`chat I need ${b.want} and I need it bad`]),
  (b) => pick([`does anyone else dream about this stuff at 2am or just me`,`we\'re all gonna make it chat, I believe that`,`small steps count. that\'s what I tell myself`,`future me is counting on present me, no pressure lol`,`I hope everyone here gets the thing they quietly want`,`your dreams aren\'t too big, your timeline is just yours`,`one year from now we\'ll look back at this chat like wow`]),
  (b) => pick([`${nm()} what do you hope for, like really?`,`chat drop your dreams, I\'ll read every one`,`what\'s everyone working toward right now?`,`if money wasn\'t real, what would you do tomorrow?`,`I hope ${nm()} gets everything he\'s working for`,`we all want the same thing really — a good life and people to share it with`]),
  (b) => pick([`I started working toward my dream this week. tiny step but it counts`,`update: still want to ${b.dream}, still scared, doing it anyway`,`told my family I want to ${b.dream} and they actually supported me 😭`,`day 1 of becoming someone who can ${b.dream}`]),
];
const BANTER = [
  (b, recent) => recent ? pick([`@${recent.name} fr though`,`@${recent.name} exactly what I was thinking`,`@${recent.name} you get it`,`@${recent.name} hard agree`,`@${recent.name} wait that\'s actually a good point`,`@${recent.name} lol stop`,`@${recent.name} based`,`@${recent.name} this is why you\'re my favorite chatter`]) : pick(['chat is chat today','love this chat','we are so back','it\'s giving stream of the year']),
  () => pick(['anyone else eating while watching','what\'s everyone snacking on','I should be asleep but here we are','work tomorrow but stream tonight, priorities','my cat is watching too, she says hi','rain outside, stream inside, perfect','who else has this on second monitor','lurking from work, don\'t tell my boss','gym done, stream earned','homework can wait, this cannot']),
  () => emoteSpam(),
  () => pick(['W chat','chat is undefeated','best chat on the platform and it\'s not close','we are a hivemind at this point','the emote timing in this chat is elite','someone clip the chat itself']),
  (b) => b.arch === 'philosopher' ? pick(['we\'re all just watching a rectangle of light together and somehow it matters','strangers being kind in a chat box. maybe we\'re gonna be alright','time is fake but stream night is real','every viewer here chose to be here. that\'s beautiful actually']) : pick(['anyway how\'s everyone\'s week','hope everyone\'s having a decent day','sending good vibes to whoever needs them','check on your friends chat']),
];
const KEYWORD_LINES = [
  [/let'?s go|yes+|won|win|got it|did it/i, ['LETS GOOOO','HE DID IT','W W W','called it!!','never doubted','that\'s our streamer']],
  [/died|dead|lost|fail|oops|damn|shit|crap/i, ['F','oh nooo','rip','shake it off','next one is ours','we go again']],
  [/sorry|my bad/i, ['no sorries in this chat','you\'re good!!','never apologize king','we forgive you instantly','all love here']],
  [/tired|sleep|exhausted/i, ['rest is productive too','take care of yourself first','cozy tired stream hours','we\'ll be here, go rest when you need','sleep schedule? never met her']],
  [/hungry|food|eat|pizza|snack/i, ['food talk lets go','now I\'m hungry too','snack break when','what are we eating chat','order something good, you earned it']],
  [/tomorrow|work|job/i, ['tomorrow can wait, stream now','work arc is brutal','we believe in you for tomorrow','one day at a time']],
  [/car|civic|drive|driving/i, ['car talk!! my favorite','the Civic arc continues','vroom vroom','car guys in chat rise up','that car has seen things']],
  [/music|song|sing|album/i, ['music talk pog','drop the playlist','this song lives in my head now','sing it!!','the taste is immaculate']],
  [/dream|hope|wish|someday|future/i, ['dream talk in chat, my favorite','we\'re all rooting for each other here','someday is closer than it feels','manifesting for everyone here','this is the wholesome content I came for']],
  [/scared|afraid|nervous/i, ['we\'re right here with you','brave streamer hours','you got this, chat has your back','nervous means it matters']],
  [/thank|thanks|appreciate/i, ['we appreciate YOU','no thank YOU','this community >>','grateful hours']],
  [/hello|hey chat|hi everyone|welcome/i, ['HELLOOO','hi hi hi','welcome welcome','o7 o7 o7','hey hey, good to see you']],
  [/love|amazing|awesome|beautiful/i, ['love this energy','wholesome stream alert','<3 <3 <3','the vibes are healing me']],
  [/money|broke|expensive|pay/i, ['money talk is real talk','we\'re all gonna make it','budget gang rise up','manifesting abundance chat']],
  [/birthday/i, ['HAPPY BIRTHDAY 🎉','birthday stream lets gooo','cake in chat 🎂','another year of W']],
  [/rain|weather|cold|hot/i, ['weather check in chat','cozy weather stream','stay warm everyone','perfect stream weather honestly']],
];

/* ---------------- chat rendering + overlay broadcast ---------------- */
const chatEl = $('#chat');
const bc = ('BroadcastChannel' in window) ? new BroadcastChannel('streamsim') : null;
const chatLog = [];
let lastViewerRelay = 0;
function broadcast(obj) {
  try { bc && bc.postMessage(obj); } catch {}
  // Relay to the OBS overlay through the local server (OBS has its own browser)
  if (obj.type === 'viewers') {
    if (Date.now() - lastViewerRelay < 5000) return;
    lastViewerRelay = Date.now();
  }
  fetch('/api/overlay/event', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj),
  }).catch(() => {});
}
function addMsg({ name, color, badge = '', text, kind = '' }) {
  const div = document.createElement('div');
  div.className = 'msg ' + kind;
  if (kind === 'system') {
    div.textContent = text;
  } else {
    const safe = emoteChipify(esc(text)).replace(/@([A-Za-z0-9_]+)/g, '<span class="mention">@$1</span>');
    div.innerHTML = `${badge ? `<span class="badgeIcon">${badge}</span>` : ''}<span class="name" style="color:${color}">${esc(name)}</span><span>: ${safe}</span>`;
  }
  const nearBottom = chatEl.scrollHeight - chatEl.scrollTop - chatEl.clientHeight < 140;
  chatEl.appendChild(div);
  while (chatEl.children.length > (S.perfMode ? 110 : 320)) chatEl.removeChild(chatEl.firstChild);
  if (nearBottom) chatEl.scrollTop = chatEl.scrollHeight;
  if (kind === 'alertMsg') remember('alert', `${name} ${text}`);
  S.stats.msgs++; S.msgTimes.push(Date.now());
  chatLog.push(`[${new Date().toLocaleTimeString()}] ${name}: ${text}`);
  if (chatLog.length > 5000) chatLog.shift();
  broadcast({ type: 'msg', name, color, badge, text, kind });
}
function botSay(bot, text) {
  bot.msgs++; bot.lastMsg = text;
  addMsg({ name: bot.name, color: bot.color, badge: bot.badge, text });
  S.recent.push({ name: bot.name, text, at: Date.now() });
  if (S.recent.length > 30) S.recent.shift();
}
function systemSay(text) { addMsg({ name: 'StreamSim', color: '#9147ff', text, kind: 'system' }); }

let alertQueue = [], alertShowing = false;
function showAlert(title, sub) {
  alertQueue.push({ title, sub });
  broadcast({ type: 'alert', title, sub });
  if (!alertShowing) nextAlert();
}
function nextAlert() {
  const a = alertQueue.shift();
  if (!a) { alertShowing = false; $('#alertBox').hidden = true; return; }
  alertShowing = true;
  const box = $('#alertBox');
  box.innerHTML = `${esc(a.title)}${a.sub ? `<div class="sub">${esc(a.sub)}</div>` : ''}`;
  box.hidden = false;
  setTimeout(nextAlert, 4200);
}

/* ---------------- message generation ---------------- */
function isQuestion(text) {
  return /\?/.test(text) ||
    /^(chat|hey chat|what|why|how|who|when|where|which|should|can|could|do|does|did|is|are|will|would|anyone|anybody)\b/i.test(text.trim()) ||
    /\bchat\b.*\b(think|want|say|agree)\b/i.test(text);
}
/* Lines that prove chat remembers the last 5 minutes */
function contextLine(bot) {
  pruneMemory();
  const events = memoryOf('event').filter((m) => EVENT_LABELS[m.text]);
  const said = memoryOf('said');
  const questions = memoryOf('question');
  const saw = memoryOf('saw');
  const topic = topTopic();
  const options = [];
  if (events.length) {
    const ev = pick(events.slice(-4));
    options.push(() => pick([
      `still thinking about ${EVENT_LABELS[ev.text]} ${ago(ev.at)}`,
      `${EVENT_LABELS[ev.text]} ${ago(ev.at)} lives in my head rent free`,
      `chat remember ${EVENT_LABELS[ev.text]}? because I do`,
      `that was ${ago(ev.at)} and I'm still not over ${EVENT_LABELS[ev.text]}`,
    ]));
  }
  const fails = streakOf('fail'), wins = streakOf('win') + streakOf('bigplay');
  if (fails >= 2) options.push(() => pick([
    `that's ${fails} rough ones in a few minutes, we bounce back though`,
    'the comeback arc is loading, I can feel it',
    `${nm()} is due for a W after those last few`,
  ]));
  if (wins >= 2) options.push(() => pick([
    `${wins} big moments in like five minutes?? ${nm()} is on fire`,
    'this stretch of stream is actually legendary',
    'clip channel is eating good today',
  ]));
  if (said.length) {
    const s = pick(said.slice(-3));
    const quote = s.text.length > 55 ? s.text.slice(0, 55) + '…' : s.text;
    options.push(() => pick([
      `"${quote}" — still true btw`,
      `when ${nm()} said "${quote}" ${ago(s.at)} I felt that`,
      `going back to what you said ${ago(s.at)} — "${quote}" — expand on that?`,
      `${nm()} you never finished that thought from ${ago(s.at)}`,
    ]));
  }
  if (questions.length) {
    const q = questions[questions.length - 1];
    options.push(() => pick([
      `still thinking about your question from ${ago(q.at)} honestly`,
      `chat never settled that question from earlier lol`,
      `my answer to "${q.text.slice(0, 50)}" is still yes btw`,
    ]));
  }
  if (topic) {
    options.push(() => pick([
      `we've been deep in ${topic} talk for a few minutes now and I'm invested`,
      `${topic} arc continues`,
      `okay but back to ${topic} — where did we land on that?`,
      `this stream went full ${topic} and I respect it`,
      `${nm()} what's the next move with ${topic}?`,
    ]));
  }
  if (saw.length) {
    const s = saw[saw.length - 1];
    options.push(() => pick([
      `the ${s.text} from ${ago(s.at)} was peak`,
      `still see that ${s.text} in my mind`,
    ]));
  }
  if (S.scene.activity === 'intense') options.push(() => pick([
    'it has been nonstop for a bit now, breathe chat',
    'the pace right now compared to a few minutes ago is wild',
  ]));
  if (S.scene.activity === 'calm' && events.some((e) => ['action', 'bigplay', 'scary'].includes(e.text))) {
    options.push(() => pick([
      'calm now after all that chaos a few minutes ago, we earned this',
      'from chaos to cozy in five minutes, this stream has range',
    ]));
  }
  if (P().dream && topic) options.push(() => pick([
    `all this ${topic} talk and I'm just rooting for ${nm()} to ${P().dream}`,
    `one step closer to ${P().dream}, that's what I see`,
  ]));
  options.push(() => pick([
    `been here a bit now and this stream keeps getting better`,
    `${nm()} how are YOU holding up, it's been a while`,
    'chat check-in: everyone still good?',
  ]));
  return pick(options)();
}

/* Lines anchored to something specific happening right now: words on
   screen, what you just said, the scene color/activity, your title. */
const STOPWORDS = new Set('the and for with that this from have just like what when then than them they your yours about there their would could should really very much more some into over under again once here where which while being been were will wont cant dont didnt doesnt isnt arent wasnt havent hasnt hadnt lets thats whats heres gonna wanna gotta kinda sorta yeah okay right well also even still back down out off per via etc one two get got getting make made take took see saw look looking know think thing things stuff way lot bit'.split(' '));
function contentWords(text) {
  return [...new Set(String(text).toLowerCase().replace(/[^a-z0-9' ]/g, ' ').split(/\s+/)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w)))];
}
function freshAnchors() {
  const a = [];
  if (S.scene.screenWords.length && Date.now() - S.scene.screenAt < 90000) a.push('screen');
  const said = memoryOf('said');
  if (said.length && Date.now() - said[said.length - 1].at < 180000) a.push('said');
  if (S.scene.aiDesc) a.push('aidesc');
  if (S.scene.colorName && S.scene.sat > 26) a.push('color');
  if (P().doing) a.push('doing');
  if (S.title) a.push('title');
  return a;
}
function anchoredLine(bot) {
  const anchors = freshAnchors();
  if (!anchors.length) return null;
  const kind = pick(anchors);
  if (kind === 'screen') {
    const phrase = S.scene.screenText;
    const word = pick(S.scene.screenWords);
    return pick([
      `wait it literally says "${phrase}" on screen rn`,
      `"${phrase}" — chat are we reading this`,
      `the ${word} part is where it gets interesting`,
      `okay but what does the ${word} mean though`,
      `${nm()} explain the ${word} thing pls`,
      `I've been staring at "${phrase}" for a minute now`,
      `that ${word} is doing a lot of work on screen rn`,
    ]);
  }
  if (kind === 'said') {
    const said = memoryOf('said');
    const last = said[said.length - 1];
    const words = contentWords(last.text);
    const word = words.length ? pick(words) : null;
    return word ? pick([
      `wait go back to the ${word} thing`,
      `the ${word} part — say more about that`,
      `${word}?? chat we need details`,
      `okay but the ${word} though. expand.`,
      `I've been thinking about the ${word} since you said it`,
      `chat, ${word}. discuss.`,
    ]) : pick(['say more about that','wait expand on that','chat he\'s onto something']);
  }
  if (kind === 'aidesc') return pick([
    `the ${S.scene.aiDesc} rn is actually perfect`,
    `not the ${S.scene.aiDesc} again 💀`,
    `okay the ${S.scene.aiDesc} is the whole stream at this point`,
    `${S.scene.aiDesc} arc continues`,
  ]);
  if (kind === 'color') return pick([
    `that ${S.scene.colorName} glow on screen rn is immaculate`,
    `the whole screen is ${S.scene.colorName} and I love it`,
    `${S.scene.colorName} era of the stream`,
    `why does the ${S.scene.colorName} lighting look so good`,
  ]);
  if (kind === 'doing') return pick([
    `the ${P().doing} is going well today chat`,
    `watching ${nm()} ${P().doing} never gets old`,
    `${P().doing} update when`,
    `how long have you been ${P().doing} now ${nm()}?`,
  ]);
  return pick([
    `"${S.title}" is a perfect title for this stream btw`,
    `the title brought me in, staying for ${nm()}`,
    `chat the title is not lying today`,
  ]);
}
function generateLine(bot) {
  if (S.chant && Date.now() < S.chant.until && chance(0.75)) {
    return S.chant.text + (chance(0.5) ? ' ' + pick(EMOTES) : '') + (chance(0.3) ? ' ' + S.chant.text : '');
  }
  // Anchor-first: most lines tie to the screen, your words, or the last
  // 5 minutes. Generic filler only fills the gaps.
  if (chance(0.07)) { const ll = loreLine(); if (ll) return ll; }
  if (chance(0.16)) { const pl = packLine(); if (pl) return pl; }
  if (chance(0.10)) { const ll2 = localizedLine(); if (ll2) return ll2; }
  if (chance(0.08)) { const pg = pluginLine(); if (pg) return pg; }
  if (chance(0.05)) return emoteLine();
  if (chance(0.04)) return daypartLine();
  const anchored = anchoredLine(bot);
  if (anchored && chance(0.62)) return anchored;
  if (S.memory.length >= 2 && chance(0.55)) return contextLine(bot);
  const m = S.mix;
  const total = m.react + m.about + m.dreams + m.banter || 1;
  let r = Math.random() * total;
  const recent = S.recent.length ? pick(S.recent.slice(-8)) : null;
  if ((r -= m.react) < 0) {
    if (bot.arch === 'emote' && chance(0.6)) return emoteSpam();
    return pick(REACT)();
  }
  if ((r -= m.about) < 0) return pick(ABOUT)();
  if ((r -= m.dreams) < 0) return pick(DREAM_LINES)(bot);
  return pick(BANTER)(bot, recent && recent.name !== bot.name ? recent : null);
}
const burstQueue = []; // {at, text|null, event|null}
function queueBurst(lines, spreadMs = 6000) {
  lines.forEach((text) => burstQueue.push({ at: Date.now() + Math.random() * spreadMs, text }));
}
const EVENT_LABELS = {
  bigplay: 'a huge play', fail: 'that fail', funny: 'that funny moment', quiet: 'the quiet moment',
  scary: 'the scary part', win: 'the win', scenechange: 'the scene change', action: 'things heating up',
  calm: 'the calm stretch', dark: 'the dark part', bright: 'the bright flash', loud: 'that loud moment',
  talking: 'you talking to us', silence: 'the focused silence', raid: 'the raid', greeting: 'everyone arriving',
};
function pushEvent(type, count) {
  remember('event', type);
  const lines = EVENT_LINES[type] || EVENT_LINES.action;
  const n = count || clamp(Math.round(Math.log10(S.viewers + 10) * rand(2.5, 5)), 3, 22);
  const out = [];
  for (let i = 0; i < n; i++) out.push(chance(0.25) ? emoteSpam() : pick(lines));
  queueBurst(out, type === 'raid' ? 9000 : 5500);
  S.hype = clamp(S.hype + (type === 'quiet' || type === 'calm' ? -0.2 : 0.55), 0, 3);
  S.scene.lastEventAt = Date.now();
}

/* ---------------- scheduler ---------------- */
let msgAccumulator = 0, lastTick = Date.now();
setInterval(() => {
  const now = Date.now();
  const dt = (now - lastTick) / 1000; lastTick = now;
  S.hype = Math.max(0, S.hype - dt * 0.06);
  // due burst messages first
  for (let i = burstQueue.length - 1; i >= 0; i--) {
    if (burstQueue[i].at <= now && !S.paused) {
      botSay(pickBot(), burstQueue[i].text);
      burstQueue.splice(i, 1);
    }
  }
  if (S.paused) return;
  const speedFactor = 0.15 + (S.chatSpeed / 100) * 2.6;
  let rate = (0.06 + Math.pow(Math.log10(S.viewers + 1), 2) * 0.42) * speedFactor * (1 + S.hype * 0.9);
  rate = clamp(rate * flowMultiplier() * (S.slowMode ? 0.35 : 1), 0.02, 13);
  msgAccumulator += rate * dt;
  while (msgAccumulator >= 1) {
    msgAccumulator -= 1;
    const bot = pickBot();
    if (!bot.greeted && chance(0.5)) {
      bot.greeted = true;
      botSay(bot, bot.visits > 1 && bot.msgs > 5
        ? pick(['back again, missed this stream', 'returning regular reporting in o/', 'day ' + bot.visits + ' of watching ' + nm() + ', still here', 'hello again chat, good to see familiar names'])
        : chance(0.3) ? pick(['first time here, found this stream randomly and I\'m staying','new here! what did I miss','first stream, hi everyone','lurked for a week, finally chatting']) : pick(EVENT_LINES.greeting));
    }
    else botSay(bot, generateLine(bot));
  }
}, 250);

/* ---------------- viewers + follows/subs/bits ---------------- */
setInterval(() => {
  const drift = (S.target - S.viewers) * 0.06;
  const swell = Math.sin(Date.now() / 240000) * S.target * 0.03;
  const noise = S.viewers * rand(-0.012, 0.014) + rand(-1.5, 2) + (swell - (S._lastSwell || 0));
  S._lastSwell = swell;
  S.viewers = Math.max(0, S.viewers + drift + noise + S.hype * S.target * 0.004);
  $('#viewerCount').textContent = fmt(S.viewers);
  $('#channelViewers').textContent = fmt(S.viewers);
  broadcast({ type: 'viewers', n: Math.round(S.viewers) });
  const active = Math.min(Math.round(S.viewers), bots.filter((b) => b.msgs > 0).length + randi(3, 18));
  $('#chatterCount').textContent = S.viewers > 0 ? `${fmt(active)} chatting` : '';
  // organic follows / subs / bits, scaled gently with audience size
  const scale = Math.log10(S.viewers + 1);
  if (chance(0.012 * scale)) {
    S.stats.follows++;
    const b = pickBot();
    addMsg({ name: b.name, color: b.color, badge: '💜', text: pick(['just followed!','followed the stream 💜','new follower here, love the vibes']), kind: 'alertMsg' });
    if (chance(0.4)) showAlert(`💜 ${b.name} just followed!`, 'Welcome to the community');
  }
  if (chance(0.004 * scale * (1 + S.hype))) {
    S.stats.subs++;
    const b = pickBot(); const months = pick([1, 1, 1, 2, 3, 6, 12]);
    const subMsg = pick([`resubbed for ${months} months! ${pick(['still my favorite stream','here for the long run','worth every penny','this community >>'])}`, `just subscribed! ${pick(['take my money','finally subbed, been lurking forever','for the vibes'])}`]);
    addMsg({ name: b.name, color: b.color, badge: '⭐', text: subMsg, kind: 'alertMsg' });
    showAlert(`⭐ ${b.name} ${months > 1 ? `resubscribed ×${months}!` : 'just subscribed!'}`, subMsg.split('! ').slice(1).join('! '));
    queueBurst([pick(['W sub','sub hype!!','welcome to the sub club','lets gooo']), emoteSpam()], 4000);
  }
  if (chance(0.003 * scale * (1 + S.hype))) {
    const bits = pick([50, 100, 100, 200, 500, 1000]);
    S.stats.bits += bits;
    const b = pickBot();
    const cheer = pick(['for the dream fund','keep going!!','this stream deserves it','cheers to everyone chasing something','for good luck']);
    addMsg({ name: b.name, color: b.color, badge: '💎', text: `cheered ${bits} bits — ${cheer}`, kind: 'alertMsg' });
    showAlert(`💎 ${b.name} cheered ${bits} bits!`, cheer);
  }
  $('#statFollows').textContent = fmt(S.stats.follows);
  $('#statSubs').textContent = fmt(S.stats.subs);
  $('#statBits').textContent = fmt(S.stats.bits);
  S.msgTimes = S.msgTimes.filter((t) => now0() - t < 60000);
  $('#statRate').textContent = S.msgTimes.length;
  // Mood changes at most once every 10 minutes — it's a vibe, not a ticker.
  const desiredMood = S.hype > 1.6 ? '🔥 electric' : S.hype > 0.7 ? 'hyped' : S.scene.activity === 'calm' ? 'cozy' : 'locked in';
  if (!S.moodLabel || (desiredMood !== S.moodLabel && Date.now() - (S.moodChangedAt || 0) >= 10 * 60 * 1000)) {
    S.moodLabel = desiredMood;
    S.moodChangedAt = Date.now();
  }
  $('#statMood').textContent = S.moodLabel;
  const up = Math.floor((Date.now() - (S.liveSince || S.startedAt)) / 1000);
  $('#uptime').textContent = `${Math.floor(up / 3600)}:${String(Math.floor(up / 60) % 60).padStart(2, '0')}:${String(up % 60).padStart(2, '0')}`;
  function now0() { return Date.now(); }
}, 1000);

// viewer graph
setInterval(() => {
  S.viewerHistory.push(S.viewers);
  if (S.viewerHistory.length > 90) S.viewerHistory.shift();
  const c = $('#viewerGraph'), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  const max = Math.max(...S.viewerHistory, 10) * 1.15;
  ctx.beginPath();
  S.viewerHistory.forEach((v, i) => {
    const x = (i / 89) * c.width, y = c.height - 3 - (v / max) * (c.height - 8);
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  const accent = typeof getComputedStyle === 'function'
    ? getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() : '';
  const isHex = /^#[0-9a-f]{6}$/i.test(accent);
  ctx.strokeStyle = isHex ? accent : '#9147ff'; ctx.lineWidth = 2; ctx.stroke();
  ctx.lineTo(c.width, c.height); ctx.lineTo(0, c.height); ctx.closePath();
  ctx.fillStyle = isHex ? accent + '2e' : 'rgba(145,71,255,.18)'; ctx.fill();
}, 2000);

function setLive(on, label) {
  S.live = on;
  if (on && !S.liveSince) S.liveSince = Date.now();
  const badge = $('#liveBadge');
  badge.textContent = on ? '● LIVE' : 'OFFLINE';
  badge.classList.toggle('off', !on);
  $('#stagePlaceholder').style.display = on ? 'none' : 'flex';
  if (on && label) systemSay(label);
}

/* ---------------- sources: RTMP / camera / screen / demo ---------------- */
const video = $('#stage');
let currentStream = null, hls = null, rtmpLive = false, demoRunning = false, demoPhase = 'calm';

function stopStream() {
  if (currentStream) { currentStream.getTracks().forEach((t) => t.stop()); currentStream = null; }
  if (hls) { hls.destroy(); hls = null; }
  video.removeAttribute('src'); video.srcObject = null;
  demoRunning = false;
  $('#demoCanvas').hidden = true; video.hidden = false;
}
function playHls() {
  const url = '/stream/live.m3u8?t=' + Date.now();
  if (window.Hls && Hls.isSupported()) {
    hls = new Hls({ liveSyncDurationCount: 2, maxBufferLength: 6 });
    hls.loadSource(url); hls.attachMedia(video);
    hls.on(Hls.Events.MANIFEST_PARSED, () => video.play().catch(() => {}));
    hls.on(Hls.Events.ERROR, (e, d) => { if (d.fatal && S.source === 'rtmp' && rtmpLive) setTimeout(() => { if (S.source === 'rtmp') playHls(); }, 2500); });
  } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
    video.src = url; video.play().catch(() => {});
  }
}
async function pollRtmp() {
  try {
    const st = await (await fetch('/api/status')).json();
    const was = rtmpLive;
    rtmpLive = st.ingest === 'live';
    $('#rtmpStatus').textContent = rtmpLive
      ? '🟢 OBS is streaming into StreamSim — chat is watching'
      : 'waiting for OBS… (hit Start Streaming in OBS)';
    if (rtmpLive && !was && S.source === 'rtmp') { stopStream(); playHls(); setLive(true, '📡 OBS stream connected — chat can see you now'); pushEvent('greeting', 8); }
    if (!rtmpLive && was && S.source === 'rtmp') { setLive(false); systemSay('OBS stream ended. Chat is still here hanging out.'); }
  } catch { $('#rtmpStatus').textContent = 'server not reachable — is start.bat still running?'; }
}
setInterval(pollRtmp, 2000); pollRtmp();

$$('#sourceTabs button').forEach((btn) => btn.addEventListener('click', () => {
  $$('#sourceTabs button').forEach((b) => b.classList.toggle('active', b === btn));
  S.source = btn.dataset.src;
  ['rtmp', 'cam', 'screen', 'demo'].forEach((k) => { $('#panel-' + k).hidden = k !== S.source; });
  if (S.source !== 'demo' && demoRunning) { stopStream(); setLive(false); }
  if (S.source === 'rtmp' && rtmpLive) { stopStream(); playHls(); setLive(true); }
}));

async function startCamera(deviceId) {
  try {
    stopStream();
    currentStream = await navigator.mediaDevices.getUserMedia({
      video: deviceId ? { deviceId: { exact: deviceId }, width: { ideal: 1280 } } : { width: { ideal: 1280 } },
      audio: false,
    });
    video.srcObject = currentStream;
    await video.play();
    setLive(true, '🎥 Camera live — chat is watching');
    pushEvent('greeting', 7);
    const devices = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
    const sel = $('#camSelect');
    sel.innerHTML = devices.map((d, i) => `<option value="${d.deviceId}">${esc(d.label || 'Camera ' + (i + 1))}</option>`).join('');
    sel.hidden = devices.length < 2;
    if (deviceId) sel.value = deviceId;
  } catch (e) { systemSay('Camera blocked: ' + e.message + ' — allow camera access in Chrome and try again.'); }
}
$('#camStart').addEventListener('click', () => startCamera());
$('#camSelect').addEventListener('change', (e) => startCamera(e.target.value));

$('#screenStart').addEventListener('click', async () => {
  try {
    stopStream();
    currentStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
    video.srcObject = currentStream;
    await video.play();
    setLive(true, '🖥 Screen shared — chat is watching');
    pushEvent('greeting', 7);
    attachAudioAnalyser(currentStream);
    currentStream.getVideoTracks()[0].addEventListener('ended', () => { setLive(false); systemSay('Screen share ended.'); });
  } catch (e) { systemSay('Screen share cancelled or blocked.'); }
});

/* Demo scene: a fake little game with calm / fight / victory phases */
$('#demoStart').addEventListener('click', () => {
  stopStream();
  demoRunning = true;
  video.hidden = true;
  const c = $('#demoCanvas'); c.hidden = false;
  setLive(true, '🎮 Demo scene live — chat is watching the fake game');
  pushEvent('greeting', 8);
  const ctx = c.getContext('2d');
  let t = 0, phaseUntil = Date.now() + 9000, heroX = 200, enemies = [];
  const phases = ['calm', 'fight', 'calm', 'fight', 'victory'];
  let phaseIdx = 0;
  (function frame() {
    if (!demoRunning) return;
    t += 0.016;
    if (Date.now() > phaseUntil) {
      phaseIdx = (phaseIdx + 1) % phases.length;
      demoPhase = phases[phaseIdx];
      phaseUntil = Date.now() + (demoPhase === 'victory' ? 5000 : rand(8000, 13000));
      if (demoPhase === 'fight') { enemies = Array.from({ length: 7 }, () => ({ x: rand(500, 900), y: rand(300, 440), hp: 3 })); pushEvent('action'); }
      if (demoPhase === 'victory') pushEvent('win');
      if (demoPhase === 'calm') pushEvent('calm', 4);
    }
    const sky = ctx.createLinearGradient(0, 0, 0, 540);
    if (demoPhase === 'victory') { sky.addColorStop(0, '#3a2a00'); sky.addColorStop(1, '#7a5200'); }
    else if (demoPhase === 'fight') { sky.addColorStop(0, '#2a0a1e'); sky.addColorStop(1, '#4a1030'); }
    else { sky.addColorStop(0, '#0d2137'); sky.addColorStop(1, '#1d4a5f'); }
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 960, 540);
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    for (let i = 0; i < 40; i++) ctx.fillRect((i * 137) % 960, (i * 89) % 240, 2, 2);
    ctx.fillStyle = '#12291c'; ctx.fillRect(0, 440, 960, 100);
    ctx.fillStyle = '#1d4030';
    for (let i = 0; i < 12; i++) { const x = (i * 83 + (t * (demoPhase === 'fight' ? 60 : 14)) % 83); ctx.fillRect(960 - x, 380, 14, 70); }
    heroX = 240 + Math.sin(t * (demoPhase === 'fight' ? 3.2 : 0.7)) * (demoPhase === 'fight' ? 130 : 50);
    const heroY = 400 + Math.abs(Math.sin(t * (demoPhase === 'fight' ? 7 : 2))) * -26;
    ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(heroX, heroY, 24, 0, 7); ctx.fill();
    ctx.fillStyle = '#222'; ctx.fillRect(heroX - 3, heroY - 8, 6, 6); ctx.fillRect(heroX + 10, heroY - 8, 6, 6);
    if (demoPhase === 'fight') {
      enemies.forEach((e) => {
        e.x -= rand(0.6, 2.2); if (e.x < 60) e.x = rand(820, 940);
        ctx.fillStyle = '#e5484d'; ctx.beginPath(); ctx.arc(e.x, e.y + Math.sin(t * 6 + e.x) * 8, 19, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillRect(e.x - 8, e.y - 6, 5, 5); ctx.fillRect(e.x + 4, e.y - 6, 5, 5);
      });
      ctx.strokeStyle = 'rgba(255,220,80,.9)'; ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const e = pick(enemies); if (!e) break;
        ctx.beginPath(); ctx.moveTo(heroX + 22, heroY); ctx.lineTo(e.x, e.y); ctx.stroke();
      }
      if (chance(0.012)) pushEvent(chance(0.7) ? 'bigplay' : 'fail', randi(4, 9));
    }
    ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.font = 'bold 30px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(demoPhase === 'victory' ? '🏆 VICTORY!' : demoPhase === 'fight' ? '⚔ BOSS FIGHT' : '🌙 exploring…', 480, 64);
    ctx.font = '16px sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.65)';
    ctx.fillText('StreamSim demo scene — chat is reacting to this', 480, 92);
    requestAnimationFrame(frame);
  })();
});

/* ---------------- frame analysis: what the bots "see" ---------------- */
const sampleCanvas = document.createElement('canvas'); sampleCanvas.width = 64; sampleCanvas.height = 36;
let prevGray = null, calmSince = Date.now(), eventCooldowns = {};
function fireSceneEvent(type, count) {
  const now = Date.now();
  if (eventCooldowns[type] && now - eventCooldowns[type] < 45000) return;
  eventCooldowns[type] = now;
  pushEvent(type, count);
}
function colorNameOf(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (mx - mn < 18) return mx > 190 ? 'white' : mx < 60 ? 'black' : 'gray';
  let h;
  if (mx === r) h = ((g - b) / (mx - mn)) % 6;
  else if (mx === g) h = (b - r) / (mx - mn) + 2;
  else h = (r - g) / (mx - mn) + 4;
  h *= 60; if (h < 0) h += 360;
  return h < 15 || h >= 345 ? 'red' : h < 45 ? 'orange' : h < 70 ? 'yellow' : h < 160 ? 'green' : h < 200 ? 'teal' : h < 255 ? 'blue' : h < 290 ? 'purple' : 'pink';
}
function analyzeFrame(source, w, h) {
  if (!w || !h) return;
  const ctx = sampleCanvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, 64, 36);
  const d = ctx.getImageData(0, 0, 64, 36).data;
  let bright = 0, sat = 0, motion = 0, sumR = 0, sumG = 0, sumB = 0;
  const gray = new Float32Array(64 * 36);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    gray[p] = lum; bright += lum;
    sat += Math.max(r, g, b) - Math.min(r, g, b); sumR += r; sumG += g; sumB += b;
    if (prevGray) motion += Math.abs(lum - prevGray[p]);
  }
  const n = 64 * 36;
  bright /= n; sat /= n; motion = prevGray ? motion / n : 0;
  prevGray = gray;
  S.scene.brightness = bright; S.scene.sat = sat; S.scene.motion = motion;
  S.scene.colorName = colorNameOf(sumR / n, sumG / n, sumB / n);
  const was = S.scene.activity;
  S.scene.activity = motion > 16 ? 'intense' : motion > 6 ? 'active' : 'calm';
  if (!S.live) return;
  if (motion > 42) fireSceneEvent('scenechange');
  else if (S.scene.activity === 'intense' && was !== 'intense') fireSceneEvent('action');
  if (bright < 34) fireSceneEvent('dark', 5);
  if (bright > 198) fireSceneEvent('bright', 5);
  if (motion < 1.6) { if (Date.now() - calmSince > 35000) { fireSceneEvent('calm', 4); calmSince = Date.now(); } }
  else calmSince = Date.now();
}
setInterval(() => {
  if (demoRunning) analyzeFrame($('#demoCanvas'), 960, 540);
  else if (S.source === 'rtmp' && rtmpLive) {
    const img = new Image();
    img.onload = () => analyzeFrame(img, img.width, img.height);
    img.src = '/api/snapshot?t=' + Date.now();
  } else if (video.readyState >= 2 && video.videoWidth) analyzeFrame(video, video.videoWidth, video.videoHeight);
}, 1500);


/* ---------------- on-screen text (OCR) ----------------
   Reads words actually on your stream (menus, scores, titles, signs)
   locally in the browser so chat can reference them. Loads Tesseract.js
   from CDN on first use; if offline/blocked it just stays off. */
let ocrWorker = null, ocrLoading = false, ocrBusy = false;
async function ensureOcr() {
  if (ocrWorker || ocrLoading) return ocrWorker;
  ocrLoading = true;
  try {
    if (!window.Tesseract) {
      await new Promise((res, rej) => {
        const sc = document.createElement('script');
        sc.src = 'vendor/tesseract.min.js'; // bundled — works offline
        sc.onload = res;
        sc.onerror = () => { sc.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js'; sc.onerror = rej; };
        document.head.appendChild(sc);
      });
    }
    try {
      ocrWorker = await window.Tesseract.createWorker('eng', 1, {
        workerPath: 'vendor/worker.min.js',
        corePath: 'vendor/tesseract-core.wasm.js',
        langPath: 'vendor',
        gzip: true,
      });
    } catch {
      ocrWorker = await window.Tesseract.createWorker('eng');
    }
  } catch { ocrWorker = null; }
  ocrLoading = false;
  return ocrWorker;
}
const ocrCanvas = document.createElement('canvas');
async function ocrTick() {
  const toggle = $('#ocrEnabled');
  if (!toggle || !toggle.checked || !S.live || ocrBusy) return;
  let source = null, w = 0, h = 0;
  if (demoRunning) { source = $('#demoCanvas'); w = 960; h = 540; }
  else if (video.readyState >= 2 && video.videoWidth) { source = video; w = video.videoWidth; h = video.videoHeight; }
  else if (S.source === 'rtmp' && rtmpLive) {
    const img = new Image();
    await new Promise((res) => { img.onload = res; img.onerror = res; img.src = '/api/snapshot?t=' + Date.now(); });
    if (img.width) { source = img; w = img.width; h = img.height; }
  }
  if (!source) return;
  const worker = await ensureOcr();
  if (!worker) return;
  ocrBusy = true;
  try {
    ocrCanvas.width = 960; ocrCanvas.height = Math.round(960 * h / w);
    ocrCanvas.getContext('2d').drawImage(source, 0, 0, ocrCanvas.width, ocrCanvas.height);
    const { data } = await worker.recognize(ocrCanvas);
    const lines = (data.text || '').split('\n').map((l) => l.trim())
      .filter((l) => l.length >= 3 && /[a-zA-Z]{3,}/.test(l) && (l.match(/[a-zA-Z]/g) || []).length / l.length > 0.55);
    if (lines.length) {
      const phrase = lines.sort((a, b) => b.length - a.length)[0].replace(/\s+/g, ' ').slice(0, 48);
      const words = contentWords(lines.join(' ')).filter((x) => x.length >= 4);
      if (phrase && phrase !== S.scene.screenText) {
        S.scene.screenText = phrase;
        S.scene.screenWords = words.slice(0, 8);
        S.scene.screenAt = Date.now();
        noteTopics(phrase);
        remember('saw', 'on-screen text: ' + phrase);
      } else if (phrase) S.scene.screenAt = Date.now();
    }
  } catch {}
  ocrBusy = false;
}
setInterval(ocrTick, 7000);

/* audio loudness (screen-share audio) */
let audioCtx = null, analyser = null;
function attachAudioAnalyser(stream) {
  try {
    if (!stream.getAudioTracks().length) return;
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const src = audioCtx.createMediaStreamSource(stream);
    analyser = audioCtx.createAnalyser(); analyser.fftSize = 512;
    src.connect(analyser);
  } catch {}
}
setInterval(() => {
  if (!analyser || !S.live) return;
  const data = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteTimeDomainData(data);
  let sum = 0; for (const v of data) sum += Math.abs(v - 128);
  const level = sum / data.length / 128;
  analyzeSound(level);
  if (level > 0.32) fireSceneEvent('loud', 6);
}, 700);

/* ---------------- mic listener: chat hears your words ---------------- */
let recognition = null, micOn = false;
$('#micBtn').addEventListener('click', () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { $('#micStatus').textContent = 'Speech recognition needs Chrome. Everything else still works.'; return; }
  if (micOn) { micOn = false; recognition && recognition.stop(); $('#micBtn').textContent = '🎙 Start listening to me'; $('#micStatus').textContent = 'Mic listener off.'; $('#heardBar').hidden = true; return; }
  recognition = new SR();
  recognition.continuous = true; recognition.interimResults = true; recognition.lang = 'en-US';
  recognition.onresult = (e) => {
    let interim = '', final = '';
    for (const res of e.results) { if (res.isFinal) final += res[0].transcript; else interim += res[0].transcript; }
    const heard = (final || interim).trim();
    if (heard) { $('#heardBar').hidden = false; $('#heardText').textContent = '“' + heard + '”'; }
    if (final.trim()) onStreamerSpeech(final.trim());
  };
  recognition.onend = () => { if (micOn) { try { recognition.start(); } catch {} } };
  recognition.onerror = (e) => { $('#micStatus').textContent = 'Mic: ' + e.error + (e.error === 'not-allowed' ? ' — allow microphone access in Chrome.' : ''); };
  micOn = true;
  try { recognition.start(); } catch {}
  $('#micBtn').textContent = '⏹ Stop listening';
  $('#micStatus').textContent = 'Listening… talk normally, chat will react to what you say.';
  systemSay('🎙 Mic listener on — chat can hear ' + nm() + ' now');
});
function onStreamerSpeech(text) {
  markQuestionsAnswered();
  S.transcript.push(text); if (S.transcript.length > 12) S.transcript.shift();
  remember(isQuestion(text) ? 'question' : 'said', text);
  noteTopics(text);
  const wasQuiet = Date.now() - S.lastTalkAt > 45000;
  S.lastTalkAt = Date.now(); S.silenceWarned = false;
  if (wasQuiet && S.live) pushEvent('talking', 4);
  for (const [re, lines] of KEYWORD_LINES) {
    if (re.test(text)) { queueBurst([pick(lines), pick(lines), chance(0.5) ? emoteSpam() : pick(lines)], 5000); break; }
  }
  if (isQuestion(text)) answerQuestion(text);
  else if (chance(0.35)) queueBurst([pick([`"${text.slice(0, 60)}" — iconic`, 'he said the thing', 'real talk', 'facts', 'say it louder for the back', 'chat clip that quote'])], 6000);
}
setInterval(() => {
  if (S.live && micOn && !S.silenceWarned && Date.now() - S.lastTalkAt > 90000) {
    S.silenceWarned = true; pushEvent('silence', 4);
  }
}, 10000);

/* ---------------- streamer talks to chat ---------------- */
function answerQuestion(q) {
  const lower = q.toLowerCase();
  const topic = topTopic();
  const events = memoryOf('event').filter((m) => EVENT_LABELS[m.text]);
  const lastEvent = events.length ? events[events.length - 1] : null;
  let answers;
  const orMatch = q.match(/(.+?)\s+or\s+(.+?)\??$/i);
  if (/\b(did you (see|catch)|you (see|saw) that|what happened|remember when)\b/.test(lower)) {
    answers = lastEvent ? [
      `YES. ${EVENT_LABELS[lastEvent.text]} ${ago(lastEvent.at)}?? unforgettable`,
      'saw it, clipped it, framed it',
      `chat saw ${EVENT_LABELS[lastEvent.text]}, we were all here`,
      'how could we forget, it was like two minutes ago',
    ] : ['we saw it!!', 'chat sees everything', 'yes and we have opinions'];
  } else if (/\b(how many|how much|viewer|watching)\b/.test(lower)) {
    answers = [
      `${fmt(S.viewers)} of us and counting`, 'enough to start a small nation',
      'more than yesterday, that\'s what matters', 'all the best people are here',
    ];
  } else if (/\b(how are you|how'?s (chat|everyone|it going)|you (guys )?good)\b/.test(lower)) {
    answers = [
      'thriving honestly', 'better now that you asked', 'cozy and locked in',
      topic ? `deep in ${topic} talk, living our best lives` : 'vibing, thanks for asking',
      'tired but happy to be here', 'we\'re good — how are YOU though?',
    ];
  } else if (/\b(what should|should i|what do i do|next move|what next)\b/.test(lower)) {
    answers = [
      'send it, full send', 'the bold option. always the bold option',
      topic ? `keep going with ${topic}, it\'s working` : 'trust your gut, it got you this far',
      P().dream ? `whatever gets you closer to ${P().dream}` : 'whatever makes future you proud',
      'chat votes: do the thing you\'re scared of', 'one more try, then reassess',
      lastEvent && lastEvent.text === 'fail' ? 'run it back, that fail doesn\'t define you' : 'keep the momentum going',
    ];
  } else if (/\b(dream|hope|wish|want|goal)\b/.test(lower)) {
    answers = [
      'mine is still the same: a quiet life and people I love around',
      'chat dreams check — we\'re all gonna make it',
      P().dream ? `rooting for you to ${P().dream}, that\'s my answer` : 'big dreams only in this chat',
      'small steps every day, that\'s the whole secret',
      'ask me again in a year when I\'ve done it',
    ];
  } else if (/\b(who|anyone|anybody|someone)\b/.test(lower)) {
    answers = [
      'me!!', 'right here o/', 'present and accounted for', 'several of us actually',
      'the regulars know', 'chat is full of volunteers today',
    ];
  } else if (/\b(why|how come)\b/.test(lower)) {
    answers = [
      'because stream magic, that\'s why', 'honestly? vibes',
      topic ? `probably the whole ${topic} thing` : 'the universe works in mysterious ways',
      'we may never know, and that\'s beautiful', 'chat has theories. so many theories',
    ];
  } else if (/\b(when|how long)\b/.test(lower)) {
    answers = [
      'soon. trust.', 'when the time is right', 'not long now, I can feel it',
      'we\'ll be here whenever it happens', 'patience arc, chat',
    ];
  } else if (/^(do|does|did|is|are|can|could|will|would|should)\b/.test(lower) || /\bchat\b/.test(lower)) {
    answers = [
      'yes!!', '100% yes', 'hard yes', 'absolutely', 'no way, opposite',
      'depends honestly', 'chat is split on this one', 'I\'m team yes',
      'voting no but respectfully', 'do it, no regrets',
      topic ? `given the whole ${topic} situation? yes` : 'my gut says go for it',
      'the answer is obviously yes', 'ask me again after coffee lol',
    ];
  } else {
    answers = [
      'good question honestly', topic ? `my take: it all comes back to ${topic}` : 'my take: yes, but make it yours',
      'chat has thoughts on this', 'I\'ve been thinking about this since you brought it up',
      P().dream ? `whatever gets you closer to ${P().dream}` : 'whatever makes you happy fr',
      'poll it! poll it!', 'I trust your judgment on this one', 'both. do both.',
    ];
  }
  const lines = [];
  const n = clamp(Math.round(Math.log10(S.viewers + 10) * rand(3.5, 5.5)), 6, 18);
  for (let i = 0; i < n; i++) {
    if (orMatch && chance(0.7)) {
      lines.push(pick([orMatch[1].split(" ").slice(-2).join(' '), orMatch[2].replace(/\?$/, '')]).trim() +
        pick(['!!', ' all day', ' easy choice', ' no contest', '', ' — final answer']));
    } else lines.push(pick(answers));
  }
  lines.push(pick([
    topic ? `wait, why do you ask — is this about ${topic}?` : 'wait, what made you ask that?',
    'okay but what do YOU think?',
    `${nm()} answer your own question first lol`,
  ]));
  queueBurst(lines, 8000);
  S.hype = clamp(S.hype + 0.4, 0, 3);
}
function streamerSay() {
  const input = $('#streamerInput');
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  addMsg({ name: nm(), color: '#bf94ff', badge: '🎥', text, kind: 'streamer' });
  remember(isQuestion(text) ? 'question' : 'said', text);
  noteTopics(text);
  if (text.startsWith('!') && handleCommand(text, nm())) return;
  const pin = $('#pinned');
  pin.hidden = false;
  pin.innerHTML = `<span class="pinTag">📌 PINNED BY ${esc(nm().toUpperCase())}</span><br>${esc(text)}`;
  broadcast({ type: 'pin', name: nm(), text });
  if (isQuestion(text) || /\bor\b/i.test(text)) answerQuestion(text);
  else {
    for (const [re, lines] of KEYWORD_LINES) if (re.test(text)) { queueBurst([pick(lines), pick(lines)], 4000); return; }
    queueBurst([pick(['real', 'facts', 'W streamer take', 'chat heard that', 'say less', 'noted 📝', 'love that for us'])], 4500);
  }
}
$('#streamerSend').addEventListener('click', streamerSay);
$('#streamerInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') streamerSay(); });

/* ---------------- optional AI brain (vision) ---------------- */
const AI_PRESETS = {
  ollama: { endpoint: 'http://localhost:11434/v1', model: 'moondream' },
  lmstudio: { endpoint: 'http://localhost:1234/v1', model: 'local-model' },
  gemini: { endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.0-flash' },
  openai: { endpoint: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  openrouter: { endpoint: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini' },
  custom: { endpoint: '', model: '' },
};
$('#aiPreset').addEventListener('change', (e) => {
  const p = AI_PRESETS[e.target.value];
  if (p.endpoint) $('#aiEndpoint').value = p.endpoint;
  if (p.model) $('#aiModel').value = p.model;
  saveSettings();
});
function captureFrameDataUrl() {
  const c = document.createElement('canvas'); c.width = 640; c.height = 360;
  const ctx = c.getContext('2d');
  if (demoRunning) ctx.drawImage($('#demoCanvas'), 0, 0, 640, 360);
  else if (video.readyState >= 2 && video.videoWidth) ctx.drawImage(video, 0, 0, 640, 360);
  else return null;
  return c.toDataURL('image/jpeg', 0.72);
}
let aiBusy = false, aiFailures = 0;
async function aiTick() {
  if (!$('#aiEnabled').checked || aiBusy || !S.live) return;
  // RTMP: grab the server's fresh snapshot instead of the laggy preview
  let img = null;
  if (S.source === 'rtmp' && rtmpLive) {
    try {
      const blob = await (await fetch('/api/snapshot?t=' + Date.now())).blob();
      img = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });
    } catch {}
  } else img = captureFrameDataUrl();
  if (!img) return;
  aiBusy = true;
  const prompt = `You are the eyes of a simulated livestream chat watching ${nm()}'s stream titled "${S.title || "untitled stream"}".
${P().doing ? `Streamer is: ${P().doing}. ` : ''}${P().dream ? `Streamer's dream: ${P().dream}. ` : ''}
What happened in the last 5 minutes (chat remembers all of this):
${memorySummary() || '(stream just started)'}
${topTopic() ? `Main topic lately: ${topTopic()}.` : ''}
Look at this frame. Reply with ONLY JSON: {"scene":"short phrase for what is on screen, max 8 words","mood":"one word","lines":["8 short chat messages from different viewers. Mix: react to this exact frame, call back to something from the last 5 minutes above, answer any recent question the streamer asked, talk about the streamer, or share a hope/dream/want. Casual Twitch chat style, varied, some with emotes like PogChamp KEKW <3. No usernames in the text."]}`;
  try {
    const resp = await fetch('/api/ai', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        endpoint: $('#aiEndpoint').value.trim(), apiKey: $('#aiKey').value.trim(),
        model: $('#aiModel').value.trim(), maxTokens: 450,
        messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: img } }] }],
      }),
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error?.message || data.error || ('HTTP ' + resp.status));
    const text = data.choices?.[0]?.message?.content || '';
    const json = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    if (json.scene && json.scene !== S.scene.aiDesc) remember('saw', json.scene);
    if (json.scene) { S.scene.aiDesc = json.scene; S.scene.aiMood = json.mood || ''; noteTopics(json.scene); }
    $('#aiScene').textContent = '👁 AI sees: ' + (json.scene || '—') + (json.mood ? ` · mood: ${json.mood}` : '');
    $('#aiStatus').textContent = '🧠 AI vision on — bots are reacting to the actual frame.';
    aiFailures = 0;
    if (Array.isArray(json.lines)) queueBurst(json.lines.filter((l) => typeof l === 'string' && l.length < 220).slice(0, 8), 16000);
  } catch (e) {
    aiFailures++;
    $('#aiStatus').textContent = '🧠 AI vision error: ' + e.message + ' — bots keep running on motion/light/sound. ' +
      ($('#aiPreset').value === 'ollama' ? 'Is Ollama running with a vision model pulled (ollama pull moondream)?' : 'Check endpoint, model, and key.');
    if (aiFailures >= 3) { $('#aiEnabled').checked = false; $('#aiStatus').textContent += ' Turned AI off after 3 failures — re-enable when fixed.'; saveSettings(); }
  } finally { aiBusy = false; }
}
let aiIntervalMs = 22000, lastAiAt = 0;
setInterval(() => { if (Date.now() - lastAiAt >= aiIntervalMs) { lastAiAt = Date.now(); aiTick(); } }, 2000);
$('#aiInterval').addEventListener('input', (e) => {
  aiIntervalMs = +e.target.value * 1000;
  $('#aiIntervalLabel').textContent = e.target.value + 's';
  saveSettings();
});

/* ---------------- real Twitch chat, synced IN (read-only) ----------------
   Real viewers' messages appear here + in the overlay, and the simulated
   crowd reacts to them. Nothing is posted back to Twitch. */
let twitchWs = null, twitchChannel = '';
function connectTwitch(channel) {
  disconnectTwitch();
  twitchChannel = channel.toLowerCase().replace(/^#/, '').trim();
  if (!twitchChannel) return;
  twitchWs = new WebSocket('wss://irc-ws.chat.twitch.tv:443');
  $('#twitchStatus').textContent = 'Connecting to #' + twitchChannel + '…';
  twitchWs.onopen = () => {
    twitchWs.send('CAP REQ :twitch.tv/tags twitch.tv/commands');
    twitchWs.send('NICK justinfan' + randi(10000, 99999)); // anonymous read-only
    twitchWs.send('JOIN #' + twitchChannel);
  };
  twitchWs.onmessage = (ev) => {
    for (const line of String(ev.data).split('\r\n')) {
      if (!line) continue;
      if (line.startsWith('PING')) { twitchWs.send('PONG :tmi.twitch.tv'); continue; }
      if (line.includes(' 366 ')) { // end of NAMES = joined
        $('#twitchStatus').textContent = '🟣 Synced with twitch.tv/' + twitchChannel + ' — real chat shows here and in the overlay. StreamSim never posts to Twitch.';
        systemSay('🟣 Real Twitch chat connected (#' + twitchChannel + ') — say hi to the real ones, chat!');
        queueBurst(['real ones are here!!', 'welcome real chat o/', 'the crossover episode', 'hello actual humans'], 6000);
        continue;
      }
      const m = line.match(/^(?:@([^ ]+) )?:([^!]+)![^ ]+ PRIVMSG #[^ ]+ :(.+)$/);
      if (m) {
        const tags = Object.fromEntries((m[1] || '').split(';').map((kv) => kv.split('=')));
        const name = tags['display-name'] || m[2];
        const color = tags.color || '#a970ff';
        addMsg({ name, color, badge: '🟣', text: m[3], kind: 'real' });
        remember('real chat', `${name}: ${m[3]}`);
        noteTopics(m[3]);
        S.recent.push({ name, text: m[3], at: Date.now() });
        if (handleCommand(m[3], name)) { /* command answered */ }
        else if (chance(0.55)) queueBurst([pick([`@${name} welcome!!`, `@${name} o/`, `@${name} real one spotted`, `@${name} hi hi, good timing`, `@${name} W take honestly`])], 7000);
        for (const [re, lines] of KEYWORD_LINES) if (re.test(m[3])) { queueBurst([pick(lines)], 6000); break; }
      }
    }
  };
  twitchWs.onclose = () => { if (twitchChannel) $('#twitchStatus').textContent = 'Twitch chat disconnected. Hit Connect to retry.'; };
  twitchWs.onerror = () => { $('#twitchStatus').textContent = 'Could not reach Twitch chat. Check the channel name and your connection.'; };
}
function disconnectTwitch() {
  twitchChannel = '';
  if (twitchWs) { try { twitchWs.close(); } catch {} twitchWs = null; }
}
$('#twitchConnect').addEventListener('click', () => {
  if (twitchWs && twitchChannel) { disconnectTwitch(); $('#twitchStatus').textContent = 'Disconnected from Twitch chat.'; $('#twitchConnect').textContent = 'Connect real chat'; return; }
  connectTwitch($('#twitchChannel').value);
  $('#twitchConnect').textContent = 'Disconnect';
  saveSettings();
});

/* ---------------- controls wiring ---------------- */
const sliderToViewers = (v) => Math.round(Math.pow(10, (v / 100) * 5.3) - 1); // 0 .. ~200K
const viewersToSlider = (n) => clamp(Math.log10(n + 1) / 5.3 * 100, 0, 100);
function setTarget(n, fromSlider) {
  S.target = clamp(Math.round(n) || 0, 0, 1000000);
  $('#viewerTargetLabel').textContent = fmt(S.target);
  $('#viewerExact').value = S.target;
  if (!fromSlider) $('#viewerSlider').value = viewersToSlider(S.target);
}
$('#viewerSlider').addEventListener('input', (e) => setTarget(sliderToViewers(+e.target.value), true));
$('#viewerSet').addEventListener('click', () => setTarget(+$('#viewerExact').value));
$('#chatSpeed').addEventListener('input', (e) => {
  S.chatSpeed = +e.target.value;
  $('#chatSpeedLabel').textContent = S.chatSpeed < 25 ? 'slow & cozy' : S.chatSpeed < 55 ? 'normal' : S.chatSpeed < 80 ? 'busy' : 'unhinged';
  saveSettings();
});
$$('[data-mix]').forEach((el) => el.addEventListener('input', () => {
  S.mix[el.dataset.mix] = +el.value;
  $(`[data-mixlabel="${el.dataset.mix}"]`).textContent = el.value + '%';
  saveSettings();
}));
$('#familyFriendly').addEventListener('change', (e) => { S.familyFriendly = e.target.checked; saveSettings(); });
['profileName', 'profileDoing', 'profileAbout', 'profileDream'].forEach((id) => {
  $('#' + id).addEventListener('input', (e) => {
    S.profile[id.replace('profile', '').toLowerCase()] = e.target.value.trim();
    syncChannelRow();
    saveSettings();
  });
});
function syncChannelRow() {
  $('#channelName').textContent = nm();
  $('#avatarInitial').textContent = (nm()[0] || 'S').toUpperCase();
  $('#channelMeta').textContent = fmt(1200 + S.stats.follows) + ' followers';
}
const THEMES = ['twitch', 'youtube', 'kick', 'midnight', 'sunset'];
function applyTheme(theme) {
  if (!THEMES.includes(theme)) theme = 'twitch';
  S.theme = theme;
  document.documentElement.dataset.theme = theme;
  $$('#themeRow .themeBtn').forEach((b) => b.classList.toggle('active', b.dataset.theme === theme));
  const url = 'http://localhost:8787/overlay.html?theme=' + theme;
  $('#overlayUrl').textContent = url;
  $('#overlayCopy').dataset.copy = url;
  broadcast({ type: 'theme', theme });
}
$$('#themeRow .themeBtn').forEach((b) => b.addEventListener('click', () => { applyTheme(b.dataset.theme); saveSettings(); }));

/* profile picture: resized, stored only in this browser */
function applyAvatar(dataUrl) {
  const img = $('#avatarImg');
  if (dataUrl) { img.src = dataUrl; img.hidden = false; $('#avatarRemove').hidden = false; }
  else { img.removeAttribute('src'); img.hidden = true; $('#avatarRemove').hidden = true; }
}
$('#avatarPick').addEventListener('click', () => $('#avatarFile').click());
$('#avatarFile').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const ctx = c.getContext('2d');
    const side = Math.min(img.width, img.height);
    ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
    const dataUrl = c.toDataURL('image/jpeg', 0.85);
    try { localStorage.setItem('streamsim-avatar', dataUrl); } catch {}
    applyAvatar(dataUrl);
    queueBurst(['new profile pic!!', 'the avatar glow up', 'W pfp', 'looking sharp streamer'], 5000);
    URL.revokeObjectURL(img.src);
  };
  img.src = URL.createObjectURL(file);
});
$('#avatarRemove').addEventListener('click', () => {
  try { localStorage.removeItem('streamsim-avatar'); } catch {}
  applyAvatar(null);
});
$('#streamTitle').addEventListener('input', (e) => { S.title = e.target.value; syncChannelRow(); saveSettings(); });
let following = false;
$('#followBtn').addEventListener('click', (e) => {
  following = !following;
  e.target.textContent = following ? '💜 Following' : '💜 Follow';
  if (following) {
    S.stats.follows++;
    showAlert(`💜 You followed ${nm()}!`, 'Chat approves of this decision');
    queueBurst(['W follow', 'one of us one of us', 'welcome to the community!!', emoteSpam()], 5000);
  }
});
$('#pauseChat').addEventListener('click', (e) => {
  S.paused = !S.paused;
  e.target.textContent = S.paused ? '▶ Resume chat' : '⏸ Pause chat';
  systemSay(S.paused ? 'Chat paused.' : 'Chat resumed — they missed you.');
});
$('#raidBtn').addEventListener('click', () => {
  const size = Math.max(25, Math.round(S.target * rand(0.6, 2.2)));
  const raider = pickBot();
  S.target += size;
  setTarget(S.target);
  showAlert(`🚨 ${raider.name} is raiding with ${fmt(size)} viewers!`, 'Welcome in, raiders!');
  addMsg({ name: raider.name, color: raider.color, badge: '🚨', text: `raided with ${fmt(size)} viewers — heard this is the place to be`, kind: 'alertMsg' });
  pushEvent('raid', 16);
});
$('#hypeBtn').addEventListener('click', () => {
  S.hype = 3;
  showAlert('🔥 HYPE TRAIN — Level 5!', 'Chat is going absolutely feral');
  queueBurst(Array.from({ length: 14 }, () => pick(['HYPE TRAIN', 'CHOO CHOO', emoteSpam(), 'LETS GOOOO', '🔥🔥🔥'])), 7000);
});
$('#chantBtn').addEventListener('click', () => {
  const text = $('#chantText').value.trim().toUpperCase();
  if (!text) return;
  S.chant = { text, until: Date.now() + 25000 };
  queueBurst(Array.from({ length: 10 }, () => text + ' ' + pick(EMOTES)), 6000);
});
$$('[data-moment]').forEach((b) => b.addEventListener('click', () => pushEvent(b.dataset.moment)));
$$('.copyBtn').forEach((b) => b.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied ✓'; }
  catch { b.textContent = 'Copy failed'; }
  setTimeout(() => { b.textContent = 'Copy'; }, 1600);
}));
$('#exportLog').addEventListener('click', () => {
  const blob = new Blob([chatLog.join('\n')], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'streamsim-chat-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.txt';
  a.click(); URL.revokeObjectURL(a.href);
});
$('#clearChat').addEventListener('click', () => { chatEl.innerHTML = ''; broadcast({ type: 'clear' }); systemSay('Chat cleared. Fresh start.'); });
['aiEnabled', 'aiEndpoint', 'aiModel', 'aiKey'].forEach((id) => $('#' + id).addEventListener('change', saveSettings));

/* ---------------- settings persistence ---------------- */
function saveSettings() {
  try {
    localStorage.setItem('streamsim', JSON.stringify({
      target: S.target, chatSpeed: S.chatSpeed, mix: S.mix, profile: S.profile, title: S.title, theme: S.theme,
      familyFriendly: S.familyFriendly,
      ai: { enabled: $('#aiEnabled').checked, preset: $('#aiPreset').value, endpoint: $('#aiEndpoint').value, model: $('#aiModel').value, key: $('#aiKey').value },
      twitchChannel: $('#twitchChannel').value,
      kickChannel: $('#kickChannel').value, ytVideo: $('#ytVideo').value,
      chaos: S.chaos, emoteChips: $('#emoteChips').checked, pack: S.pack, language: S.language,
      tts: $('#ttsEnabled').checked, soundAlerts: $('#soundAlerts').checked,
      aiInterval: Math.round(aiIntervalMs / 1000),
    }));
  } catch {}
}
function loadSettings() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('streamsim') || localStorage.getItem('crowdcast')); } catch {}
  if (saved) {
    Object.assign(S.mix, saved.mix || {});
    Object.assign(S.profile, saved.profile || {});
    S.title = (saved.title && saved.title !== 'just hanging out, come say hi') ? saved.title : '';
    S.theme = saved.theme || 'twitch';
    S.chatSpeed = saved.chatSpeed ?? S.chatSpeed;
    S.familyFriendly = saved.familyFriendly !== false;
    setTarget(saved.target ?? 250);
    $('#profileName').value = S.profile.name || '';
    $('#profileDoing').value = S.profile.doing || '';
    $('#profileAbout').value = S.profile.about || '';
    $('#profileDream').value = S.profile.dream || '';
    $('#streamTitle').value = S.title;
    $('#familyFriendly').checked = S.familyFriendly;
    if (saved.ai) {
      $('#aiEnabled').checked = !!saved.ai.enabled;
      $('#aiPreset').value = saved.ai.preset || 'ollama';
      $('#aiEndpoint').value = saved.ai.endpoint || AI_PRESETS.ollama.endpoint;
      $('#aiModel').value = saved.ai.model || AI_PRESETS.ollama.model;
      $('#aiKey').value = saved.ai.key || '';
      if (saved.ai.enabled) $('#aiStatus').textContent = '🧠 AI vision on — it wakes up when your stream is live.';
    }
    if (saved.twitchChannel) $('#twitchChannel').value = saved.twitchChannel;
    if (saved.kickChannel) $('#kickChannel').value = saved.kickChannel;
    if (saved.ytVideo) $('#ytVideo').value = saved.ytVideo;
    if (saved.chaos != null) { S.chaos = saved.chaos; $('#chaos').value = saved.chaos; $('#chaos').dispatchEvent(new Event('input')); }
    if (saved.emoteChips != null) $('#emoteChips').checked = saved.emoteChips;
    if (saved.tts != null) $('#ttsEnabled').checked = saved.tts;
    if (saved.soundAlerts != null) $('#soundAlerts').checked = saved.soundAlerts;
    if (saved.aiInterval) { $('#aiInterval').value = saved.aiInterval; $('#aiInterval').dispatchEvent(new Event('input')); }
    if (saved.pack) { S.pack = saved.pack; const ps = $('#packSelect'); if (ps) ps.value = saved.pack; }
    if (saved.language) { S.language = saved.language; const ls = $('#langSelect'); if (ls) ls.value = saved.language; }
  } else setTarget(250);
  $('#chatSpeed').value = S.chatSpeed;
  $('#chatSpeed').dispatchEvent(new Event('input'));
  $$('[data-mix]').forEach((el) => { el.value = S.mix[el.dataset.mix]; $(`[data-mixlabel="${el.dataset.mix}"]`).textContent = el.value + '%'; });
}

/* ---------------- chaos, emote chips, TTS, sound alerts ---------------- */
S.chaos = 15;
function chaosify(line) {
  if (S.familyFriendly || S.chaos < 45) return line;
  const p = (S.chaos - 45) / 130;
  if (chance(p)) line = line.toUpperCase();
  if (chance(p * 0.7)) line += pick([' damn', ' holy shit', ' wtf', ' lmao', ' brooo']);
  if (chance(p * 0.5)) line = pick(['bro ', 'dude ', 'nah ', 'wait ']) + line;
  return line;
}
const _botSay = botSay;
botSay = function (bot, text) { _botSay(bot, chaosify(text)); };

function emoteChipify(safeHtml) {
  if (!$('#emoteChips').checked) return safeHtml;
  return safeHtml.replace(/\b(PogChamp|KEKW|LUL|monkaS|Pog|HYPERCLAP|PepeHands|catJAM|BASED|PogU|Sadge|Aware|peepoHappy|EZ|Clap|GG|W)\b/g,
    '<span class="emoteChip">$1</span>');
}

let lastTtsAt = 0;
function ttsSay(text) {
  if (!$('#ttsEnabled').checked || !window.speechSynthesis) return;
  if (Date.now() - lastTtsAt < 4500) return;
  lastTtsAt = Date.now();
  const u = new SpeechSynthesisUtterance(text.replace(/[<*_#]/g, ''));
  u.rate = 1.05;
  speechSynthesis.speak(u);
}
let soundCtx = null;
function playAlertSound(kind) {
  if (!$('#soundAlerts').checked) return;
  try {
    soundCtx = soundCtx || new (window.AudioContext || window.webkitAudioContext)();
    const notes = kind === 'raid' ? [523, 659, 784, 1047] : kind === 'sub' ? [659, 784, 988] : kind === 'bits' ? [988, 1319] : [784, 988];
    notes.forEach((freq, i) => {
      const o = soundCtx.createOscillator(), g = soundCtx.createGain();
      o.type = 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.12, soundCtx.currentTime + i * 0.11);
      g.gain.exponentialRampToValueAtTime(0.001, soundCtx.currentTime + i * 0.11 + 0.28);
      o.connect(g).connect(soundCtx.destination);
      o.start(soundCtx.currentTime + i * 0.11);
      o.stop(soundCtx.currentTime + i * 0.11 + 0.3);
    });
  } catch {}
}
const _showAlert = showAlert;
showAlert = function (title, sub) {
  _showAlert(title, sub);
  playAlertSound(/raid/i.test(title) ? 'raid' : /subscri/i.test(title) ? 'sub' : /bits/i.test(title) ? 'bits' : 'follow');
  ttsSay(title + (sub ? '. ' + sub : ''));
};

/* ---------------- chat commands, polls, predictions, redeems ---------------- */
function modSay(text) {
  const mod = bots.find((b) => b.badge === '🛡') || pickBot();
  setTimeout(() => botSay(mod, text), rand(600, 1600));
}
function handleCommand(text, fromName) {
  const cmd = text.trim().toLowerCase().split(/\s+/)[0];
  const up = Math.floor((Date.now() - (S.liveSince || S.startedAt)) / 60000);
  const replies = {
    '!lurk': `@${fromName} lurk appreciated, we'll keep the stream warm 💜`,
    '!uptime': `${nm()} has been live for ${Math.floor(up / 60)}h ${up % 60}m`,
    '!title': `Stream title: ${S.title || '(untitled — name it above the video!)'}`,
    '!viewers': `${fmt(S.viewers)} viewers and the best chat on the platform`,
    '!dream': P().dream ? `${nm()}'s dream: ${P().dream}. We're all rooting for it.` : `${nm()} hasn't told us the dream yet. Chat, ask nicely.`,
    '!socials': `You're already at the best place. Tell a friend about ${nm()}.`,
    '!discord': 'Discord link is in the panels (chat made this up, but imagine)',
    '!commands': '!lurk !uptime !title !viewers !dream !socials !hype',
    '!hype': null,
  };
  if (!(cmd in replies)) return false;
  if (cmd === '!hype') { $('#hypeBtn').click(); return true; }
  modSay(replies[cmd]);
  remember('said', `${fromName} used ${cmd}`);
  return true;
}

let activePoll = null;
function startPoll(question, optA, optB, kind) {
  if (activePoll) { $('#pollStatus').textContent = 'A poll is already running — let it finish.'; return; }
  activePoll = { question, optA, optB, kind, votesA: 0, votesB: 0, endsAt: Date.now() + 30000 };
  const pin = $('#pinned');
  pin.hidden = false;
  pin.innerHTML = `<span class="pinTag">📊 ${kind === 'prediction' ? 'PREDICTION' : 'POLL'}</span><br>${esc(question)}<br><b>1.</b> ${esc(optA)} &nbsp; <b>2.</b> ${esc(optB)}`;
  broadcast({ type: 'pin', name: kind === 'prediction' ? 'Prediction' : 'Poll', text: `${question} — 1. ${optA}  2. ${optB}` });
  systemSay(`📊 ${kind === 'prediction' ? 'Prediction' : 'Poll'} started: ${question}`);
  const bias = rand(0.3, 0.7);
  const voteTimer = setInterval(() => {
    if (!activePoll) { clearInterval(voteTimer); return; }
    const n = randi(1, Math.max(2, Math.round(Math.log10(S.viewers + 10) * 2)));
    for (let i = 0; i < n; i++) (chance(bias) ? activePoll.votesA++ : activePoll.votesB++);
    if (chance(0.55)) queueBurst([pick(['1', '2', '1!!', '2 all day', optA, optB, 'voting with my heart: ' + (chance(bias) ? '1' : '2')])], 3000);
    const total = activePoll.votesA + activePoll.votesB || 1;
    $('#pollStatus').textContent = `${optA}: ${Math.round(activePoll.votesA / total * 100)}% · ${optB}: ${Math.round(activePoll.votesB / total * 100)}% · ${fmt(total)} votes`;
    if (Date.now() > activePoll.endsAt) {
      clearInterval(voteTimer);
      const winner = activePoll.votesA >= activePoll.votesB ? optA : optB;
      const pct = Math.round(Math.max(activePoll.votesA, activePoll.votesB) / total * 100);
      showAlert(`📊 ${winner} wins with ${pct}%!`, question);
      systemSay(`📊 Poll closed: ${winner} wins (${pct}% of ${fmt(total)} votes)`);
      remember('event', 'poll: ' + winner);
      queueBurst([pick(['democracy works', 'chat has spoken', 'rigged (jk)', 'I voted for the winner btw', 'W poll']), emoteSpam()], 5000);
      activePoll = null;
    }
  }, 2500);
}
$('#pollStart').addEventListener('click', () => {
  const q = $('#pollQuestion').value.trim() || 'What should we do next?';
  startPoll(q, $('#pollOptA').value.trim() || 'Keep going', $('#pollOptB').value.trim() || 'Take a break', 'poll');
});
$('#predictionStart').addEventListener('click', () => {
  startPoll($('#pollQuestion').value.trim() || `Will ${nm()} pull it off?`, 'Yes, easy', 'No way', 'prediction');
});
function redeem(title) {
  const b = pickBot();
  addMsg({ name: b.name, color: b.color, badge: '🟣', text: `redeemed: ${title}`, kind: 'alertMsg' });
  showAlert(`🟣 ${b.name} redeemed`, title);
  queueBurst([pick(['redeem!!', 'chat cares about streamer health', 'do it do it', 'points well spent'])], 4000);
}
$$('[data-redeem]').forEach((btn) => btn.addEventListener('click', () => redeem(btn.dataset.redeem)));
setInterval(() => { if (S.live && chance(0.06)) redeem(pick(['Hydrate! 💧', 'Stretch break! 🙆', 'Posture check 🪑'])); }, 45000);

/* custom crowd import */
$('#customNamesSave').addEventListener('click', () => {
  const lines = $('#customNames').value.split('\n').map((l) => l.trim()).filter(Boolean);
  const saved = [];
  let added = 0;
  for (const line of lines) {
    const [name, arch, dream] = line.split('|').map((s) => (s || '').trim());
    if (!/^[A-Za-z0-9_]{3,25}$/.test(name)) continue;
    const preset = { name, arch: ARCHETYPES.includes(arch) ? arch : 'regular', dream: dream || undefined, custom: true, activity: 1.8, badge: '⭐' };
    saved.push(preset);
    const before = bots.length;
    makeBot(preset);
    if (bots.length > before) added++;
  }
  try { localStorage.setItem('streamsim-custom', JSON.stringify(saved)); } catch {}
  $('#crowdStatus').textContent = added ? `Added ${added} to your crowd — they'll be here every stream.` : 'No new names added (check format: letters, numbers, underscores).';
  if (added) queueBurst(['new faces in chat!!', 'welcome welcome', 'the crowd grows'], 5000);
});
$('#regularsClear').addEventListener('click', () => {
  try { localStorage.removeItem('streamsim-regulars'); } catch {}
  $('#crowdStatus').textContent = 'Saved regulars forgotten. Current chat stays until you reload.';
});

/* chaos + appearance wiring */
$('#chaos').addEventListener('input', (e) => {
  S.chaos = +e.target.value;
  $('#chaosLabel').textContent = S.chaos < 30 ? 'wholesome' : S.chaos < 55 ? 'spicy' : S.chaos < 80 ? 'rowdy' : 'feral';
  if (S.chaos >= 45 && S.familyFriendly) { S.familyFriendly = false; $('#familyFriendly').checked = false; }
  saveSettings();
});
['emoteChips', 'ttsEnabled', 'soundAlerts'].forEach((id) => $('#' + id).addEventListener('change', saveSettings));

/* ---------------- Kick chat sync-in (read-only) ---------------- */
let kickWs = null;
$('#kickConnect').addEventListener('click', async () => {
  if (kickWs) { kickWs.close(); kickWs = null; $('#kickStatus').textContent = 'Disconnected from Kick chat.'; $('#kickConnect').textContent = 'Connect Kick chat'; return; }
  const channel = $('#kickChannel').value.trim().toLowerCase();
  if (!channel) return;
  $('#kickStatus').textContent = 'Looking up ' + channel + '…';
  try {
    const info = await (await fetch('/api/kick?channel=' + encodeURIComponent(channel))).json();
    if (!info.chatroomId) throw new Error(info.error || 'channel not found');
    kickWs = new WebSocket('wss://ws-us2.pusher.com/app/eb1d5f283081a78b932c?protocol=7&client=js&version=8.4.0&flash=false');
    kickWs.onopen = () => kickWs.send(JSON.stringify({ event: 'pusher:subscribe', data: { auth: '', channel: 'chatrooms.' + info.chatroomId + '.v2' } }));
    kickWs.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.event === 'pusher_internal:subscription_succeeded') {
          $('#kickStatus').textContent = '🟢 Synced with kick.com/' + channel + ' — real chat shows here and in the overlay.';
          systemSay('🟢 Real Kick chat connected (#' + channel + ')');
          $('#kickConnect').textContent = 'Disconnect';
        }
        if (msg.event === 'App\\Events\\ChatMessageEvent') {
          const d = JSON.parse(msg.data);
          const name = d.sender?.username || 'kick viewer';
          const text = d.content || '';
          addMsg({ name, color: d.sender?.identity?.color || '#53fc18', badge: '🟢', text, kind: 'real' });
          remember('real chat', `${name}: ${text}`); noteTopics(text);
          if (!handleCommand(text, name) && chance(0.5)) queueBurst([pick([`@${name} welcome!!`, `@${name} o/`, `@${name} real one spotted`])], 7000);
        }
      } catch {}
    };
    kickWs.onerror = () => { $('#kickStatus').textContent = 'Could not reach Kick chat.'; };
    saveSettings();
  } catch (e) { $('#kickStatus').textContent = 'Kick lookup failed: ' + e.message; }
});

/* ---------------- YouTube live chat sync-in (read-only, API key) ---------------- */
let ytTimer = null, ytPageToken = '';
$('#ytConnect').addEventListener('click', async () => {
  if (ytTimer) { clearInterval(ytTimer); ytTimer = null; $('#ytStatus').textContent = 'Disconnected from YouTube chat.'; $('#ytConnect').textContent = 'Connect YouTube chat'; return; }
  const videoId = $('#ytVideo').value.trim(), key = $('#ytKey').value.trim();
  if (!videoId || !key) { $('#ytStatus').textContent = 'Enter the live video ID and your API key first.'; return; }
  $('#ytStatus').textContent = 'Finding the live chat…';
  try {
    const v = await (await fetch(`https://www.googleapis.com/youtube/v3/videos?part=liveStreamingDetails&id=${encodeURIComponent(videoId)}&key=${encodeURIComponent(key)}`)).json();
    const chatId = v.items?.[0]?.liveStreamingDetails?.activeLiveChatId;
    if (!chatId) throw new Error('no active live chat on that video (is it live?)');
    $('#ytStatus').textContent = '🔴 Synced with YouTube live chat — real messages show here and in the overlay.';
    systemSay('🔴 Real YouTube chat connected');
    $('#ytConnect').textContent = 'Disconnect';
    saveSettings();
    let first = true;
    const poll = async () => {
      try {
        const url = `https://www.googleapis.com/youtube/v3/liveChat/messages?liveChatId=${chatId}&part=snippet,authorDetails&key=${encodeURIComponent(key)}` + (ytPageToken ? '&pageToken=' + ytPageToken : '');
        const data = await (await fetch(url)).json();
        ytPageToken = data.nextPageToken || ytPageToken;
        if (!first) {
          for (const item of data.items || []) {
            const name = item.authorDetails?.displayName || 'youtube viewer';
            const text = item.snippet?.displayMessage || '';
            if (!text) continue;
            addMsg({ name, color: '#ff6b6b', badge: '🔴', text, kind: 'real' });
            remember('real chat', `${name}: ${text}`); noteTopics(text);
            if (!handleCommand(text, name) && chance(0.45)) queueBurst([pick([`@${name} welcome!!`, `@${name} o/`])], 7000);
          }
        }
        first = false;
      } catch (e) { $('#ytStatus').textContent = 'YouTube poll error: ' + e.message; }
    };
    poll();
    ytTimer = setInterval(poll, 8000);
  } catch (e) { $('#ytStatus').textContent = 'YouTube connect failed: ' + e.message; }
});

/* ---------------- OBS dock control channel ----------------
   dock.html posts control events through the server relay; act on them here. */
let controlSeq = null;
setInterval(async () => {
  try {
    const data = await (await fetch('/api/overlay?since=' + (controlSeq ?? 0))).json();
    if (controlSeq === null) { controlSeq = data.seq; return; }
    for (const ev of data.events) {
      controlSeq = Math.max(controlSeq, ev.id);
      if (ev.type !== 'control') continue;
      if (ev.action === 'raid') $('#raidBtn').click();
      else if (ev.action === 'hype') $('#hypeBtn').click();
      else if (ev.action === 'pause') $('#pauseChat').click();
      else if (ev.action === 'moment') pushEvent(ev.moment || 'bigplay');
      else if (ev.action === 'chant' && ev.text) { $('#chantText').value = ev.text; $('#chantBtn').click(); }
      else if (ev.action === 'say' && ev.text) { $('#streamerInput').value = ev.text; streamerSay(); }
    }
  } catch {}
}, 900);



/* ---------------- v1.4.2: flow, lore, tools ----------------
   Chat lulls/surges, channel lore, breathing viewers, starting-soon,
   recap, slow/sub-only, troll drill, coach, question queue, updates. */
const APP_VERSION = '1.4.3';
S.flow = { mode: 'normal', until: 0 };
S.peakViewers = 0; S.milestonesHit = new Set();
S.slowMode = false; S.subOnly = false;
S.questions = []; // {bot, text, at}
S.lore = [];
try { S.lore = JSON.parse(localStorage.getItem('streamsim-lore') || '[]'); } catch {}
function saveLore() { try { localStorage.setItem('streamsim-lore', JSON.stringify(S.lore.slice(-12))); } catch {} }
function coinLore(seed) {
  const clean = String(seed || '').replace(/[^a-zA-Z0-9 ]/g, '').trim();
  if (!clean || S.lore.some((l) => l.toLowerCase().includes(clean.toLowerCase()))) return null;
  const phrase = pick([
    `the ${clean} incident`, `${clean} arc`, `never forget ${clean}`,
    `${clean} supremacy`, `certified ${clean} moment`, `${clean} lore`,
  ]);
  S.lore.push(phrase); saveLore();
  return phrase;
}
function loreLine() {
  if (!S.lore.length) return null;
  const l = pick(S.lore);
  return pick([
    `${l} 😭`, `chat remember: ${l}`, `this is giving ${l} energy`,
    `${l} walked so this moment could run`, `new viewers don't know about ${l} yet`,
    `${l} mentioned, drink`, `the ${l} emote when`,
  ]);
}
/* Lulls and surges: chat breathes instead of ticking like a metronome */
function flowMultiplier() {
  const now = Date.now();
  if (now > S.flow.until) {
    const r = Math.random();
    S.flow.mode = r < 0.22 ? 'lull' : r < 0.42 ? 'surge' : 'normal';
    S.flow.until = now + rand(25000, 75000);
  }
  return S.flow.mode === 'lull' ? 0.35 : S.flow.mode === 'surge' ? 1.9 : 1;
}
/* Bots have schedules: some are evening people, some night owls */
function botAwakeWeight(bot) {
  if (bot.awakeHour == null) bot.awakeHour = randi(0, 23);
  const h = new Date().getHours();
  const dist = Math.min(Math.abs(h - bot.awakeHour), 24 - Math.abs(h - bot.awakeHour));
  return dist <= 3 ? 1.5 : dist <= 6 ? 1 : 0.35;
}
const _pickBotBase = pickBot;
pickBot = function () {
  if (chance(0.04)) return makeBot();
  let pool = bots;
  if (S.subOnly) { const subs = bots.filter((b) => b.badge); if (subs.length > 8) pool = subs; }
  let total = 0;
  for (const b of pool) total += b.activity * botAwakeWeight(b);
  let r = Math.random() * total;
  for (const b of pool) { r -= b.activity * botAwakeWeight(b); if (r <= 0) return b; }
  return pick(pool);
};
/* Thread replies, typo corrections, rare mod deletions */
const _botSayBase = botSay;
botSay = function (bot, text) {
  _botSayBase(bot, text);
  if (S.paused) return;
  if (chance(0.10)) { // someone replies to them, like real chat threads
    const other = pickBot();
    if (other !== bot) queueBurst([pick([
      `@${bot.name} fr`, `@${bot.name} exactly`, `@${bot.name} wait that's so true`,
      `@${bot.name} lol`, `@${bot.name} hard agree`, `@${bot.name} you get it`,
      `@${bot.name} nah because same`, `@${bot.name} W take`,
    ])], 9000);
  }
  if (chance(0.025)) { // typo + correction
    const word = pick(['teh','recieve','definately','seperate','occured','wierd']);
    const fixed = { teh: 'the', recieve: 'receive', definately: 'definitely', seperate: 'separate', occured: 'occurred', wierd: 'weird' }[word];
    setTimeout(() => { if (!S.paused) _botSayBase(bot, '*' + fixed); }, rand(1500, 4000));
    void word;
  }
  if (chance(0.006)) queueBurst(['<message deleted by a moderator>'], 3000);
};
/* Clip-it moments + lore coining on big events */
const _pushEventBase = pushEvent;
pushEvent = function (type, count) {
  _pushEventBase(type, count);
  if (['bigplay', 'win', 'funny'].includes(type)) {
    if (chance(0.65)) {
      queueBurst(['CLIP IT', 'someone clip that rn', 'CLIP CLIP CLIP', 'that\'s going in the compilation'], 4000);
      showAlert('🎬 Clip created!', pick(['"insane moment"', '"chat lost it"', '"frame perfect"', '"the play"']) + ' — clipped by chat');
    }
    if (chance(0.4)) {
      const seed = (S.scene.screenWords[0]) || contentWords(P().doing || '')[0] || topTopic()?.replace('the ', '') || type;
      const lore = coinLore(seed);
      if (lore) queueBurst([`chat we're calling that ${lore} now`, `${lore} is officially canon`], 8000);
    }
  }
};
/* Question queue: bots ask, you answer out loud or in chat */
const BOT_QUESTIONS = [
  () => `${nm()} what's the plan for the rest of the stream?`,
  () => P().doing ? `${nm()} how long have you been ${P().doing}?` : `${nm()} what got you into streaming?`,
  () => `${nm()} what's your setup like?`,
  () => `chat what's everyone's dream setup?`,
  () => P().dream ? `${nm()} how close are you to ${P().dream} honestly?` : `${nm()} what's the big dream for the channel?`,
  () => `${nm()} any advice for someone starting out?`,
  () => `what's everyone working toward this year chat?`,
  () => `${nm()} favorite moment on stream so far?`,
];
function renderQuestionQueue() {
  const el = $('#questionQueue');
  if (!el) return;
  el.innerHTML = S.questions.length
    ? S.questions.slice(-5).map((q) => `<li><b>${esc(q.bot)}</b>: ${esc(q.text)}</li>`).join('')
    : '<li>No open questions yet.</li>';
}
setInterval(() => {
  if (!S.live || S.paused) return;
  if (chance(0.35) && S.questions.length < 5) {
    const bot = pickBot();
    const q = pick(BOT_QUESTIONS)();
    S.questions.push({ bot: bot.name, text: q, at: Date.now() });
    _botSayBase(bot, q);
    renderQuestionQueue();
  }
  // unanswered questions get repeated by someone else, like real chat
  const stale = S.questions.find((q) => Date.now() - q.at > 120000);
  if (stale && chance(0.5)) {
    queueBurst([`^ ${stale.bot} asked: ${stale.text}`], 2000);
    stale.at = Date.now();
  }
}, 45000);
function markQuestionsAnswered() {
  if (S.questions.length) { S.questions = []; renderQuestionQueue(); }
}
/* Viewer milestones */
setInterval(() => {
  S.peakViewers = Math.max(S.peakViewers, Math.round(S.viewers));
  for (const m of [50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000]) {
    if (S.viewers >= m && !S.milestonesHit.has(m)) {
      S.milestonesHit.add(m);
      queueBurst([`${fmt(m)} viewers lets gooo`, `chat we hit ${fmt(m)}!!`, `${fmt(m)} people watching ${nm()} rn, deserved`], 5000);
      showAlert(`🎉 ${fmt(m)} viewers!`, 'Chat is celebrating');
    }
  }
}, 4000);
/* Slow / sub-only modes */
function wireMode(btnId, key, label, complaints) {
  const btn = $(btnId);
  if (!btn) return;
  btn.addEventListener('click', () => {
    S[key] = !S[key];
    btn.textContent = `${label}: ${S[key] ? 'on' : 'off'}`;
    systemSay(`${label} ${S[key] ? 'enabled' : 'disabled'}.`);
    queueBurst(S[key] ? complaints : ['freedom!!', 'chat is free again', 'W mod decision'], 5000);
  });
}
wireMode('#slowModeBtn', 'slowMode', '🐢 Slow mode', ['slow mode?? my messages', 'chat is in slow motion now', 'worth it, quality over quantity', 'slow mode arc']);
wireMode('#subOnlyBtn', 'subOnly', '⭐ Sub-only', ['sub only?? time to sub I guess', 'the peasants are locked out lol', 'sub gang rise up', 'mods said pay up chat']);
/* Starting-soon countdown */
let startingSoonTimer = null;
const ssBtn = $('#startingSoonBtn');
if (ssBtn) ssBtn.addEventListener('click', () => {
  let secs = 60;
  ssBtn.disabled = true;
  systemSay('Starting soon… chat is filing in.');
  queueBurst(['starting soon lets go', 'made it early W', 'countdown hype', 'snacks ready, drinks ready'], 6000);
  startingSoonTimer = setInterval(() => {
    secs -= 5;
    ssBtn.textContent = `⏳ Starting in ${secs}s…`;
    if (secs === 30) queueBurst(['30 seconds chat', 'almost time', 'he\'s never on time lol', 'waiting room vibes'], 4000);
    if (secs <= 0) {
      clearInterval(startingSoonTimer);
      ssBtn.disabled = false;
      ssBtn.textContent = '⏳ Starting-soon countdown';
      S.hype = 2.2; S.flow = { mode: 'surge', until: Date.now() + 60000 };
      systemSay('WE ARE LIVE!');
      queueBurst(['LETS GOOOO', 'HE\'S LIVE', 'finally!!', 'best part of my day starts now', 'W stream incoming'], 5000);
      showAlert('🔴 WE ARE LIVE!', S.title || 'Stream started');
    }
  }, 5000);
});
/* End stream + recap */
function buildRecap() {
  const top = [...bots].sort((a, b) => b.msgs - a.msgs).slice(0, 5);
  const moments = memoryOf('event').map((m) => EVENT_LABELS[m.text] || m.text);
  return {
    title: S.title || 'Untitled stream',
    minutes: Math.max(1, Math.round((Date.now() - (S.liveSince || S.startedAt)) / 60000)),
    peak: S.peakViewers || Math.round(S.viewers),
    follows: S.stats.follows, subs: S.stats.subs, bits: S.stats.bits, msgs: S.stats.msgs,
    topChatters: top.map((b) => `${b.name} (${b.msgs})`),
    moments: [...new Set(moments)].slice(-6),
    lore: S.lore.slice(-4),
    topic: topTopic(),
  };
}
const endBtn = $('#endStreamBtn');
if (endBtn) endBtn.addEventListener('click', () => {
  const r = buildRecap();
  saveChannelHistory(r);
  const box = $('#recapBox');
  box.hidden = false;
  box.innerHTML = `<div class="recapCard"><h4>🏁 Stream recap — ${esc(r.title)}</h4>
    <p>⏱ ${r.minutes} min · 👁 peak ${fmt(r.peak)} viewers · 💬 ${fmt(r.msgs)} messages</p>
    <p>💜 ${r.follows} follows · ⭐ ${r.subs} subs · 💎 ${fmt(r.bits)} bits</p>
    <p><b>Top chatters:</b> ${r.topChatters.map(esc).join(', ') || '—'}</p>
    <p><b>Moments chat remembers:</b> ${r.moments.map(esc).join(' · ') || 'a chill one'}</p>
    ${r.lore.length ? `<p><b>Channel lore:</b> ${r.lore.map(esc).join(' · ')}</p>` : ''}
    <button id="recapDownload">⬇ Download recap card</button></div>`;
  queueBurst(['great stream everyone', 'gg chat, see you next time', 'thanks for streaming ' + nm(), 'same time tomorrow?'], 6000);
  const dl = $('#recapDownload');
  if (dl) dl.addEventListener('click', () => {
    const c = document.createElement('canvas'); c.width = 1200; c.height = 675;
    const x = c.getContext('2d');
    const grad = x.createLinearGradient(0, 0, 1200, 675);
    grad.addColorStop(0, '#17122b'); grad.addColorStop(1, '#3b1d6e');
    x.fillStyle = grad; x.fillRect(0, 0, 1200, 675);
    x.fillStyle = '#fff'; x.font = 'bold 54px sans-serif';
    x.fillText('Stream recap', 70, 110);
    x.font = '34px sans-serif'; x.fillStyle = '#cdbcf5';
    x.fillText(r.title.slice(0, 44), 70, 165);
    x.fillStyle = '#fff'; x.font = '38px sans-serif';
    const lines = [
      `Peak viewers: ${fmt(r.peak)}    Messages: ${fmt(r.msgs)}`,
      `New follows: ${r.follows}    Subs: ${r.subs}    Bits: ${fmt(r.bits)}`,
      `Top chatter: ${r.topChatters[0] || '—'}`,
      r.moments.length ? `Remembered: ${r.moments.join(' · ').slice(0, 52)}` : 'A chill one.',
      r.lore.length ? `Lore: ${r.lore.join(' · ').slice(0, 52)}` : '',
    ];
    lines.forEach((l, i) => x.fillText(l, 70, 260 + i * 68));
    x.font = '26px sans-serif'; x.fillStyle = '#9d8bd0';
    x.fillText('Made with StreamSim — simulated audience, real practice', 70, 620);
    const a = document.createElement('a');
    a.download = 'streamsim-recap.png';
    a.href = c.toDataURL('image/png');
    a.click();
  });
});
/* Troll drill + dead-air coach */
let currentTroll = null;
setInterval(() => {
  const drill = $('#trollDrill');
  if (!drill || !drill.checked || !S.live || currentTroll || !chance(0.4)) return;
  currentTroll = makeBot();
  _botSayBase(currentTroll, pick([
    'this stream is boring lol', 'why does anyone watch this', 'skill issue tbh',
    'chat is full of bots fr', 'mid streamer mid content', 'unfollowed. jk. maybe.',
  ]));
  queueBurst(['mods??', 'ignore the troll chat', 'someone get the hammer', 'we don\'t feed trolls here'], 5000);
  const note = $('#coachNote');
  if (note) note.textContent = `🧌 Troll drill: ${currentTroll.name} is acting up. Ban or ignore?`;
  const actions = $('#trollActions'); if (actions) actions.hidden = false;
}, 60000);
function resolveTroll(banned) {
  if (!currentTroll) return;
  if (banned) {
    systemSay(`${currentTroll.name} was banned by a moderator.`);
    queueBurst(['BAN HAMMER', 'mods doing mod things W', 'and stay out', 'chat is safe again'], 4000);
  } else {
    queueBurst(['ignoring works too', 'troll starved, moving on'], 4000);
  }
  currentTroll = null;
  const actions = $('#trollActions'); if (actions) actions.hidden = true;
  const note = $('#coachNote'); if (note) note.textContent = '';
}
const tb = $('#trollBan'), ti = $('#trollIgnore');
if (tb) tb.addEventListener('click', () => resolveTroll(true));
if (ti) ti.addEventListener('click', () => resolveTroll(false));
setInterval(() => {
  const coach = $('#coachEnabled'), note = $('#coachNote');
  if (!coach || !note || currentTroll) return;
  if (!coach.checked || !S.live) { if (!currentTroll) note.textContent = ''; return; }
  const quietFor = Date.now() - Math.max(S.lastTalkAt || 0, S.liveSince || S.startedAt);
  if (quietFor > 75000) {
    note.textContent = pick([
      '🎧 Coach: 75s+ of dead air — narrate what you\'re doing, chat drifts when it\'s quiet.',
      '🎧 Coach: ask chat a question. ' + (S.questions.length ? 'They\'re waiting on: "' + S.questions[0].text + '"' : 'Even "how\'s everyone\'s day" works.'),
      '🎧 Coach: recap what just happened for anyone who just joined.',
    ]);
  } else if (note.textContent.startsWith('🎧')) note.textContent = '';
}, 15000);
/* Auto-update check against GitHub Releases */
function versionNewer(latest, current) {
  const a = String(latest).replace(/^v/, '').split('.').map(Number);
  const b = String(current).replace(/^v/, '').split('.').map(Number);
  for (let i = 0; i < 3; i++) { if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0); }
  return false;
}
(async () => {
  const el = $('#updateStatus');
  if (!el) return;
  try {
    const res = await fetch('https://api.github.com/repos/beef-yogurt/StreamSim/releases/latest');
    if (!res.ok) throw new Error('no release');
    const rel = await res.json();
    if (versionNewer(rel.tag_name, APP_VERSION)) {
      el.innerHTML = `⬆ <b>${esc(rel.tag_name)} is available</b> (you have v${APP_VERSION}). <a href="${esc(rel.html_url)}" target="_blank" rel="noopener">Download the update</a> — unzip over this folder and restart.`;
    } else {
      el.textContent = `✅ You're on the latest version (v${APP_VERSION}).`;
    }
  } catch {
    el.textContent = `StreamSim v${APP_VERSION}. Update check unavailable (offline?).`;
  }
})();
/* Settings export / import */
const expBtn = $('#exportSettings');
if (expBtn) expBtn.addEventListener('click', () => {
  saveSettings(); saveRegulars(); saveLore();
  const data = { app: 'StreamSim', version: APP_VERSION, exportedAt: new Date().toISOString(), store: {} };
  for (const k of ['streamsim', 'streamsim-regulars', 'streamsim-custom', 'streamsim-lore', 'streamsim-avatar']) {
    try { data.store[k] = localStorage.getItem(k); } catch {}
  }
  const a = document.createElement('a');
  a.download = 'streamsim-settings.json';
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  a.click();
});
const impBtn = $('#importSettingsBtn'), impFile = $('#importSettingsFile');
if (impBtn && impFile) {
  impBtn.addEventListener('click', () => impFile.click());
  impFile.addEventListener('change', async () => {
    try {
      const data = JSON.parse(await impFile.files[0].text());
      if (data.app !== 'StreamSim' || !data.store) throw new Error('not a StreamSim export');
      for (const [k, v] of Object.entries(data.store)) if (v != null) localStorage.setItem(k, v);
      systemSay('Settings imported — reloading…');
      setTimeout(() => location.reload(), 800);
    } catch { systemSay('That file is not a StreamSim settings export.'); }
  });
}
/* OBS scene collection export */
const obsBtn = $('#obsSceneExport');
if (obsBtn) obsBtn.addEventListener('click', () => {
  const origin = location.origin;
  const scene = {
    name: 'StreamSim',
    sources: [
      { name: 'StreamSim Chat Overlay', id: 'browser_source', versioned_id: 'browser_source',
        settings: { url: origin + '/overlay.html?theme=' + S.theme, width: 400, height: 720, shutdown: false, restart_when_active: false },
        flags: 0, volume: 1, enabled: true },
      { name: 'StreamSim Scene', id: 'scene', versioned_id: 'scene',
        settings: { items: [{ name: 'StreamSim Chat Overlay', pos: { x: 1480, y: 180 }, scale: { x: 1, y: 1 }, bounds_type: 0, visible: true }] },
        flags: 0, volume: 1, enabled: true },
    ],
    scene_order: [{ name: 'StreamSim Scene' }],
    current_scene: 'StreamSim Scene',
    current_program_scene: 'StreamSim Scene',
  };
  const a = document.createElement('a');
  a.download = 'streamsim-obs-scene.json';
  a.href = URL.createObjectURL(new Blob([JSON.stringify(scene, null, 2)], { type: 'application/json' }));
  a.click();
  systemSay('OBS scene collection downloaded. In OBS: Scene Collection → Import. Dock URL: ' + origin + '/dock.html');
});


/* ---------------- v1.4.2: sound, facecam, channel, emotes ---------------- */
S.perfMode = false;
S.channelEmote = '';
try { S.channelEmote = localStorage.getItem('streamsim-emote') || ''; } catch {}
function coinEmote() {
  if (S.channelEmote) return S.channelEmote;
  const base = (nm() || 'stream').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'stream';
  const word = pick(['W', 'Pog', 'Love', 'Hype', 'Cozy', 'Arc', 'Gang', 'Fam']);
  S.channelEmote = base + word;
  try { localStorage.setItem('streamsim-emote', S.channelEmote); } catch {}
  return S.channelEmote;
}
function emoteLine() {
  const e = coinEmote();
  return pick([
    `${e} ${e} ${e}`, `${e}`, `chat spam ${e} for luck`, `${e} supremacy`,
    `new emote just dropped: ${e}`, `I would die for ${e}`, `${e} in chat rn`,
  ]);
}
/* Time-of-day crowd */
function daypart() {
  const h = new Date().getHours();
  return h < 5 ? 'late night' : h < 11 ? 'morning' : h < 17 ? 'afternoon' : h < 22 ? 'evening' : 'late night';
}
function daypartLine() {
  const d = daypart();
  if (d === 'morning') return pick(['morning stream, coffee in hand', 'good morning chat', 'breakfast and stream, perfect', 'morning crew checking in']);
  if (d === 'afternoon') return pick(['afternoon break stream, needed this', 'lunch break gang', 'midday vibes are elite']);
  if (d === 'evening') return pick(['evening stream is the best stream', 'dinner done, stream time', 'prime time chat lets go']);
  return pick(['late night chat is the real chat', 'should be asleep, watching stream instead', 'night owls assemble', '2am brain says one more hour', 'goodnight to whoever is logging off, see you tomorrow']);
}
/* Sound-reactive crowd: patterns, not just loudness */
const SOUND_LINES = {
  burst: ['those shots!!', 'it\'s getting loud in there', 'chat the audio is intense rn', 'my ears are ringing in a good way', 'that sounded expensive'],
  beat: ['this beat though', 'head nodding rn', 'the music is carrying', 'chat is grooving', 'volume up for this part'],
  drop: ['THE DROP', 'that transition!!', 'from quiet to THAT', 'my heart skipped', 'chat felt that one'],
  hush: ['why did it go quiet', 'the silence is loud', 'something is about to happen, I can feel it', 'quiet = danger in this stream'],
};
let soundHist = [], lastSoundEventAt = 0;
function analyzeSound(level) {
  const now = Date.now();
  soundHist.push({ at: now, level });
  soundHist = soundHist.filter((s) => now - s.at < 6000);
  if (!S.live || now - lastSoundEventAt < 20000 || soundHist.length < 8) return null;
  const levels = soundHist.map((s) => s.level);
  const avg = levels.reduce((a, b) => a + b, 0) / levels.length;
  const spikes = levels.filter((l) => l > avg * 2.2 && l > 0.12).length;
  const recent = levels.slice(-3), before = levels.slice(0, -3);
  const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length;
  const beforeAvg = before.length ? before.reduce((a, b) => a + b, 0) / before.length : 0;
  let kind = null;
  if (spikes >= 4) kind = 'burst';
  else if (beforeAvg < 0.03 && recentAvg > 0.18) kind = 'drop';
  else if (beforeAvg > 0.12 && recentAvg < 0.02) kind = 'hush';
  else if (spikes >= 2 && avg > 0.06) kind = 'beat';
  if (kind) {
    lastSoundEventAt = now;
    remember('event', 'loud');
    queueBurst([pick(SOUND_LINES[kind]), pick(SOUND_LINES[kind]), pick(EMOTES)], 4500);
    S.hype = clamp(S.hype + 0.3, 0, 3);
  }
  return kind;
}
/* Facecam reactions (local; FaceDetector when available, motion fallback) */
let faceState = { present: null, lastBox: null, stillSince: Date.now(), lastEventAt: 0 };
async function facecamTick() {
  const toggle = $('#facecamEnabled');
  if (!toggle || !toggle.checked || !S.live) return;
  if (Date.now() - faceState.lastEventAt < 25000) return;
  let present = null, moved = 0;
  try {
    if ('FaceDetector' in window && video.readyState >= 2 && video.videoWidth) {
      const det = new window.FaceDetector({ fastMode: true });
      const faces = await det.detect(video);
      present = faces.length > 0;
      if (present && faceState.lastBox) {
        const b = faces[0].boundingBox, o = faceState.lastBox;
        moved = Math.abs(b.x - o.x) + Math.abs(b.y - o.y);
      }
      if (present) faceState.lastBox = faces[0].boundingBox;
    }
  } catch {}
  if (present === null) {
    // Fallback: camera energy — motion while a facecam source is likely
    present = S.scene.motion > 2;
    moved = S.scene.motion;
  }
  const was = faceState.present;
  faceState.present = present;
  if (was === true && present === false) {
    faceState.lastEventAt = Date.now();
    queueBurst(['streamer left??', 'BRB arc', 'chat we\'re unsupervised', 'he\'ll be back, probably'], 4000);
  } else if (was === false && present === true) {
    faceState.lastEventAt = Date.now();
    queueBurst(['HE\'S BACK', 'welcome back!!', 'the face returns', 'we missed you (it was 30 seconds)'], 4000);
  } else if (present && moved > 26) {
    faceState.lastEventAt = Date.now();
    queueBurst(['he\'s trying not to laugh', 'that face says everything', 'chat look at his face rn', 'the reaction is the content'], 4000);
  } else if (present && moved < 1.5 && Date.now() - faceState.stillSince > 90000) {
    faceState.lastEventAt = Date.now();
    faceState.stillSince = Date.now();
    queueBurst(['streamer is LOCKED in, no blinking', 'the focus face', 'blink challenge: streamer edition'], 4000);
  }
  if (moved >= 1.5) faceState.stillSince = Date.now();
}
setInterval(facecamTick, 3000);
/* Channel history: recaps + follower snapshots for the channel page */
function saveChannelHistory(recap) {
  try {
    const hist = JSON.parse(localStorage.getItem('streamsim-history') || '{"recaps":[],"followers":[]}');
    if (recap) hist.recaps.push({ at: Date.now(), ...recap });
    hist.recaps = hist.recaps.slice(-20);
    const totalFollowers = 1200 + S.stats.follows;
    hist.followers.push({ at: Date.now(), n: totalFollowers });
    hist.followers = hist.followers.slice(-60);
    localStorage.setItem('streamsim-history', JSON.stringify(hist));
  } catch {}
}
setInterval(() => { if (S.live) saveChannelHistory(null); }, 300000);
/* Repo analytics: real stars/downloads from GitHub, shown in-app */
(async () => {
  const el = $('#repoStats');
  if (!el) return;
  try {
    const [repoRes, relRes] = await Promise.all([
      fetch('https://api.github.com/repos/beef-yogurt/StreamSim'),
      fetch('https://api.github.com/repos/beef-yogurt/StreamSim/releases'),
    ]);
    if (!repoRes.ok || !relRes.ok) throw new Error('github');
    const repo = await repoRes.json(), releases = await relRes.json();
    const downloads = releases.reduce((sum, r) => sum + (r.assets || []).reduce((a, x) => a + (x.download_count || 0), 0), 0);
    const perRelease = releases.slice(0, 4).map((r) =>
      `${r.tag_name}: ${(r.assets || []).reduce((a, x) => a + (x.download_count || 0), 0)} downloads`).join(' · ');
    el.textContent = `⭐ ${repo.stargazers_count} stars · 🍴 ${repo.forks_count} forks · ⬇ ${downloads} total downloads${perRelease ? ' (' + perRelease + ')' : ''}`;
  } catch {
    el.textContent = 'Repo stats unavailable (offline?).';
  }
})();
/* One-click update button */
const updBtn = $('#oneClickUpdate');
if (updBtn) updBtn.addEventListener('click', async () => {
  const el = $('#updateStatus');
  updBtn.disabled = true;
  if (el) el.textContent = '⬇ Downloading the latest release and applying it…';
  try {
    const res = await fetch('/api/self-update', { method: 'POST' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'update failed');
    if (el) el.textContent = `✅ Updated to ${data.updatedTo}. Close this window, restart start.bat, and refresh — settings and regulars are untouched.`;
    systemSay(`Updated to ${data.updatedTo} — restart StreamSim to finish.`);
  } catch (e) {
    if (el) el.textContent = 'Update failed: ' + e.message + ' — you can still download the zip from Releases manually.';
    updBtn.disabled = false;
  }
});
/* Performance mode */
const perfToggle = $('#perfMode');
if (perfToggle) perfToggle.addEventListener('change', () => {
  S.perfMode = perfToggle.checked;
  document.body.classList.toggle('perf', S.perfMode);
  systemSay(S.perfMode ? 'Performance mode on — lighter chat rendering for weak PCs.' : 'Performance mode off.');
});
/* Fan art card for the channel emote */
const fanBtn = $('#fanArtBtn');
if (fanBtn) fanBtn.addEventListener('click', () => {
  const e = coinEmote();
  const c = document.createElement('canvas'); c.width = 800; c.height = 800;
  const x = c.getContext('2d');
  const grad = x.createLinearGradient(0, 0, 800, 800);
  grad.addColorStop(0, '#241547'); grad.addColorStop(1, '#0e2a4a');
  x.fillStyle = grad; x.fillRect(0, 0, 800, 800);
  x.fillStyle = '#ffd700'; x.font = 'bold 150px sans-serif'; x.textAlign = 'center';
  x.fillText('★', 400, 340);
  x.fillStyle = '#fff'; x.font = 'bold 72px sans-serif';
  x.fillText(e, 400, 500);
  x.font = '32px sans-serif'; x.fillStyle = '#cdbcf5';
  x.fillText('official channel emote — fan art by chat', 400, 580);
  const a = document.createElement('a');
  a.download = e + '-fanart.png';
  a.href = c.toDataURL('image/png');
  a.click();
  queueBurst([`someone made ${e} fan art!!`, 'the emote is canon now', `${e} ${e} ${e}`], 4000);
});


/* ---------------- v1.4.2: packs, sources, plugins, languages ---------------- */
S.pack = 'general';
S.language = 'en';
S.plugins = [];
try { S.plugins = JSON.parse(localStorage.getItem('streamsim-plugins') || '[]'); } catch {}
const GAME_PACKS = {
  general: { label: 'General', lines: [] },
  fps: { label: 'FPS / shooter', lines: [
    'that flick was disgusting', 'check corners chat', 'clutch or kick', 'the crosshair placement is elite',
    'one tap!!', 'rotate rotate rotate', 'that peek was brave', 'aim diff', 'eco round lets go', 'the spray control though',
  ] },
  racing: { label: 'Racing', lines: [
    'that apex was perfect', 'late braking lets go', 'lap time is dropping', 'the racing line is clean',
    'draft him!!', 'tire wear is gonna matter', 'that overtake was brave', 'sector 2 is where it happens',
  ] },
  horror: { label: 'Horror', lines: [
    'do NOT open that door', 'chat I am scared', 'the sound design is evil', 'turn around. TURN AROUND',
    'jump scare in 3... 2...', 'why is it so quiet', 'I am watching through my fingers', 'run. just run',
  ] },
  chatting: { label: 'Just chatting', lines: [
    'story time is the best time', 'chat what are we talking about today', 'this is my favorite kind of stream',
    'hot take incoming, I can feel it', 'the vibes are unmatched', 'someone ask a good question',
  ] },
  music: { label: 'Music production', lines: [
    'that chord progression though', 'the mix is clean', 'add a little reverb, trust', 'this melody lives in my head now',
    'the drop needs one more layer', 'producer chat rise up', 'that sample flip was genius',
  ] },
  rpg: { label: 'RPG / adventure', lines: [
    'loot goblin mode activated', 'that boss has a second phase, calling it', 'save before the door chat',
    'the build is coming together', 'side quest supremacy', 'that NPC knows something', 'grind arc',
  ] },
  sports: { label: 'Sports', lines: [
    'what a play', 'the defense is asleep', 'chat we are so back', 'that call was robbery',
    'momentum is real', 'clutch gene activated', 'the crowd is LOUD',
  ] },
};
function packLine() {
  const pack = GAME_PACKS[S.pack];
  if (!pack || !pack.lines.length) return null;
  if (S.scene.screenWords.length && chance(0.35)) {
    return pick([
      `the ${pick(S.scene.screenWords)} situation is getting serious`,
      `chat, ${pick(S.scene.screenWords)}. thoughts?`,
    ]);
  }
  return pick(pack.lines);
}
/* Viewer personas by source */
const SOURCE_STYLES = {
  regular: (t) => t,
  raid: (t) => chance(0.5) ? t.toUpperCase() : t + ' RAID',
  newcomer: (t) => chance(0.4) ? 'hi first time here, ' + t : t,
  youtube: (t) => chance(0.5) ? t.charAt(0).toUpperCase() + t.slice(1) + '.' : t,
  kick: (t) => chance(0.4) ? t + ' lol' : t,
  twitch: (t) => chance(0.35) ? t + ' ' + pick(EMOTES) : t,
};
function botSource(bot) {
  if (!bot.source) {
    bot.source = bot.visits > 1 ? 'regular'
      : pick(['regular', 'regular', 'newcomer', 'twitch', 'youtube', 'kick', 'raid']);
  }
  return bot.source;
}
function styleBySource(bot, text) {
  const fn = SOURCE_STYLES[botSource(bot)] || SOURCE_STYLES.regular;
  return fn(text);
}
/* Localization: chat lines + name flavor per language */
const LANG_LINES = {
  es: ['¡vamos chat!', 'qué buen stream', 'saludos desde México', 'esto está increíble', 'jajaja no puedo', 'buenas noches a todos', 'qué jugada', 'me encanta este canal'],
  pt: ['bora chat!', 'que stream boa', 'salve do Brasil', 'isso foi incrível', 'kkkkk não acredito', 'boa noite pessoal', 'que jogada', 'amo esse canal'],
  de: ['los gehts Chat!', 'was für ein Stream', 'Grüße aus Deutschland', 'das war unglaublich', 'ich kann nicht mehr', 'guten Abend alle', 'was für ein Spielzug', 'liebe diesen Kanal'],
};
const LANG_NAMES = {
  es: ['mateo','sofia','diego','carmen','lucia','hugo','valentina','santiago','isabela','alejandro'],
  pt: ['lucas','maria','pedro','ana','rafael','julia','gabriel','beatriz','thiago','larissa'],
  de: ['lukas','mia','jonas','emma','finn','hannah','paul','lena','maximilian','sophie'],
};
function localizedLine() {
  if (S.language === 'en' || !LANG_LINES[S.language]) return null;
  return pick(LANG_LINES[S.language]);
}
function localizedName() {
  const names = LANG_NAMES[S.language];
  if (!names) return null;
  return pick(names) + (chance(0.6) ? randi(2, 999) : pick(['_tv', 'plays', '_gamer', '']));
}
/* Plugin API: JSON chat packs / themes shared by the community.
   Schema: {name, version, lines:[], emotes:[], theme:{accent,bg}} */
function validatePlugin(p) {
  if (!p || typeof p.name !== 'string' || !p.name.trim()) return 'plugin needs a name';
  if (p.lines && !Array.isArray(p.lines)) return 'lines must be an array';
  if (p.emotes && !Array.isArray(p.emotes)) return 'emotes must be an array';
  if ((p.lines || []).length > 500) return 'too many lines (max 500)';
  return null;
}
function installPlugin(p) {
  const err = validatePlugin(p);
  if (err) return err;
  S.plugins = S.plugins.filter((x) => x.name !== p.name);
  S.plugins.push({
    name: p.name.slice(0, 60),
    version: String(p.version || '1.0').slice(0, 20),
    lines: (p.lines || []).map((l) => String(l).slice(0, 200)),
    emotes: (p.emotes || []).map((e) => String(e).slice(0, 30)),
    theme: p.theme && typeof p.theme === 'object' ? p.theme : null,
  });
  try { localStorage.setItem('streamsim-plugins', JSON.stringify(S.plugins)); } catch {}
  if (p.theme && p.theme.accent) document.documentElement.style.setProperty('--accent', p.theme.accent);
  return null;
}
function pluginLine() {
  const withLines = S.plugins.filter((p) => p.lines.length);
  if (!withLines.length) return null;
  return pick(pick(withLines).lines);
}
/* Wire UI */
const packSelect = $('#packSelect');
if (packSelect) packSelect.addEventListener('change', () => {
  S.pack = packSelect.value;
  systemSay('Game pack: ' + GAME_PACKS[S.pack].label + ' — chat vocabulary updated.');
  saveSettings();
});
const langSelect = $('#langSelect');
if (langSelect) langSelect.addEventListener('change', () => {
  S.language = langSelect.value;
  systemSay(S.language === 'en' ? 'Chat language: English.' : 'Chat language updated — international viewers incoming.');
  saveSettings();
});
const pluginBtn = $('#pluginImportBtn'), pluginFile = $('#pluginFile');
if (pluginBtn && pluginFile) {
  pluginBtn.addEventListener('click', () => pluginFile.click());
  pluginFile.addEventListener('change', async () => {
    try {
      const p = JSON.parse(await pluginFile.files[0].text());
      const err = installPlugin(p);
      systemSay(err ? 'Plugin rejected: ' + err : `Plugin installed: ${p.name} v${p.version || '1.0'} (${(p.lines || []).length} lines)`);
      renderPluginList();
    } catch { systemSay('That file is not a valid StreamSim plugin JSON.'); }
  });
}
function renderPluginList() {
  const el = $('#pluginList');
  if (!el) return;
  el.textContent = S.plugins.length
    ? 'Installed: ' + S.plugins.map((p) => `${p.name} v${p.version}`).join(' · ')
    : 'No plugins installed. See plugins/example.json in the repo.';
}
renderPluginList();
/* Mobile companion link + QR */
(async () => {
  const el = $('#mobileLink');
  if (!el) return;
  try {
    const d = await (await fetch('/api/control-token')).json();
    if (d.webBind !== '0.0.0.0' || !d.lanIp) {
      el.innerHTML = '📱 Mobile companion: restart with <code>STREAMSIM_WEB_BIND=0.0.0.0</code> to open chat controls on your phone over home Wi-Fi.';
      return;
    }
    const url = `http://${d.lanIp}:${d.webPort}/mobile.html?token=${d.token}`;
    el.innerHTML = `📱 Mobile companion: <a href="${url}" target="_blank" rel="noopener">${url}</a><br>` +
      `<img alt="QR code for mobile companion" width="150" height="150" src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(url)}">`;
  } catch {
    el.textContent = '📱 Mobile companion unavailable.';
  }
})();

/* Apply source styling to every bot message */
const _botSayStyled = botSay;
botSay = function (bot, text) { _botSayStyled(bot, styleBySource(bot, text)); };

/* ---------------- boot ---------------- */
/* memory panel: show what chat is working from */
setInterval(() => {
  pruneMemory();
  const topics = Object.entries(S.topics).sort((a, b) => b[1].count - a[1].count).slice(0, 4).map(([k]) => k);
  $('#memoryTopics').textContent = 'Topics: ' + (topics.length ? topics.join(' · ') : 'just getting started');
  const label = { event: 'happened', said: 'you said', question: 'you asked', saw: 'on screen', alert: 'alert', 'real chat': 'real chat' };
  $('#memoryList').innerHTML = S.memory.slice(-7).reverse().map((m) =>
    `<li><b>${label[m.kind] || m.kind}</b> (${ago(m.at)}): ${esc(m.kind === 'event' ? (EVENT_LABELS[m.text] || m.text) : m.text)}</li>`).join('')
    || '<li>Nothing yet — do something on stream and chat will remember it.</li>';
}, 3000);

loadSettings();
applyTheme(S.theme);
try { applyAvatar(localStorage.getItem('streamsim-avatar')); } catch {}
syncChannelRow();
noteTopics(S.title + ' ' + (P().doing || ''));
S.viewers = Math.round(S.target * 0.55);
systemSay('StreamSim v1.4.3 — your simulated audience is filing in…');
setTimeout(() => queueBurst([
  'first!!', 'hello hello', 'made it before it started, W', 'cozy stream incoming I can feel it',
  `hi ${nm()}!!`, 'chat is already elite today', 'I brought snacks', 'dream check: still chasing mine, how about everyone else',
], 9000), 600);
