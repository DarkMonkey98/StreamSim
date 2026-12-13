const fs = require('fs');
function makeEl() {
  const el = {
    children: [], style: {}, dataset: {}, hidden: false, value: '', textContent: '', innerHTML: '',
    classList: { toggle() {}, add() {}, remove() {} },
    addEventListener() {}, appendChild(c) { this.children.push(c); return c; },
    removeChild(c) { this.children = this.children.filter(x => x !== c); },
    get firstChild() { return this.children[0]; },
    scrollHeight: 0, scrollTop: 0, clientHeight: 0, width: 300, height: 36,
    getContext() { return new Proxy({}, { get: (t, p) => p === 'createLinearGradient' ? () => ({ addColorStop() {} }) : p === 'getImageData' ? () => ({ data: new Uint8ClampedArray(64*36*4) }) : () => {} }); },
    play() { return Promise.resolve(); }, pause() {}, removeAttribute() {},
    canPlayType() { return ''; }, click() {}, dispatchEvent() {},
  };
  return el;
}
const els = {};
global.document = {
  documentElement: makeEl(),
  querySelector: (s) => els[s] || (els[s] = makeEl()),
  querySelectorAll: () => [],
  createElement: () => makeEl(),
};
global.window = global;
global.addEventListener = () => {};
global.localStorage = { getItem: () => null, setItem() {} };
global.navigator = { mediaDevices: {} };
global.fetch = () => Promise.reject(new Error('offline'));
global.Image = class {};
global.Event = class { constructor(t) { this.type = t; } };
global.URL.createObjectURL = () => '';
global.Blob = class {};
global.FileReader = class {};
let src = fs.readFileSync(__dirname + '/../public/app.js', 'utf8');
src += `
;(function test() {
  const assert = (cond, msg) => { if (!cond) { console.error('FAIL:', msg); process.exit(1); } console.log('ok:', msg); };
  assert(isQuestion('chat should I keep going?'), 'question detected');
  assert(isQuestion('what do you guys think'), 'question without ? detected');
  assert(!isQuestion('lets go that was clean'), 'statement not question');
  pushEvent('bigplay', 1); pushEvent('fail', 1); pushEvent('fail', 1);
  onStreamerSpeech('I really want to finish the Civic this year, the car means a lot to me');
  assert(topTopic() === 'the car' || topTopic() === 'dreams & goals', 'topic tracked: ' + topTopic());
  let sawCallback = false;
  for (let i = 0; i < 60; i++) {
    const line = contextLine(pickBot());
    if (/ago|still|remember|Civic|car|dream|fail|rough|comeback|arc/i.test(line)) sawCallback = true;
  }
  assert(sawCallback, 'context lines call back to last 5 minutes');
  console.log('sample context:', contextLine(pickBot()));
  burstQueue.length = 0;
  answerQuestion('chat did you see that play?');
  const texts = burstQueue.map(b => b.text).join(' | ');
  assert(/saw|YES|clipped|forget/i.test(texts), 'did-you-see answered from memory: ' + texts.slice(0, 120));
  burstQueue.length = 0;
  answerQuestion('should I keep working on the car or take a break?');
  assert(burstQueue.length >= 6, 'or-question gets many answers');
  console.log('sample answers:', burstQueue.slice(0, 4).map(b => b.text).join(' | '));
  S.memory.push({ at: Date.now() - 6 * 60 * 1000, kind: 'said', text: 'ancient history' });
  pruneMemory();
  assert(!S.memory.some(m => m.text === 'ancient history'), 'memory older than 5 min expires');
  assert(memorySummary().includes('said'), 'memory summary for AI prompt');
  const names = bots.slice(0, 120).map((b) => b.name);
  const lower = names.filter((n) => n === n.toLowerCase()).length;
  assert(lower / names.length > 0.75, 'usernames mostly lowercase like real chat (' + lower + '/' + names.length + ')');
  assert(names.every((n) => /^[A-Za-z0-9_]{4,25}$/.test(n)), 'usernames are platform-valid');
  console.log('sample names:', names.slice(0, 12).join(', '));
  assert(handleCommand('!uptime', 'tester') === true, 'chat commands answered');
  assert(handleCommand('!nonsense', 'tester') === false, 'unknown commands ignored');
  console.log('ALL TESTS PASSED');
  process.exit(0);
})();`;
eval(src);
