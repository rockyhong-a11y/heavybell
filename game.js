'use strict';
/* 헤비벨 - 1대1 도트 프로레슬링
   선수 그림은 art/<선수>.png 한 장과 좌표표 art/atlas.json입니다. 게임 좌표 1 = 화면 픽셀 2. */

// ───────── 데이터 ─────────
const ROSTER = {
  seri:  { name: '세리', age: 24,   job: '은하 체조단', type: '테크닉', spd: 1.08, pow: 0.98, def: 0.98, heavy: '하이킥', run: '니킥',   fin: '은하 문설트', col: '#a8c8ff' },
  halla: { name: '한라', age: 29,   job: '모래판 장사', type: '파워',   spd: 0.92, pow: 1.12, def: 1.06, heavy: '수평 촙', run: '래리어트', fin: '모래판 폭탄', col: '#74dc8c' },
  nabi:  { name: '나비', age: 26,   job: '가면 곡예사', type: '스피드', spd: 1.22, pow: 0.90, def: 0.92, heavy: '뒤차기', run: '드롭킥', fin: '날개 낙하',   col: '#e094ff' },
  magma: { name: '마그마', age: 33, job: '화산섬 거인', type: '헤비급', spd: 0.82, pow: 1.10, def: 1.20, heavy: '두 손 망치', run: '래리어트', fin: '대폭발 프레스', col: '#ffa040' },
};
const KEYS = Object.keys(ROSTER);
const LEVEL = [ // 상대 난이도: 피해 배율, 힘겨루기 속도, 판단 간격, 공격성
  { dmg: .60, push: .0066, think: 50, aggr: .46, kick: .85 },
  { dmg: .70, push: .0086, think: 40, aggr: .56, kick: 1.0 },
  { dmg: .84, push: .0116, think: 31, aggr: .72, kick: 1.1 },
];
const DIFFICULTY=[{id:'easy',name:'쉬움',dmg:.74,push:.72,think:1.35,aggr:.76,kick:.76,escape:.80},
  {id:'normal',name:'보통',dmg:1,push:1,think:1,aggr:1,kick:1,escape:1},
  {id:'hard',name:'어려움',dmg:1.32,push:1.26,think:.72,aggr:1.22,kick:1.20,escape:1.25}];
let difficulty='normal';
try{const d=localStorage.getItem('hb-difficulty');if(DIFFICULTY.some(x=>x.id===d))difficulty=d;}catch(_){}
function setDifficulty(id){if(!DIFFICULTY.some(x=>x.id===id))return;difficulty=id;try{localStorage.setItem('hb-difficulty',id)}catch(_){}}
function level(){const b=LEVEL[M.round],d=DIFFICULTY.find(x=>x.id===(M.difficulty||difficulty));
  return {dmg:b.dmg*d.dmg,push:b.push*d.push,think:Math.round(b.think*d.think),aggr:Math.min(.96,b.aggr*d.aggr),kick:b.kick*d.kick,escape:d.escape};}
const LOW = 30;                 // 이 체력 이하면 필살기 가능
const GROGGY = 35;              // 이 체력 이하거나 필살기를 맞고 누우면 그로기: 이때만 폴 가능
const DEPTH = 92, BACK = 208;   // 매트 깊이, 배경 이미지에서 매트 뒷변의 y
const halfW = y => 204 + 32 * y / DEPTH - 16;
const POSTS = [[-204, 0], [204, 0], [-236, DEPTH], [236, DEPTH]];
// Side aprons and padded floor share the ring's depth coordinate, but
// are separate physical zones. Ropes cannot be crossed by normal walking.
const FLOOR_END=350,FLOOR_DROP=22;
const zoneOf=f=>f.zone||0;
const floorDrop=f=>f.st==='cross'?lerp(zoneOf(f)?FLOOR_DROP:0,f.to?FLOOR_DROP:0,ease(f.t/27)):zoneOf(f)?FLOOR_DROP:0;
const sameZone=(f,o)=>zoneOf(f)===zoneOf(o);
const bounds=(f,y=f.y)=>zoneOf(f)<0?[-FLOOR_END,-halfW(y)-35]:zoneOf(f)>0?[halfW(y)+35,FLOOR_END]:[-halfW(y),halfW(y)];
const boundX=(f,x,y=f.y)=>{const [lo,hi]=bounds(f,y);return clamp(x,lo,hi);};
function gateSide(f){const z=zoneOf(f);return z?(Math.abs(f.x)<halfW(f.y)+62?z:0):(Math.abs(f.x)>halfW(f.y)-24?sign(f.x):0);}
const PROPS=[
 {id:'chair',name:'접이식 의자',uses:3,range:28,dmg:10,col:'#bfcad7',side:-1,y:23,offset:67},
 {id:'bat',name:'야구 방망이',uses:3,range:40,dmg:8,col:'#d8af7a',side:1,y:21,offset:76},
 {id:'stick',name:'죽도',uses:4,range:47,dmg:6,col:'#efc878',side:-1,y:72,offset:99},
 {id:'bin',name:'쓰레기통',uses:2,range:25,dmg:12,col:'#8299b0',side:1,y:71,offset:64},
 {id:'table',name:'접이식 테이블',uses:1,range:34,dmg:16,col:'#a66e48',side:1,y:44,offset:124}
];
const propDef=id=>PROPS.find(p=>p.id===id);
function newProps(){return PROPS.map(p=>({id:p.id,x:p.side*Math.min(FLOOR_END-6,halfW(p.y)+p.offset),y:p.y,zone:p.side,uses:p.uses,owner:null}));}
function nearbyProp(f){return M.props?.filter(p=>!p.owner&&p.uses>0&&p.zone===zoneOf(f)&&Math.abs(p.x-f.x)<29&&Math.abs(p.y-f.y)<17).sort((a,b)=>Math.hypot(a.x-f.x,a.y-f.y)-Math.hypot(b.x-f.x,b.y-f.y))[0]||null;}
function dropProp(f,spent=false){const p=f.weapon;if(!p)return;f.weapon=null;p.owner=null;p.zone=zoneOf(f);p.x=boundX(f,f.x+f.dir*14);p.y=clamp(f.y+4,4,DEPTH-4);if(spent||p.uses<=0){p.uses=0;say(propDef(p.id).name+' 파손!', '#ffbb74');}else say(propDef(p.id).name+' 내려놓기','#c4d1e0');}
function pickProp(f){const p=nearbyProp(f);if(!p||f.weapon)return false;p.owner=f;f.weapon=p;say(propDef(p.id).name+' 획득!', '#ffe888');sfx('ui');return true;}
function crossRope(f,side){if(!side||f.st!=='idle')return false;const from=zoneOf(f),to=from?0:side;
 const dest=side*(halfW(f.y)+(to?45:-15));
 set(f,'cross',{sx:f.x,sy:f.y,tx:dest,to,crossDir:sign(dest-f.x),vx:0,vy:0,z:0,fr:'climb0'});
 f.goPin=0;f.dir=sign(dest-f.x);sfx('rope');return true;}

// ───────── 유틸 ─────────
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const sign = v => v < 0 ? -1 : 1;

// ───────── 화면 배치 ─────────
const cv = document.getElementById('c'), stage = document.getElementById('stage');
const cx = cv.getContext('2d');
const L = { W: 480, H: 240, VH: 240, split: false, bgY: 108 };
function layout() {
  const w = stage.clientWidth || innerWidth, h = stage.clientHeight || innerHeight, a = w / h;
  if (a < .8) { // 세로: 위는 경기장, 아래는 조작판
    L.split = true; L.W = 270; L.H = clamp(Math.round(270 / a), 340, 640);
    L.VH = Math.min(300, L.H - 130); L.bgY = BACK - Math.round(L.VH * .49);
  } else {
    L.split = false; L.H = 240; L.W = clamp(Math.round(240 * a), 300, 640); L.VH = 240; L.bgY = 108;
  }
  // Match the backing buffer to the visible device pixels instead of rendering
  // at an even integer scale and letting the browser downsample it a second time.
  const s = Math.min(w / L.W, h / L.H);
  const cssW = Math.floor(L.W * s), cssH = Math.floor(L.H * s);
  const dpr = Math.min(devicePixelRatio || 1, 4096 / Math.max(cssW, cssH), Math.sqrt(8388608 / (cssW * cssH)));
  const pixelW = Math.max(1, Math.round(cssW * dpr)), pixelH = Math.max(1, Math.round(cssH * dpr));
  if (cv.width !== pixelW || cv.height !== pixelH) { cv.width = pixelW; cv.height = pixelH; }
  cv.style.width = cssW + 'px'; cv.style.height = cssH + 'px';
  cx.setTransform(pixelW / L.W, 0, 0, pixelH / L.H, 0, 0);
  cx.imageSmoothingEnabled = false;
  const W = L.W, H = L.H;
  if (L.split) {
    const zh = H - L.VH, k = Math.min(1, zh / 170), cy = L.VH + zh * .50;
    L.stick = { x: 68, y: cy + 4, r: 38 * k };
    L.btn = { a: { x: W - 104, y: cy + 32 * k, r: 28 * k }, b: { x: W - 42, y: cy + 2, r: 28 * k }, c: { x: W - 100, y: cy - 36 * k, r: 23 * k }, d: { x: W - 42, y: cy - 59 * k, r: 23 * k } };
  } else {
    L.stick = { x: 58, y: H - 50, r: 32 };
    L.btn = { a: { x: W - 94, y: H - 31, r: 24 }, b: { x: W - 38, y: H - 54, r: 24 }, c: { x: W - 92, y: H - 86, r: 20 }, d: { x: W - 40, y: H - 108, r: 22 } };
  }
  releaseAll();
}

// ───────── 입력 ─────────
const inp = { x: 0, y: 0, press: { a: false, b: false, c: false, d: false }, held: { a: false, b: false, c: false, d: false }, taps: 0 };
const ptr = new Map(), keys = new Set();
let ui = [], stickPos = null;
const KEYMAP = { KeyI: 'd', KeyV: 'd', KeyJ: 'a', KeyZ: 'a', KeyK: 'b', KeyX: 'b', KeyL: 'c', KeyC: 'c' };
function releaseAll() { ptr.clear(); keys.clear(); stickPos = null; inp.held.a = inp.held.b = inp.held.c = inp.held.d = false; clearPress(); }
function clearPress() { inp.press.a = inp.press.b = inp.press.c = inp.press.d = false; inp.taps = 0; }
function pressBtn(k) { inp.press[k] = true; inp.taps++; }
function toCanvas(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * L.W / r.width, (e.clientY - r.top) * L.H / r.height]; }
function hitBtn(x, y) {
  let best = null, bd = 1.45;
  for (const k in L.btn) { if (k === 'd' && !specialOn()) continue; const b = L.btn[k], d = Math.hypot(x - b.x, y - b.y) / b.r; if (d < bd) { bd = d; best = k; } }
  return best;
}
const uiAt = (x, y) => ui.find(b => x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h);
const playing = () => scr === 'fight' && !paused && !M.over;
function onDown(e) {
  e.preventDefault(); const [x, y] = toCanvas(e), u = uiAt(x, y);
  try { cv.setPointerCapture(e.pointerId); } catch (_) {}
  if (u) { ptr.set(e.pointerId, { t: 'ui', u: u.id }); return; }
  if (!playing()) { ptr.set(e.pointerId, { t: 'ui', u: '*' }); return; }
  const k = hitBtn(x, y);
  if (k) { ptr.set(e.pointerId, { t: 'btn', k }); pressBtn(k); }
  else if (x < L.W * .5 && y > (L.split ? L.VH : L.H * .3) && ![...ptr.values()].some(p => p.t === 'stick')) {
    const r = L.stick.r, p = { t: 'stick', bx: clamp(x, r + 4, L.W * .5), by: clamp(y, (L.split ? L.VH : 60) + r * .6, L.H - r * .6), x, y };
    ptr.set(e.pointerId, p); moveStick(p);
  }
}
function onMove(e) {
  const p = ptr.get(e.pointerId); if (!p) return; e.preventDefault();
  const [x, y] = toCanvas(e);
  if (p.t === 'stick') { p.x = x; p.y = y; moveStick(p); }
  else if (p.t === 'btn') { const k = hitBtn(x, y); if (k && k !== p.k) { p.k = k; pressBtn(k); } }
}
function moveStick(p) { // 밖으로 끌면 기준점이 따라옴
  const r = L.stick.r * .8; let dx = p.x - p.bx, dy = p.y - p.by, d = Math.hypot(dx, dy);
  if (d > r * 1.5) { const k = (d - r * 1.5) / d; p.bx += dx * k; p.by += dy * k; dx = p.x - p.bx; dy = p.y - p.by; d = r * 1.5; }
  stickPos = { x: p.bx, y: p.by, dx: d > r ? dx / d * r : dx, dy: d > r ? dy / d * r : dy, nx: d < r * .25 ? 0 : dx / Math.max(d, r), ny: d < r * .25 ? 0 : dy / Math.max(d, r) };
}
function onUp(e) {
  const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId); e.preventDefault(); audioOn();
  if (p.t === 'stick') stickPos = null;
  if (p.t === 'ui' && e.type === 'pointerup') {
    const [x, y] = toCanvas(e), u = uiAt(x, y);
    if (u ? u.id === p.u : p.u === '*') { if (u) { sfx('ui'); u.fn(); } else if (anyTap) anyTap(); }
  }
}
let anyTap = null;
cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove);
cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onUp);
for (const t of ['touchstart', 'touchmove', 'touchend', 'gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(t, e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
document.addEventListener('touchend', audioOn); // iOS 소리 잠금 해제용
addEventListener('keydown', e => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return; audioOn(); keys.add(e.code);
  if (/^Arrow|Space|Enter/.test(e.code)) e.preventDefault();
  if (scr === 'fight' && (e.code === 'Escape' || e.code === 'KeyP') && !M.over) return setPause(!paused);
  if (playing() && KEYMAP[e.code]) return pressBtn(KEYMAP[e.code]);
  if (scr === 'select' && /ArrowLeft|ArrowRight/.test(e.code)) { sel = KEYS[(KEYS.indexOf(sel) + (e.code === 'ArrowLeft' ? 3 : 1)) % 4]; sfx('ui'); }
  if (/Enter|Space/.test(e.code) || (!playing() && KEYMAP[e.code])) { const m = ui.find(b => b.main); if (m) { sfx('ui'); m.fn(); } else if (anyTap) anyTap(); }
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => { releaseAll(); });
document.addEventListener('visibilitychange', () => { releaseAll(); if (document.hidden) { if (scr === 'fight' && !M.over) setPause(true); if (AC) AC.suspend(); } else if (AC && !mute) AC.resume(); });
function readInput() {
  const k = c => keys.has(c); let x = (k('ArrowRight') || k('KeyD') ? 1 : 0) - (k('ArrowLeft') || k('KeyA') ? 1 : 0), y = (k('ArrowDown') || k('KeyS') ? 1 : 0) - (k('ArrowUp') || k('KeyW') ? 1 : 0);
  if (stickPos) { x = stickPos.nx; y = stickPos.ny; }
  const h = inp.held; h.a = h.b = h.c = h.d = false; for (const p of ptr.values()) if (p.t === 'btn') h[p.k] = true;
  for (const c in KEYMAP) if (k(c)) h[KEYMAP[c]] = true;
  const r = { x, y, a: inp.press.a, b: inp.press.b, c: inp.press.c, d: inp.press.d, taps: inp.taps }; clearPress(); return r;
}

// ───────── 소리 (전부 합성) ─────────
let AC = null, master, crowdG, musicG, noiseBuf, mute = false;
try { mute = localStorage.getItem('hb-mute') === '1'; } catch (_) {}
function audioOn() {
  if (AC) { if (AC.state !== 'running' && !mute && !document.hidden) AC.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  AC = new C(); master = AC.createGain(); master.gain.value = mute ? 0 : .8; master.connect(AC.destination);
  noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = .6;
  crowdG = AC.createGain(); crowdG.gain.value = 0; s.connect(f); f.connect(crowdG); crowdG.connect(master); s.start();
  musicG = AC.createGain(); musicG.gain.value = .16; musicG.connect(master); nextNote = AC.currentTime + .1;
}
function tone(f0, f1, dur, type, vol, at = 0, out = master) {
  const t = AC.currentTime + at, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .02);
}
function noise(freq, dur, vol, at = 0, type = 'lowpass', out = master) {
  const t = AC.currentTime + at, s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + dur + .02);
}
const SFX = {
  ui: () => tone(660, 990, .08, 'square', .12),
  whiff: () => noise(1800, .12, .16, 0, 'bandpass'),
  hit: () => { noise(2400, .09, .5); tone(220, 90, .1, 'square', .22); },
  heavy: () => { noise(1600, .16, .7); tone(170, 50, .2, 'square', .32); },
  slam: () => { tone(120, 32, .42, 'sine', .95); noise(700, .3, .9); noise(3000, .06, .35); },
  rope: () => tone(150, 260, .16, 'triangle', .3),
  count: () => { noise(1200, .1, .7); tone(140, 70, .12, 'sine', .6); },
  bell: () => { for (const [f, v] of [[1180, .3], [1770, .16], [2630, .1]]) tone(f, f * .995, 1.1, 'sine', v); },
  cheer: () => { if (crowdG) { const t = AC.currentTime; crowdG.gain.cancelScheduledValues(t); crowdG.gain.setTargetAtTime(.5, t, .05); crowdG.gain.setTargetAtTime(.09, t + .9, .7); } },
  fin: () => { tone(200, 1200, .5, 'sawtooth', .18); tone(300, 1800, .5, 'square', .08); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .22, 'square', .2, i * .13)),
  lose: () => [392, 349, 311, 233].forEach((f, i) => tone(f, f * .98, .3, 'square', .16, i * .2)),
};
const played = []; // 최근 효과음 기록(디버그용 아님: 같은 프레임 중복 방지)
function sfx(n) { if (!AC || mute || played.includes(n)) return; played.push(n); SFX[n](); }
function crowd(v) { if (AC) crowdG.gain.setTargetAtTime(v, AC.currentTime, .4); }
// 배경음: 4마디 자작 루프
const BASS = [40,0,40,43, 0,40,45,43, 36,0,36,40, 0,36,43,40, 38,0,38,41, 0,38,45,41, 35,0,35,38, 47,45,43,42];
const LEAD = [64,0,0,67, 0,0,71,0, 72,0,71,0, 67,0,0,0, 69,0,0,72, 0,0,74,0, 71,0,69,0, 66,0,63,0];
let nextNote = 0, step = 0; const hz = m => 440 * 2 ** ((m - 69) / 12);
function music() {
  if (!AC || mute || AC.state !== 'running') return;
  if (nextNote < AC.currentTime - .5) nextNote = AC.currentTime + .05;
  while (nextNote < AC.currentTime + .12) {
    const at = nextNote - AC.currentTime, i = step % 32, on = scr !== 'fight' || (!paused && !M.over);
    if (on) {
      if (BASS[i]) tone(hz(BASS[i]), hz(BASS[i]), .15, 'sawtooth', .55, at, musicG);
      if (LEAD[i] && (step & 64 || scr !== 'fight')) tone(hz(LEAD[i]), hz(LEAD[i]), .2, 'square', .3, at, musicG);
      if (i % 8 === 0) tone(140, 40, .14, 'sine', 1.2, at, musicG);
      if (i % 8 === 4) noise(2500, .1, .6, at, 'highpass', musicG); else if (i % 2 === 0) noise(7000, .03, .25, at, 'highpass', musicG);
    }
    nextNote += 60 / 138 / 4 * 1; step++;
  }
}
function setMute(m) { mute = m; try { localStorage.setItem('hb-mute', m ? '1' : '0'); } catch (_) {} audioOn(); if (AC) { master.gain.value = m ? 0 : .8; if (!m) AC.resume(); } }

// ───────── 선수 ─────────
function mk(ch, x, dir, cpu) {
  return { ch, S: ROSTER[ch], zone:0, weapon:null,damageStage:0, x, y: DEPTH * .55, z: 0, vx: 0, vy: 0, vz: 0, dir, st: 'idle', t: 0, fr: 'idle0', gd: 'n', hp: 100, shown: 100, cpu, combo: 0, comboT: 0, safe: 0,
    want: 'a', plan: '', think: 30, pins: 0, finT: 0, bounce: 0, front: 0, flash: 0, downT: 0, struck: false };
}
// Commit the first visible pose at the same tick as the state change, not on the
// next fighter update. In particular a frozen impact never shows a stale pose.
const FIRST_POSE = { strike:'jl0', grab:'wh0', hit:'hh1', stun:'hh1', fall:'fb0', down:'bump', getup:'sit', dash:'ra0', dkick:'ra0', run:'run0', rope:'rope', elbow:'top', climb:'climb0', top:'top', dive:'eb0', flat:'flat', win:'win0', lose:'down0' };
function set(f, st, o) {
  if(f.st==='weapon'&&st!=='weapon'&&f.weapon&&!f.weaponCharged){f.weapon.uses--;f.weaponCharged=true;if(f.weapon.uses<=0)dropProp(f,true);}
  f.st = st; f.t = 0; f.front = 0;
  if (FIRST_POSE[st]) f.fr = FIRST_POSE[st];
  if (o) Object.assign(f, o);
}
const upright = f => f.st === 'idle' || f.st === 'strike' || f.st === 'grab' || f.st === 'hit' || f.st === 'stun' || f.st === 'run' || f.st === 'rope' || f.st === 'taunt'||f.st==='weapon';
const floored = f => f.st === 'down';
const other = f => f === M.p ? M.e : M.p;
const near = (f, o, rx, ry = 17) => sameZone(f,o)&&Math.abs(o.x - f.x) < rx && Math.abs(o.y - f.y) < ry;
const ahead = (f, o, r, ry = 17) => { const d = (o.x - f.x) * f.dir; return sameZone(f,o)&&d > -8 && d < r && Math.abs(o.y - f.y) < ry; };
const isLow = f => f.hp <= LOW;
const groggy = f => f.hp <= GROGGY || f.finT > 0;
const pinOn = () => !zoneOf(M.p)&&!zoneOf(M.e)&&!M.over && !M.seq && !M.lock && !M.pin && floored(M.e) && groggy(M.e) && !['down', 'fall', 'getup'].includes(M.p.st); // 폴 버튼을 띄울 때
const specialOn=()=>M&&!M.intro&&!M.over&&!M.seq&&!M.lock&&!M.pin&&(pinOn()||(M.p.st==='idle'&&(M.p.weapon||nearbyProp(M.p))));
// 타격: fr = [시각, 그림]. on~off 사이에 주먹이나 발이 뻗은 끝점으로 맞았는지 본다
const STRIKE = {
  jl:    { fr: [[0, 'jl0'], [3, 'jl1'], [5, 'jl2'], [11, 'jl1'], [14, 'jl0']], on: 5, off: 11, end: 17, dmg: 3, hit: 'hh' },
  jr:    { fr: [[0, 'jr0'], [4, 'jr1'], [6, 'jr2'], [13, 'jr1'], [16, 'jr0']], on: 6, off: 13, end: 19, dmg: 3.4, hit: 'hh' },
  heavy: { fr: [[0, 'hv0'], [8, 'hv1'], [11, 'hv2'], [19, 'hv3'], [26, 'idle0']], on: 11, off: 17, end: 31, dmg: 6, big: true, hit: 'hh' },
};
function hurt(a, v, dmg) {
  const lv = a.cpu ? level().dmg : 1; v.hp = clamp(v.hp - dmg * .72 * a.S.pow / v.S.def * lv, 0, 100); v.flash = 5;
  v.damageStage=v.hp<=25?3:v.hp<=50?2:v.hp<=78?1:0;
  if(v.damageStage&&M.fx){const h=contactMarker(v,v.fr,5);
    for(let i=0;i<(v.damageStage===3?5:3);i++)M.fx.push({x:h.x,y:v.y,z:h.z,vx:rnd(-1.2,1.2),vz:rnd(.3,1.8),g:.15,t:0,l:13+rnd(8),c:v.damageStage===3&&i===0?'#bf323f':'#b8eef4'});}

  if (isLow(v) && !v.lowSaid) { v.lowSaid = true; if (v.cpu) say('필살기 찬스!', '#ffe888'); }
}
function impact(x, y, z, big) {
  M.stop = big ? 7 : 3; M.shake = Math.max(M.shake, big ? 9 : 3); sfx(big ? 'heavy' : 'hit');
  for (let i = 0; i < (big ? 12 : 6); i++) M.fx.push({ x, y, z, vx: rnd(-2.4, 2.4), vz: rnd(-1.5, 2.6), t: 0, l: 12 + rnd(8), c: pick(['#fff', '#ffe888', '#ffb030']), g: .12 });
  M.fx.push({ x, y, z, t: 0, l: 7, star: big ? 15 : 9 });
}
function thud(x, y, big) {
  M.shake = Math.max(M.shake, big ? 14 : 8); sfx('slam'); sfx('cheer'); M.cheer = big ? 120 : 60; M.stop = big ? 10 : 5;
  for (let i = 0; i < (big ? 22 : 12); i++) M.fx.push({ x: x + rnd(-26, 26), y: y + rnd(-4, 6), z: 1, vx: rnd(-2, 2), vz: rnd(.4, 1.8), t: 0, l: 16 + rnd(12), c: pick(['#e6f0fa', '#b8cae2', '#fff']), g: .07 });
}
function say(text, col = '#fff', size = 12) { M.msg = { text, col, t: 0, size }; }
function knock(v, dir, pow = 1) { v.dir = -dir; set(v, 'fall', { vx: dir * 2.0 * pow, vy:0, vz: 2.6 * pow, z: Math.max(v.z, 1), downT: downTime(v) });if(v.weapon)dropProp(v); }
const downTime = v => (v.cpu ? 84 : 62) + (100 - v.hp) * 1.1;
function strike(f, kind) { set(f, 'strike', { kind, fr:STRIKE[kind].fr[0][1], struck: false, vx: 0, vy: 0 }); sfx('whiff'); }
const frameAt = (fr, t) => { let i = 0; while (i + 1 < fr.length && fr[i + 1][0] <= t) i++; return fr[i][1]; };
const tipX = (f, fr) => pX(f.ch, fr, 1), tipZ = (f, fr) => pZ(f.ch, fr, 1) + zoff(f, fr);
// World z is clearance above the mat for loose poses. Paired techniques
// instead use atlas origin coordinates (computed by place), exactly once.
const floorZ = (ch, fr) => { const g=at(ch,fr); return (g[5]+g[3])/2-2; };
const zoff = (f, fr) => f.st === 'seq' ? 0 : floorZ(f.ch,fr);
const lerp=(a,b,t)=>a+(b-a)*t;
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const snapPose=(f)=>({x:f.x,y:f.y,z:f.z,dir:f.dir,fr:f.fr,
  hipX:f.x+f.dir*pX(f.ch,f.fr,2),hipZ:f.z+zoff(f,f.fr)+pZ(f.ch,f.fr,2)});
function swoosh(f, a, b) { const p = [a, b].map(q => [f.x + f.dir * tipX(f, q), f.z + tipZ(f, q)]); M.fx.push({ x: p[1][0], y: f.y + 2, z: p[1][1], sx: p[0][0], sz: p[0][1], vx: 0, vz: 0, g: 0, t: 0, l: 10, sw: 1 }); }
// Pose-space collision: the same atlas rectangle, anchor, mirror and airborne offset as sprite().
const COLLIDER = {}, FIGHT_SOURCE = {}, FILTER_CANVAS = {}, GEAR = {}, FACE = {};
const FILTERS = [
  {id:'original',label:'원본'},
  {id:'sharp',label:'선명',edge:.92,limit:34,contrast:.20,sat:1.23,contour:6,lift:4},
  {id:'contrast',label:'대비',edge:.60,limit:29,contrast:.37,sat:1.27,contour:9,lift:2},
  {id:'retro',label:'레트로',edge:.46,limit:24,contrast:.24,sat:1.17,contour:8,lift:4,poster:17},
];
let filterId='sharp';
try { const saved=localStorage.getItem('hb-dot-filter'); if(FILTERS.some(f=>f.id===saved)) filterId=saved; } catch (_) {}
function filterAtlas(ch, collect=false) {
  const base=FIGHT_SOURCE[ch], f=FILTERS.find(k=>k.id===filterId);
  if (!collect && f.id==='original') {
    IMG[ch]=base;
    if(FILTER_CANVAS[ch]) { FILTER_CANVAS[ch].width=1; FILTER_CANVAS[ch].height=1; delete FILTER_CANVAS[ch]; }
    return;
  }
  const c=FILTER_CANVAS[ch] || document.createElement('canvas');
  if(c.width!==base.width||c.height!==base.height){ c.width=base.width; c.height=base.height; }
  const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=false;g.clearRect(0,0,c.width,c.height);g.drawImage(base,0,0);
  const im=g.getImageData(0,0,c.width,c.height),pixels=im.data,stride=c.width;
  const m=collect?(COLLIDER[ch]={}):null;if(collect){GEAR[ch]={};FACE[ch]={};}
  const luma=f.id==='original'?null:new Uint8Array(c.width*c.height);
  if(luma) for(let k=0,n=0;k<pixels.length;k+=4,n++) if(pixels[k+3]) luma[n]=Math.round(pixels[k]*.2126+pixels[k+1]*.7152+pixels[k+2]*.0722);
  for(const [fr,a] of Object.entries(IMG.at[ch])){
    const [x,y,w,h]=a,bits=collect?new Uint8Array(w*h):null;
    if(collect){
      const gear=(lx,lz)=>{const i=Math.floor(lx*2-a[4]),j=Math.floor(-lz*2-a[5]);if(i<0||j<0||i>=w||j>=h)return false;
       const n=((y+j)*stride+x+i)*4,R=pixels[n],G=pixels[n+1],B=pixels[n+2];
       if(pixels[n+3]<180)return false;
       if(ch==='seri')return (G>R*1.12&&B>R*1.12)||(R>30&&R<100&&Math.max(R,G,B)-Math.min(R,G,B)<23);
       if(ch==='halla')return G>R*1.12&&G>B*1.08;
       if(ch==='nabi')return B>G*1.18&&R>G*1.08;
       return R>28&&R<110&&Math.max(R,G,B)-Math.min(R,G,B)<29;
      };
      const marks=[];
      for(const joint of [4,2]){
       const X=a[6+joint*2],Z=a[7+joint*2];let best=Infinity,center=null;
       for(let dz=-12;dz<=12;dz++)for(let dx=-12;dx<=12;dx++){
        if(dx*dx+dz*dz>=best||!gear(X+dx,Z+dz)||!gear(X+dx+2,Z+dz)||!gear(X+dx-2,Z+dz))continue;
        best=dx*dx+dz*dz;center=[X+dx,Z+dz];
       }
       if(center)for(let n=-5;n<=5;n++){const lx=center[0]+n,lz=center[1]+1-Math.abs(n)*.48;if(gear(lx,lz))marks.push([lx,lz,n%2===0]);}
      }
      GEAR[ch][fr]=marks;
      const hx=a[16],hz=a[17];let face=null,best=Infinity;
      for(let dz=-8;dz<=6;dz++)for(let dx=-8;dx<=9;dx++){
        const lx=hx+dx,lz=hz+dz,i=Math.floor(lx*2-a[4]),j=Math.floor(-lz*2-a[5]);
        if(i<0||j<0||i>=w||j>=h)continue;
        const n=((y+j)*stride+x+i)*4,R=pixels[n],G=pixels[n+1],B=pixels[n+2],score=(dx-3)**2+(dz+3)**2;
        if(pixels[n+3]>=180&&R>115&&G>60&&R>G*1.08&&G>B*1.05&&score<best){best=score;face=[lx,lz];}
      }
      FACE[ch][fr]=face||[hx,hz];
    }
    for(let j=0;j<h;j++) for(let i=0;i<w;i++){
      const n=(y+j)*stride+x+i,k=n*4,alpha=pixels[k+3];
      if(bits) bits[j*w+i]=alpha>=180?1:0;
      if(!alpha||!luma)continue;
      const l=luma[n];let sum=0,count=0;
      if(i>0&&pixels[k-1]>=180){sum+=luma[n-1];count++;}
      if(i<w-1&&pixels[k+7]>=180){sum+=luma[n+1];count++;}
      if(j>0&&pixels[k-stride*4+3]>=180){sum+=luma[n-stride];count++;}
      if(j<h-1&&pixels[k+stride*4+3]>=180){sum+=luma[n+stride];count++;}
      const detail=count?clamp((l-sum/count)*f.edge,-f.limit,f.limit):0;
      const contour=count<4&&alpha>=180?-f.contour:0;
      const tone=clamp(l+(l-115)*f.contrast*(1-Math.abs(l-128)/256)+f.lift+detail+contour,3,252);
      const hi=Math.max(pixels[k],pixels[k+1],pixels[k+2])-l,lo=l-Math.min(pixels[k],pixels[k+1],pixels[k+2]);
      const sat=Math.min(f.sat,hi>0?(252-tone)/hi:f.sat,lo>0?(tone-3)/lo:f.sat);
      for(let b=0;b<3;b++){
        let v=tone+(pixels[k+b]-l)*sat;
        if(f.poster) v=clamp(Math.round(v/f.poster)*f.poster,3,252);
        pixels[k+b]=v;
      }
    }
    if(bits)m[fr]={w,h,bits};
  }
  if(luma){g.putImageData(im,0,0);FILTER_CANVAS[ch]=c;IMG[ch]=c;}
  else {IMG[ch]=base;c.width=1;c.height=1;delete FILTER_CANVAS[ch];}
}
function buildColliders(){
  for(const ch of KEYS){FIGHT_SOURCE[ch]=IMG[ch];filterAtlas(ch,true);}
}
function setSpriteFilter(id){
  if(id===filterId||!FILTERS.some(f=>f.id===id))return;
  filterId=id;
  // The active preset is re-rendered from the untouched source once, never from
  // another filtered result. Collision geometry is built once from source alpha.
  for(const ch of KEYS)filterAtlas(ch,false);
  try{localStorage.setItem('hb-dot-filter',id);}catch(_){}
}
function solidLocal(ch, fr, x, z) {
  const a = at(ch,fr), m = COLLIDER[ch]?.[fr];
  if (!m) return false;
  const i = Math.floor(2*x-a[4]), j = Math.floor(-2*z-a[5]);
  return i>=0 && j>=0 && i<m.w && j<m.h && !!m.bits[j*m.w+i];
}
// Snap an authored joint/contact marker to actual visible pixels near the marker.
function contactMarker(f, fr, joint=1) {
  let x=pX(f.ch,fr,joint), z=pZ(f.ch,fr,joint);
  if (!solidLocal(f.ch,fr,x,z)) {
    let best=Infinity, pos=null;
    for (let dz=-8;dz<=8;dz++) for(let dx=-8;dx<=8;dx++) {
      const d=dx*dx+dz*dz;
      if (d<best && solidLocal(f.ch,fr,x+dx,z+dz)) { best=d; pos=[x+dx,z+dz]; }
    }
    if(pos) [x,z]=pos;
  }
  return {x:f.x+f.dir*x,z:f.z+zoff(f,fr)+z};
}
function visibleAt(f, x, screenY) {
  return solidLocal(f.ch,f.fr,(x-f.x)*f.dir,f.y-screenY-f.z-zoff(f,f.fr));
}
function poseContact(f,o,fr,{joint=1,depth=10,radius=3,segment=.24}={}) {
  if (!sameZone(f,o)||Math.abs(f.y-o.y)>depth || (o.x-f.x)*f.dir<-5) return null;
  const tip=contactMarker(f,fr,joint), chest=contactMarker(f,fr,4);
  // Distal limb segment only; the attacker's torso is not a damage hitbox.
  for(let t=0;t<=segment+1e-8;t+=.06) {
    const x=tip.x+(chest.x-tip.x)*t, sy=f.y-(tip.z+(chest.z-tip.z)*t);
    if(!solidLocal(f.ch,fr,(x-f.x)*f.dir,f.y-sy-f.z-zoff(f,fr))) continue;
    for(let d=0;d<=radius;d++) for(let dy=-d;dy<=d;dy++) for(let dx=-d;dx<=d;dx++) {
      if(dx*dx+dy*dy>d*d || !visibleAt(o,x+dx,sy+dy)) continue;
      return {x:x+dx,y:o.y,z:o.y-sy-dy};
    }
  }
  return null;
}
// For downed attacks the visible elbow/body landing pose must overlap a target pixel.
function landingContact(f,o,fr,depth=12) {
  if(!sameZone(f,o)||Math.abs(f.y-o.y)>depth) return null;
  const a=at(f.ch,fr);
  for(let j=0;j<a[3];j+=4) for(let i=0;i<a[2];i+=4) {
    const x=(i+a[4])/2,z=-(j+a[5])/2;
    if(!solidLocal(f.ch,fr,x,z)) continue;
    const wx=f.x+f.dir*x, sy=f.y-f.z-zoff(f,fr)-z;
    if(visibleAt(o,wx,sy)) return {x:wx,y:o.y,z:o.y-sy};
  }
  return null;
}
const corner = f => !zoneOf(f)&&POSTS.find(p => Math.abs(f.x - p[0] * .93) < 34 && Math.abs(f.y - p[1]) < 26);

// The weapon endpoint used for rendering is also the only active
// contact segment. Hits are committed once at the authored swing window.
function weaponLine(f){
 const w=f.weapon,def=propDef(w.id),h=contactMarker(f,f.fr,1),swing=f.st==='weapon';
 const phi=swing?(f.t<8?-.85+(f.t/8)*.25:f.t<13?-.60+(f.t-8)/5*.85:.25+(f.t-13)/12*.5):.95;
 return {x:h.x,y:f.y,z:h.z,dx:Math.cos(phi)*def.range*f.dir,dz:-Math.sin(phi)*def.range,def};
}
function weaponContact(f,o,line){
 if(!sameZone(f,o)||Math.abs(f.y-o.y)>11||o.safe||(o.x-f.x)*f.dir<-6)return null;
 for(let u=.28;u<=1.01;u+=.09){
  const x=line.x+line.dx*u,sy=line.y-line.z-line.dz*u;
  for(let r=0;r<=4;r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++)
    if(i*i+j*j<=r*r&&visibleAt(o,x+i,sy+j))return{x:x+i,y:o.y,z:o.y-sy-j};
 }
 return null;
}
function control(f, c) { // 평상시 조작
  const o = other(f), mv = 1.45 * f.S.spd; let x = c.x, y = c.y; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
  f.vx = x * mv; f.vy = y * mv * .72;
  if (Math.abs(o.x - f.x) > 8 && o.st !== 'fall') f.dir = sign(o.x - f.x);
  const mvg = m > .2; if (mvg) { f.walk = (f.walk || 0) + (x * f.dir >= -.1 ? 1 : -1) * .22 * f.S.spd; f.fr = 'walk' + ((Math.floor(f.walk) % 8 + 8) % 8); } else f.fr = 'idle' + ((f.t / 8 | 0) % 6);
  const lying = floored(o) && near(f, o, 46, 20);
  if(c.d&&f.weapon){dropProp(f);return;}
  if(c.d&&nearbyProp(f)){pickProp(f);return;}
  if(c.c&&gateSide(f)){crossRope(f,gateSide(f));return;}
  if((f.hp<=GROGGY||f.finT>0)&&!mvg)f.fr='dz'+((f.t/11|0)%4);
  if(zoneOf(f)||zoneOf(o))f.goPin=0;
  if (c.a || c.b || c.c || !floored(o) || !groggy(o)) f.goPin = 0; else if (c.d&&!zoneOf(f)&&!zoneOf(o)) f.goPin = 100;
  if (f.goPin) { // 폴: 떨어져 있으면 알아서 다가가 덮친다
    f.goPin--; const dx = o.x - f.x, dy = o.y - f.y, d = Math.hypot(dx, dy); if (near(f, o, 44, 18) && o.t > 6) { f.goPin = 0; return startPin(f, o); }
    if (m > .5 && x * dx + y * dy < 0) f.goPin = 0; else if (d > 1) { f.vx = dx / d * mv; f.vy = dy / d * mv * .72; if (!mvg) { f.walk = (f.walk || 0) + .22 * f.S.spd; f.fr = 'walk' + (Math.floor(f.walk) % 8 + 8) % 8; } }
  }
  if (c.a) {
    if(f.weapon){set(f,'weapon',{fr:'jr0',vx:0,vy:0,struck:false,weaponCharged:false});sfx('whiff');return;}
    if (lying) return set(f, 'elbow', { vx: 0, vy: 0, struck: false, x: f.x + (o.x - f.x) * .4, y: o.y + 1 });
    const n = f.comboT > 0 ? f.combo : 0; f.combo = (n + 1) % 3; f.comboT = 34; return strike(f, ['jl', 'jr', 'heavy'][n]);
  }
  if (c.b) { if(f.weapon)dropProp(f);if (lying) { if (o.t > 6) startLift(f, o); return; } return set(f, 'grab', { vx: 0, vy: 0, gd: dirOf(c, f) }); }
  if (c.c) {
    if (floored(o) || o.st === 'stun') { const p = corner(f); if (p) return set(f, 'climb', { post: p, vx: 0, vy: 0, sx: f.x, sy: f.y }); }
    if (Math.abs(x) > .3) f.dir = sign(x);
    set(f, 'run', { bounce: 0, whip: false });
  }
}
function update(f, c) {
  const o = other(f); f.t++; f.shown += clamp(f.hp - f.shown, -.8, .8); if (f.flash) f.flash--; if (f.safe) f.safe--; if (f.comboT) f.comboT--; if (f.finT) f.finT--;
  switch (f.st) {
    case 'idle': control(f, c); break;
    case 'cross': {
      const u=clamp(f.t/27,0,1),m=ease(u);
      f.x=lerp(f.sx,f.tx,m);f.y=f.sy;f.z=20*Math.sin(Math.PI*u);
      f.fr=u<.25?'climb0':u<.7?'climb1':'up2';f.vx=f.vy=0;
      if(u>=1){f.zone=f.to;f.z=0;set(f,'idle',{safe:14,fr:'idle0'});if(!f.cpu)say(f.zone?'장외! 무기 근처에서 줍기':'링 복귀!','#ffe888',10);}
      break;}
    case 'weapon': {
      if(!f.weapon){set(f,'idle');break;}
      f.vx=f.vy=0;f.fr=f.t<5?'jr0':f.t<10?'jr1':f.t<19?'jr2':'jr1';
      const l=weaponLine(f);
      if(!f.struck&&f.t>=10&&f.t<17&&(upright(o)||floored(o))){
        const hit=weaponContact(f,o,l);
        if(hit){f.struck=true;hurt(f,o,l.def.dmg);impact(hit.x,hit.y,hit.z,true);
          if(floored(o)){set(o,'down',{downT:downTime(o)+34,vx:0,vy:0});}
          else knock(o,f.dir,1.05);
        }
      }
      if(f.t>=27){set(f,'idle');}
      break;}

    case 'taunt': f.vx = f.vy = 0; f.fr = f.t % 40 < 24 ? 'tn0' : 'win0'; if (f.t > 44) set(f, 'idle'); break;
    case 'strike': {
      const s = STRIKE[f.kind], tip = s.fr.find(q => q[0] === s.on)[1]; f.fr = frameAt(s.fr, f.t); f.vx = f.t < s.on ? f.dir * .9 : 0; f.vy = 0; if (f.t === s.on) swoosh(f, s.fr[0][1], tip);
      if (!f.struck && f.t >= s.on && f.t < s.off && upright(o) && !o.safe && (f.contact = poseContact(f,o,f.fr))) {
        f.struck = true; hurt(f, o, s.dmg); o.dir = -f.dir; f.vx = 0;
        impact(f.contact.x, f.contact.y, f.contact.z, s.big); o.vx = f.dir * (s.big ? 1.6 : .9); o.vy = 0;
        if (o.st === 'run' && s.big) knock(o, f.dir);
        else if (s.big) { if (o.hp < 45 && Math.random() < .5) knock(o, f.dir); else { set(o, 'stun', { len: 78, gut:false }); o.fr = 'hh1'; } }
        else if(o.hp<=GROGGY&&!o.groggyShown){o.groggyShown=true;set(o,'stun',{len:65,gut:false,fr:'hh1'});say('그로기!', '#ffbc7c');}
        else set(o, 'hit', { gut: false, len: 16, fr:'hh1' });
      }
      if (f.t >= s.end || (f.struck && c.a && f.t >= s.off)) { set(f, 'idle'); if (c.a) control(f, c); }
      break; }
    case 'hit': { const n = f.gut ? 'hb' : 'hh'; f.fr = n + (f.t < f.len * .6 ? 1 : 0); f.vx *= .86; f.vy = 0; if (f.t >= f.len) set(f, 'idle'); break; }
    case 'stun': f.fr = f.t < 12 ? (f.gut?'hb1':'hh1') : 'dz' + ((f.t / 9 | 0) % 4); f.vx *= .8; f.vy = 0; if (c.taps) f.len -= 5 * c.taps; if (f.t >= f.len) set(f, 'idle', { safe: 14 }); break;
    case 'grab':
      f.fr = f.t < 4 ? 'wh0' : f.t < 14 ? 'lock0' : 'lock2'; f.vx = f.t < 11 ? f.dir * 1.6 : 0;
      if (f.t >= 4 && f.t < 13 && upright(o) && !o.safe && poseContact(f,o,f.fr,{joint:0,depth:10,radius:4,segment:.18})) { startLock(f, o); break; }
      if (f.t > 26) set(f, 'idle'); break;
    case 'run': run(f, o, c); break;
    case 'rope': f.fr = 'rope'; f.vx = 0; if (f.t === 1) { sfx('rope'); M.rope[f.x > 0 ? 1 : 0] = 14; } if (f.t > 9) { f.dir = -f.dir; const w = f.whip; f.bounce++; set(f, 'run', { whip: w }); } break;
    case 'dash': { // 달려들며 치는 기술: 래리어트, 니킥
      const kn = f.ch === 'seri', on = f.t >= 5 && f.t < 16; f.fr = f.t < 5 ? 'ra0' : f.t < 18 ? 'ra1' : kn ? 'up2' : 'jr1'; if (f.t === 5) swoosh(f, 'ra0', 'ra1'); f.vx = f.struck ? 0 : f.dir * (f.t < 14 ? 3.2 * f.S.spd : 1); f.z = kn ? Math.max(0, 14 * Math.sin(Math.min(1, f.t / 18) * Math.PI)) : 0; runHit(f, o, 14, on); if (f.t > 26) set(f, 'idle', { z: 0 }); break; }
    case 'dkick': f.fr = f.t < 6 ? 'ra0' : f.t < 20 ? 'ra1' : 'fb1'; f.vx = f.struck ? f.dir * .45 : f.dir * 3.4; f.z = Math.max(0, 30 * Math.sin(Math.min(1, f.t / 24) * Math.PI) - 34 * Math.max(0, f.t / 24 - .4)); runHit(f, o, 14, f.t > 5 && f.t < 20);
      if (f.t >= 24) { f.z = 0; sfx('slam'); set(f, 'down', { vx: 0, vy: 0, downT: 18, dir: f.dir }); } break;
    case 'fall':
      f.fr = f.vz > .9 ? 'fb0' : 'fb1'; f.z += f.vz; f.vz -= .24; f.y = clamp(f.y, 3, DEPTH - 3);
      if (f.z <= 0) { f.z = 0; if (f.vz < -1.2) thud(f.x, f.y, false); f.vx *= .3; set(f, 'down'); } break;
    case 'down':
      f.z = 0; f.vy = 0; f.vx *= .8; f.fr = f.t < 7 ? 'bump' : 'down' + ((f.t / 26 | 0) % 2); if (c.taps) f.downT -= 5 * c.taps; if (f.t >= f.downT) set(f, 'getup'); break;
    case 'getup': f.vx = f.vy = 0; f.fr = f.t < 5 ? 'sit' : f.t < 11 ? 'up1' : f.t < 17 ? 'up0' : 'up2'; if (f.t > 23) set(f, 'idle', { safe: 10, plan: '' }); break;
    case 'elbow':
      f.fr = f.t < 6 ? 'top' : f.t < 20 ? 'eb0' : 'eb1'; f.z = f.t < 6 ? 0 : f.t < 20 ? 20 * Math.sin((f.t - 6) / 14 * Math.PI) : 0; f.vx = f.vy = 0; f.front = 1;
      if (f.t === 20) { sfx('slam'); M.shake = 6; const contact = floored(o) && landingContact(f,o,'eb1'); if (contact) { hurt(f, o, 7); impact(contact.x, contact.y, contact.z, true); o.downT += 16; set(o, 'down', { downT: o.downT - o.t }); } }
      if (f.t > 38) set(f, 'idle'); break;
    case 'climb': {
      const k = clamp(f.t / 26, 0, 1), px = f.post[0] * .97, py = f.post[1] ? DEPTH - 4 : 2; f.x = f.sx + (px - f.sx) * k; f.y = f.sy + (py - f.sy) * k; f.z = 56 * k * k; f.vx = f.vy = 0; f.fr = k < .85 ? 'climb' + ((f.t / 6 | 0) % 2) : 'top'; f.dir = f.post[0] < 0 ? 1 : -1;
      if (f.t >= 26) { set(f, 'top'); sfx('cheer'); } break; }
    case 'top':
      f.fr = 'top'; f.vx = f.vy = 0;
      if ((c.a || c.b || c.c || f.t > 80) && f.t > 5) { const ok = Math.abs(o.x - f.x) < 210; set(f, 'dive', { sx: f.x, sy: f.y, tx: ok ? o.x : f.x + f.dir * 150, ty: ok ? o.y + 1 : f.y }); sfx('whiff'); } break;
    case 'dive': {
      const k = f.t / 34; f.x = f.sx + (f.tx - f.sx) * k; f.y = f.sy + (f.ty - f.sy) * k; f.z = 56 * (1 - k) + 44 * Math.sin(k * Math.PI); f.fr = f.t < 7 ? 'eb0' : 'splash'; if (f.t < 7) f.z = 56 + f.t; f.front = 1; f.vx = f.vy = 0;
      if (f.t >= 34) {
        f.z = 0; f.fr = 'flat'; const hit = (floored(o) || upright(o)) && landingContact(f,o,f.fr); thud(f.x, f.y, !!hit);
        if (hit) { hurt(f, o, 17); if (floored(o)) { o.downT += 40; } else knock(o, f.dir); say('다이빙 성공!', '#ffe888'); set(f, 'flat', { len: 22 }); }
        else { hurt(o, f, 7); say('빗나갔다!', '#b8cae2'); set(f, 'flat', { len: 60 }); }
      } break; }
    case 'flat': f.fr = 'flat'; f.vx = f.vy = 0; f.front = 1; if (f.t > f.len) set(f, 'getup'); break;
    case 'win': f.fr = f.t % 30 < 15 ? 'win0' : 'win1'; f.vx = f.vy = 0; break;
    case 'lose': f.fr = 'down' + ((f.t / 30 | 0) % 2); f.vx = f.vy = 0; break;
  }
  if (!['seq', 'pin', 'pinned', 'climb', 'top', 'dive', 'lock','cross'].includes(f.st)) {
    f.x += f.vx; f.y = clamp(f.y + f.vy, 3, DEPTH - 3); if (f.st !== 'rope') f.x=boundX(f,f.x);
  }
}
function run(f, o, c) {
  f.fr = 'run' + ((f.t * f.S.spd / 3.4 | 0) % 8); f.vx = f.dir * 2.9 * f.S.spd * (f.whip ? 1.05 : 1); f.vy = f.whip ? clamp(o.y - f.y, -.5, .5) : c.y * .9;
  if(zoneOf(f)&&Math.abs(boundX(f,f.x+f.dir*4)-f.x)<3){return set(f,'idle',{vx:0});}
  if (!zoneOf(f)&&Math.abs(f.x) >= halfW(f.y) - 2 && sign(f.x) === f.dir) { if (f.bounce >= 2) return set(f, 'idle'); return set(f, 'rope', { vx: 0 }); }
  if (c.a && f.weapon){set(f,'weapon',{fr:'jr0',vx:0,vy:0,struck:false,weaponCharged:false});return;}
  if (c.a && (!f.whip || f.bounce > 0)) { sfx('whiff'); return set(f, f.ch === 'nabi' ? 'dkick' : 'dash', { struck: false }); }
  if (c.b && !f.whip) return set(f, 'grab', { gd: dirOf(c, f) });
  if (!f.whip && (c.c || c.x * f.dir < -.6) && f.t > 8) return set(f, 'idle');
  if (f.whip && f.bounce && f.t > 46) return set(f, 'idle');
}
function runHit(f, o, dmg, on) {
  if (!on || f.struck || !upright(o) || o.safe) return;
  const contact = poseContact(f,o,f.fr,{radius:4,depth:10,segment:.24}); if (!contact) return;
  f.struck = true; f.vx = 0; const counter = o.st === 'run' && o.dir === -f.dir; hurt(f, o, counter ? dmg + 3 : dmg); impact(contact.x,contact.y,contact.z,true); knock(o, f.dir, counter ? 1.35 : 1.15); sfx('cheer'); M.cheer = 50;
  if (counter) say('카운터!', '#ffe888');
}

// ───────── 힘겨루기 ─────────
function lockPose(k) {
  const {a,b}=k, u=ease(k.t/10), phase=(k.t/8|0)%4;
  a.fr='lock'+phase; b.fr='lock'+((phase+2)%4);
  const target=clamp((pX(a.ch,a.fr,0)+pX(b.ch,b.fr,4)+pX(b.ch,b.fr,0)+pX(a.ch,a.fr,4))/2,28,72);
  k.gap=k.gap===undefined?target:lerp(k.gap,target,.35);const gap=k.gap;
  const [lo,hi]=bounds(a,k.y),mid=clamp(k.mid,lo+gap/2,hi-gap/2);
  a.x=lerp(k.ax,mid-a.dir*gap/2,u); b.x=lerp(k.bx,mid-b.dir*gap/2,u);
  a.y=lerp(k.ay,k.y,u);b.y=lerp(k.by,k.y,u);
  a.z=b.z=0;
}
function beginLock(a,b,g=0) {
  const k=M.lock={a,b,t:0,g,ax:a.x,bx:b.x,ay:a.y,by:b.y,mid:(a.x+b.x)/2,y:(a.y+b.y)/2};
  a.dir=sign(b.x-a.x);b.dir=-a.dir;
  for(const f of [a,b])set(f,'lock',{vx:0,vy:0,z:0,want:'b'});
  lockPose(k);return k;
}
function startLock(a, b) {
  if(!sameZone(a,b))return;
  if(a.weapon)dropProp(a);if(b.weapon)dropProp(b);
  const adv=b.st==='stun'||(b.st==='run'&&b.whip), wasRun=b.st==='run';
  if(wasRun)return startSeq('toss',a,b);
  if(a.cpu)a.gd=aiMove(a,b);
  if(adv&&a.gd)return startSeq(grabId(a,b,a.gd),a,b);
  beginLock(a,b);sfx('hit');
  if(a.cpu||b.cpu){const c=a.cpu?a:b;c.want=pick(['a','b','b','b','c']);c.gd=aiMove(c,other(c));if(c.gd==='n')c.want='b';}
}
function startLift(a, v) { const id = sign(a.x - v.x) === v.dir ? 'lift_f' : 'lift_h'; if (Math.abs(a.x - v.x) < 1) a.x -= a.dir; startSeq(id, a, v); }
function holdLock(a,v){
  beginLock(a,v,.3+(1-v.hp/100)*.35);
  for(const f of [a,v])f.gd='n';
  const c=a.cpu?a:v;c.gd=aiMove(c,other(c));clearPress();
}
const aiMove = (c, v) => isLow(v) ? (Math.random() < .75 ? 'n' : pick(['f', 'b', 'v'])) : pick(['n', 'f', 'b', 'v']);
function updateLock(ci) { // g>0 이면 lock.a 우세
  const k = M.lock, { a, b } = k; k.t++;
  for (const f of [a, b]) {
    const s = f === a ? 1 : -1, c = f.cpu ? null : ci; let p = (f.hp - other(f).hp) / 100 * .0025;
    if (f.cpu && !M.demo) p += level().push * (.7 + .6 * Math.random()); else if (c) { p += c.taps * .135 * (.9 + .1 * f.S.pow); if (c.a) f.want = 'a'; if (c.b) f.want = 'b'; if (c.c) f.want = 'c'; f.gd = dirOf(c, f); }
    k.g += s * p;
  }
  lockPose(k);
  const j = Math.round(clamp(k.g,-1,1) * 5) * a.dir;
  k.jx = j + (k.t % 4 < 2 ? 1 : 0);
  if ((k.t >= 10 && Math.abs(k.g) >= 1) || k.t > 170) {
    M.lock = null;
    if (Math.abs(k.g) < .08) { for (const f of [a, b]) set(f, 'hit', { len: 16, vx: -f.dir * 2.4 }); return; }
    const w = k.g > 0 ? a : b, l = other(w); startSeq(w.want === 'a' ? 'knee' : w.want === 'c' ? 'whip' : grabId(w, l, w.gd), w, l);
  }
}

// ───────── 잡기 기술 ─────────
/* 열쇠 장면: H(시각, 공격자 그림, 상대 그림, 공격자 점, 상대 점, 앞, 위, 옵션) = 공격자의 손 등에 상대 몸을 붙임
              F(시각, 공격자 그림, 상대 그림, 상대 앞쪽 거리, 상대 높이, 옵션)        = 상대를 자유 위치에 둠(다음 장면까지 부드럽게 이동)
   점: 0 두 손, 1 타격점, 2 골반, 3 목, 4 가슴, 5 머리. 옵션: w 공격자 높이, m 공격자 앞 이동, ad 공격자 방향(-1 뒤돌기), vd 상대 방향(1 같은 쪽), f 상대가 앞에 그려짐
   공중 그림(vt 등)의 높이는 몸 중심 높이다. */
const H = (t, a, v, ai, vi, x = 0, z = 0, o = {}) => ({ t, a, v, ai, vi, x, z, h: 1, ...o });
const F = (t, a, v, x, z = 0, o = {}) => ({ t, a, v, x, z, h: 0, ...o });
const G = { ad: -1 }, T = { ad: 1 }, B = { vd: 1 };
const SEQ = {
  whip: { name: '로프 반동', dmg: 0, hit: 20, end: 30, k: [F(0,'lock0','lock1',44), F(6,'wh0','vb0',46), F(14,'wh1','run2',56)] },
  // 누운 상대 일으키기: 발 쪽에서 팔을 당기거나(lift_f), 머리 쪽에서 안아 세운다(lift_h). 끝나면 유리한 힘겨루기로 이어진다
  lift_f: { name: '일으키기', dmg: 0, hit: -1, end: 50, lift: true, k: [F(0,'up2','down0',44), F(7,'pk0','down1',44), F(17,'pk0','sit',42), F(26,'pk1','up1',44), F(35,'pk1','vb0',45), F(44,'wh0','vb0',46)] },
  lift_h: { name: '일으키기', dmg: 0, hit: -1, end: 50, lift: true, k: [F(0,'up2','down0',50,0,B), F(7,'pk0','down1',50,0,B), F(17,'pk0','sit',36,0,B), F(26,'pk1','up1',38,0,B), F(35,'pk1','hb0',42,0,B), F(44,'wh0','dz1',46,0,{vd:-1})] },
  toss: { name: '받아 던지기', dmg: 13, hit: 32, end: 52, k: [F(0,'lock1','vb0',38), F(5,'wh0','vt10',22,54), F(11,'wh1','vt8',2,72), F(17,'wh1','vt6',-18,64,G), F(24,'kneel','vt4',-40,36), F(32,'kneel','bump',-58)] },
  knee: { name: '무릎차기', dmg: 9, hit: 12, hits: [30], big: 1, end: 44, stun: true, k: [F(0,'kn0','vb0',42), F(7,'kn1','vb0',38), F(12,'kn1','hb1',37), F(20,'kn0','hb0',40), F(26,'kn1','hb0',37), F(30,'kn1','hb1',38), F(38,'wh0','hb1',44)] },
  // 세리: 체조로 다진 유연한 던지기
  seri_n: { name: '회전 암드래그', dmg: 12, hit: 36, end: 56, k: [F(0,'ad0','vb0',40), F(9,'ad0','vt10',18,54,{f:1}), F(15,'ad1','vt8',2,66,G), F(22,'ad1','vt6',-20,58), F(29,'ad1','vt4',-40,34), F(36,'ad1','bump',-56), F(46,'kneel','bump',-56)] },
  seri_f: { name: '브리지 수플렉스', dmg: 15, hit: 48, end: 82, get: 1, k: [H(0,'su0','vb1',4,3,14,-6), H(10,'su0','vt9',0,2,6,4), H(16,'su1','vt8',0,2,6,2), H(24,'su1','vt7',0,2,2,4), H(34,'arch','vt6',0,2,-2,2), H(41,'bridge','vt5',0,2,-10,-4), F(48,'bridge','bump',-62)] },
  seri_b: { name: '저먼 수플렉스', dmg: 16, hit: 50, end: 86, get: 1, k: [H(0,'gs0','hb0',0,2,2,0,{vd:1,f:1}), H(10,'gs0','vh0',0,2,2,4,B), H(18,'arch','vt1',0,2,6,2,B), H(24,'arch','vt3',0,2,0,2,B), H(31,'bridge','vt4',0,2,-6,2,B), H(38,'bridge','vt6',0,2,-8,2,B), F(50,'bridge','bump',-70,0,B)] },
  seri_v: { name: '시저스 휩', dmg: 13, hit: 46, end: 62, get: 1, k: [F(0,'ms0','vb0',40), F(7,'hs0','hh0',44,0,{w:78,m:-4}), F(16,'hs0','hb0',42,0,{w:76,m:-2}), F(22,'hs1','vt10',30,50,{w:58,m:14}), F(30,'hs1','vt8',8,54,{w:50,m:22}), F(38,'vt11','vt5',-22,38,{w:48,m:26}), F(46,'kneel','bump',-46,0,{m:28,ad:-1})] },
  seri_x: { fin: true, dmg: 27, hit: 98, end: 118, get: 1, star: 14, k: [F(0,'hv0','dz0',46), F(8,'hv1','dz1',46), F(14,'hv2','hh1',46,0,{ev:'big'}), F(20,'hv2','fb0',56), F(26,'hv3','fb1',64,24), F(34,'idle0','bump',72,0,{ev:'thud'}), F(44,'tn0','down0',72), F(58,'ms0','down1',72,0,G), F(66,'ms1','down1',72,0,{w:88,m:14,f:0}), F(74,'ms2','down1',72,0,{w:116,m:34}), F(84,'vt8','down1',72,0,{w:98,m:54}), F(91,'splash','down1',72,0,{w:52,m:68,ad:1}), F(98,'flat','bump',72,0,{m:74})] },
  // 한라: 샅바를 잡고 뽑아 드는 씨름 기술
  halla_n: { name: '안다리걸기', dmg: 13, hit: 32, end: 52, k: [F(0,'sb0','lock1',38), F(8,'tl0','hh0',32), F(18,'tl0','fb0',36,0,{m:2}), F(25,'tl1','fb1',42,22,{m:4}), F(32,'tl1','bump',50,0,{m:10})] },
  halla_f: { name: '들배지기', dmg: 15, hit: 46, end: 64, k: [H(0,'sb0','vb0',0,2,6,4), H(8,'bl0','vh0',0,2,4,-4), H(18,'bl1','vh1',0,2,2,2), H(26,'bl1','vt1',0,2,0,8), H(32,'bl1','vt2',0,2,2,10), F(38,'bl2','vt3',44,34), F(46,'bl2','bump',50)] },
  halla_b: { name: '뒤집기', dmg: 15, hit: 42, end: 64, k: [F(0,'sb0','lock0',38), H(6,'dj0','vb1',4,4,4,14,{f:0}), H(14,'dj0','vt9',4,2,0,22), H(20,'dj1','vt8',4,2,-2,20), H(26,'dj1','vt7',3,2,-6,18), F(33,'arch','vt5',-38,54), F(42,'arch','bump',-62), F(52,'kneel','bump',-62,0,G)] },
  halla_v: { name: '어깨메치기', dmg: 17, hit: 58, end: 82, get: 1, k: [H(0,'sb0','vb0',0,2,6,4), H(8,'ps0','vt2',0,2,2,0,B), H(18,'pr0','vt3',0,2,0,2,{vd:1,m:2}), H(24,'pr1','vt3',0,2,0,1,{vd:1,m:14}), H(30,'pr2','vt3',0,2,0,2,{vd:1,m:26}), H(36,'pr3','vt3',0,2,0,1,{vd:1,m:38}), H(42,'pr0','vt3',0,2,0,2,{vd:1,m:50}), F(49,'ps1','vt3',76,50,{vd:1,m:56,w:18}), F(58,'tl1','bump',88,0,{vd:1,m:60})] },
  halla_x: { fin: true, dmg: 28, hit: 90, end: 112, k: [F(0,'pb0','vb0',40), H(8,'pb0','vb1',0,4,0,0), H(18,'pb1','vt10',0,2,4,2), H(26,'pb1','vs0',0,2,6,4), H(44,'pb2','vs0',0,2,8,-2), H(76,'pb2','vs1',0,2,10,2), F(83,'pb3','vt2',44,52), F(90,'pb3','bump',54)] },
  // 나비: 몸을 날려 감아 던지는 공중 기술
  nabi_n: { name: '목감아 던지기', dmg: 12, hit: 36, end: 56, k: [H(0,'sm0','vb0',0,3,0,-8,{ad:-1}), H(10,'sm0','vt10',0,3,0,0), F(17,'sm1','vt8',4,58), F(24,'sm1','vt6',-20,54), F(30,'sm1','vt4',-40,32), F(36,'sm1','bump',-56), F(46,'kneel','bump',-56)] },
  nabi_f: { name: '허리케인라나', dmg: 15, hit: 58, end: 78, get: 1, k: [F(0,'top','lock0',42), F(6,'eb0','hh0',40,0,{w:30,m:8}), F(13,'hr0','hb0',42,0,{w:92,m:26}), F(26,'hr1','hb0',42,0,{w:80,m:24}), F(34,'hr1','vb1',38,0,{w:62,m:20}), F(40,'hr2','vt9',26,44,{w:52,m:18}), F(47,'hr2','vt7',-2,48,{w:48,m:20}), F(53,'vt10','vt5',-26,32,{w:30,m:24}), F(58,'kneel','bump',-42,0,{m:28,ad:-1})] },
  nabi_b: { name: '회오리 DDT', dmg: 16, hit: 62, end: 68, get: 1, k: [F(0,'top','vb0',42), F(6,'td0','vb0',42,0,{w:66,m:20}), F(13,'td1','vb0',42,0,{w:72,m:34,f:1}), F(20,'td0','vb0',42,0,{w:70,m:62,ad:-1}), F(27,'td1','vb0',42,0,{w:70,m:46,f:0}), F(33,'td0','vb1',42,0,{w:62,m:18,ad:1}), F(39,'td2','vt8',34,42,{m:6}), F(46,'td2','vt7',30,38,{m:4}), F(54,'td2','vt5',38,24), F(62,'td2','bump',44)] },
  nabi_v: { name: '쌍무릎 꽂기', dmg: 15, hit: 24, end: 72, get: 1, k: [F(0,'top','lock0',42), F(6,'dn0','hb0',42,0,{w:64,m:12}), F(16,'dn0','vb0',40,0,{w:44,m:16}), F(24,'dn1','vb1',38,0,{m:10}), F(32,'dn1','hh1',44), F(40,'dn1','fb0',54), F(47,'dn1','fb1',62,24), F(54,'dn1','bump',70,0,{ev:'thud'})] },
  nabi_x: { fin: true, dmg: 26, hit: 104, end: 122, get: 1, star: 12, k: [F(0,'hv0','dz0',48), F(6,'hv1','dz1',48), F(12,'hv2','hh1',48,0,{ev:'big'}), F(20,'hv3','fb0',58), F(26,'idle0','fb1',66,24), F(34,'win0','bump',74,0,{ev:'thud'}), F(52,'top','down0',74), F(59,'eb0','down0',74,0,{w:40,m:8,f:0}), F(65,'vt11','down0',74,0,{w:104,m:18}), F(69,'vt9','down1',74,0,{w:116,m:26}), F(73,'vt7','down1',74,0,{w:124,m:34}), F(77,'vt5','down1',74,0,{w:128,m:42}), F(81,'vt3','down1',74,0,{w:124,m:49}), F(85,'vt1','down1',74,0,{w:116,m:56}), F(90,'splash','down1',74,0,{w:98,m:63}), F(104,'flat','bump',74,0,{m:76})] },
  // 마그마: 들어서 찍는 힘 기술
  magma_n: { name: '바디슬램', dmg: 14, hit: 48, end: 66, k: [H(0,'bs0','vb0',0,2,8,4), H(9,'bs1','vt1',0,2,4,-6), H(16,'bs1','vt3',0,2,4,0), F(40,'bs2','vt3',44,36), F(48,'bs2','bump',50)] },
  magma_f: { name: '용암 조이기', dmg: 4, hit: 22, hits: [40, 58, 76], big: 1, end: 96, k: [F(0,'bs0','vb0',40), H(8,'bh0','vh0',0,2,6,-16), H(22,'bh1','vh1',0,2,6,-14), H(30,'bh0','vh0',0,2,6,-16), H(40,'bh1','vh1',0,2,6,-14), H(48,'bh0','vh0',0,2,6,-16), H(58,'bh1','vh1',0,2,6,-14), H(66,'bh0','vh0',0,2,6,-16), H(76,'bh1','vh1',0,2,6,-14), F(84,'bs1','bump',36,23), F(90,'idle0','bump',56,0,{ev:'thud'})] },
  magma_b: { name: '분화구 찍기', dmg: 16, hit: 58, end: 82, get: 1, k: [H(0,'bs0','vb0',0,2,8,4), H(9,'ss0','vt2',0,2,0,2), H(18,'ss0','vt3',0,2,0,2,G), H(26,'ss0','vt3',0,2,0,2,T), H(34,'ss0','vt3',0,2,0,2,G), H(42,'ss0','vt3',0,2,0,4,T), F(50,'bs2','vt3',36,40,{w:8}), F(58,'ss1','bump',38,0)] },
  magma_v: { name: '기둥 찍기', dmg: 17, hit: 62, end: 80, k: [H(0,'cs0','hh0',1,3,4,-4), H(12,'cs0','vc0',1,3,4,-2), H(20,'cs1','vc1',1,3,4,-2), H(28,'cs1','vc0',1,3,4,-2), H(36,'cs1','vc1',1,3,4,-2), H(44,'cs1','vc0',1,3,4,-2), F(54,'cs2','vt2',50,56), F(62,'cs2','bump',58)] },
  magma_x: { fin: true, dmg: 29, hit: 122, end: 142, get: 1, k: [H(0,'bs0','vb0',0,2,8,4), H(9,'bs1','vt3',0,2,4,0), H(18,'gp1','vt3',0,2,2,10), H(26,'gp0','vt3',0,2,2,10), H(38,'gp1','vt3',0,2,2,10), H(46,'gp0','vt3',0,2,2,10), F(60,'bs2','vt3',46,60), F(68,'bs2','bump',54,0,{ev:'thud'}), F(80,'win0','down0',54), F(94,'top','down0',54), F(101,'eb0','down1',54,0,{w:34,m:10,f:0}), F(109,'splash','down1',54,0,{w:88,m:28}), F(122,'flat','bump',54,0,{m:52})] },
};
const MV = { n: ['', '●'], f: ['앞', '▶'], b: ['뒤', '◀'], v: ['위아래', '▲'] };
const moveName = (ch, d) => d === 'x' ? ROSTER[ch].fin : SEQ[ch + '_' + d].name;
const dirOf = (c, f) => { const x = c.x * f.dir, y = Math.abs(c.y); return Math.hypot(c.x, c.y) < .4 ? 'n' : y > Math.abs(x) ? 'v' : x > 0 ? 'f' : 'b'; };
const grabId = (f, o, d) => f.ch + '_' + (d === 'n' && isLow(o) ? 'x' : d);
const at = (ch, fr) => { const a = IMG.at[ch][fr]; if (!a) throw new Error('그림 없음 ' + ch + ' ' + fr); return a; };
const pX = (ch, fr, i) => at(ch, fr)[6 + i * 2], pZ = (ch, fr, i) => at(ch, fr)[7 + i * 2], airy = (ch, fr) => at(ch, fr)[18];
function startSeq(id, a, v) {
  if(a.weapon)dropProp(a);if(v.weapon)dropProp(v);
  if(zoneOf(a)&&!id.startsWith('lift_'))id='knee';
  const s=SEQ[id], a0=snapPose(a), v0=snapPose(v);
  a.dir=sign(v.x-a.x);if(Math.abs(v.x-a.x)<1)a.dir=a0.dir;
  v.dir=-a.dir;
  set(a,'seq',{vx:0,vy:0,z:0});set(v,'seq',{vx:0,vy:0,z:0});
  let st={w:0,m:0,ad:1,vd:-1,f:1};
  const keys=s.k.map(e=>(st={...st,w:0,ev:undefined,...e},st)),k=[];
  // Show the horizontal landing silhouette *before* the contact tick.
  // Both bodies descend continuously; the mat impact is still at the
  // original authored key. This bridges upright/rotated and prone atlases.
  for(const e of keys){
    const prev=k[k.length-1],gap=prev?e.t-prev.t:0;
    if(prev&&e.v==='bump'&&prev.v!=='bump'&&gap>=5){
      const t=e.t-Math.min(6,gap-2),u=(t-prev.t)/gap;
      const press=e.a==='flat';
      k.push({...e,t,h:0,x:prev.h?e.x-sign(e.x)*6:lerp(prev.x,e.x,u),m:lerp(prev.m,e.m,u),a:press?'flat':prev.a,
        w:press?Math.max(18,Math.min(38,(prev.w||36)*.45)):prev.w,
        z:Math.max(18,Math.min(38,(prev.z||44)*.52)),ev:undefined});
    }
    k.push(e);
  }
  const q=M.seq={id,s,k,a,v,t:0,dir:a.dir,x0:a0.x,x1:a0.x,a0,v0,y: (a0.y+v0.y)/2,i:-1,done:0};
  // Plan the whole trajectory within the ring, rather than clamping one body
  // independently during the throw. Preserve the incoming positions on tick 0.
  let lo=0,hi=0;
  for(const e of k){const p=place(q,e,0);lo=Math.min(lo,p.vx-14,p.ax-14);hi=Math.max(hi,p.vx+14,p.ax+14);}
  const [zoneLo,zoneHi]=bounds(a,q.y);
  q.x1=zoneLo-lo<zoneHi-hi?clamp(s.lift?v0.x-q.dir*k[0].x:a0.x,zoneLo-lo,zoneHi-hi):(zoneLo+zoneHi-lo-hi)/2;
  a.fr=a0.fr;v.fr=v0.fr;a.dir=a0.dir;v.dir=v0.dir;a.z=a0.hipZ-pZ(a.ch,a.fr,2);v.z=v0.hipZ-pZ(v.ch,v.fr,2);
  if(s.fin){sfx('fin');M.banner={t:0,text:a.S.fin,who:a};M.stop=34;}
  else if(id!=='whip'&&!s.lift)say(s.name,a.S.col);
}
function place(q,e,bx){
  const {a,v,dir}=q,ad=dir*e.ad,vd=dir*e.vd;let ax=bx+dir*e.m;
  const ag=floorZ(a.ch,e.a),vg=floorZ(v.ch,e.v),az=Math.max(ag,airy(a.ch,e.a)?e.w-pZ(a.ch,e.a,2):e.w+ag);
  let vx,vz;
  if(e.h){
    vx=ax+ad*(pX(a.ch,e.a,e.ai)+e.x)-vd*pX(v.ch,e.v,e.vi);
    vz=Math.max(vg,az+pZ(a.ch,e.a,e.ai)+e.z-pZ(v.ch,e.v,e.vi));
  }else{
    vx=bx+dir*e.x;vz=Math.max(vg,airy(v.ch,e.v)?e.z-pZ(v.ch,e.v,2):e.z+vg);
  }
  // Knee strikes and stomp/press end frames use the actual contact landmark.
  if(q.id==='knee'&&e.a==='kn1')vx=ax+ad*pX(a.ch,e.a,1)-vd*pX(v.ch,e.v,4);
  if(q.id.endsWith('_x')&&e.a==='flat') {
    ax=vx+vd*pX(v.ch,e.v,4)-ad*pX(a.ch,e.a,4);
  }
  return {ax,az,ap:az+pZ(a.ch,e.a,2),ah:ax+ad*pX(a.ch,e.a,2),vx,vz,vp:vz+pZ(v.ch,e.v,2),vh:vx+vd*pX(v.ch,e.v,2),ad,vd};
}
function updateSeq(){
  const q=M.seq,{s,a,v,k}=q;q.t++;
  let i=0;while(i+1<k.length&&k[i+1].t<=q.t)i++;
  const A=k[i],C=k[i+1]||A,u=C===A?0:(q.t-A.t)/(C.t-A.t),bx=lerp(q.x0,q.x1,ease(q.t/16)),p=place(q,A,bx),n=place(q,C,bx);
  const ent=ease(q.t/(s.lift?12:7));
  // One clock for both actors. Interpolate their world-space hip positions,
  // not the top left of two differently cropped frames. Grounded frames
  // use their own floor anchor. Keep grip points coupled until release.
  a.fr=A.a;v.fr=A.v;a.dir=p.ad;v.dir=p.vd;
  a.y=lerp(q.a0.y,q.y,ent);v.y=lerp(q.v0.y,q.y,ent);
  a.x=lerp(q.a0.hipX,lerp(p.ah,n.ah,u),ent)-a.dir*pX(a.ch,a.fr,2);
  const ag=floorZ(a.ch,a.fr),vg=floorZ(v.ch,v.fr);
  a.z=Math.max(ag,lerp(q.a0.hipZ,lerp(p.ap,n.ap,u),ent)-pZ(a.ch,a.fr,2));
  if(!airy(a.ch,A.a)&&!airy(a.ch,C.a)&&!A.w&&!C.w)a.z=ag;
  let vh=lerp(p.vh,n.vh,u),vp=lerp(p.vp,n.vp,u);
  if(A.h){
    const gripU=C.h&&C.ai===A.ai&&C.vi===A.vi?u:0;
    const hx=a.x+a.dir*(pX(a.ch,A.a,A.ai)+lerp(A.x,C.x,gripU));
    const hz=a.z+pZ(a.ch,A.a,A.ai)+lerp(A.z,C.z,gripU);
    const gx=hx-v.dir*pX(v.ch,A.v,A.vi),gz=Math.max(vg,hz-pZ(v.ch,A.v,A.vi));
    // Start the follow-through just before a release key so a grip
    // doesn't teleport into a free-flight pose at the key boundary.
    const gh=gx+v.dir*pX(v.ch,A.v,2),gp=gz+pZ(v.ch,A.v,2);
    const moving=C!==A&&(C.a!==A.a||C.v!==A.v||C.ad!==A.ad||C.vd!==A.vd||C.h!==A.h||C.ai!==A.ai||C.vi!==A.vi);
    // When the grip pose itself changes, the receiver follows the next
    // authored joint trajectory continuously. Static grips stay exact.
    vh=moving?lerp(gh,n.vh,u):gh;
    vp=moving?lerp(gp,n.vp,u):gp;
    // Share horizontal correction across the bodies, so a moving hold
    // stays coupled rather than only the victim sliding away from the hand.
    // During release the coupling eases out; both keep their momentum.
    const grip=C.h?1:1-ease((u-.45)/.55);
    const shift=clamp((vh-gh)*.5,-10,10)*grip*ent;
    a.x+=shift;vh-=shift;
    // A grounded attacker cannot float to reach a taller receiver.
    // Keep airborne or lifting grip height connected near the current hand.
    const adjust=clamp((vp-gp)*.45,-12,12)*grip*ent;
    if(airy(a.ch,A.a)||A.w){a.z=Math.max(ag,a.z+adjust);vp-=adjust;}
    else vp-=adjust*.65;
  }
  v.x=lerp(q.v0.hipX,vh,ent)-v.dir*pX(v.ch,v.fr,2);
  v.z=Math.max(vg,lerp(q.v0.hipZ,vp,ent)-pZ(v.ch,v.fr,2));
  if(!A.h&&!C.h&&!airy(v.ch,A.v)&&!airy(v.ch,C.v)&&!A.z&&!C.z)v.z=vg;
  v.front=A.f;a.front=A.f?0:1;
  if (i !== q.i) { q.i = i; if (A.ev === 'big') { hurt(a, v, 4); const hit=contactMarker(a,A.a); impact(hit.x, a.y, hit.z, true); } if (A.ev === 'thud') thud(v.x, v.y, false); if (i && airy(a.ch, A.a) && !airy(a.ch, k[i - 1].a)) sfx('whiff'); }
  // 필살기 효과
  const puff = (x, z, c, n = 1) => { for (let j = 0; j < n; j++) M.fx.push({ x: x + rnd(-18, 18), y: a.y + 1, z: z + rnd(-12, 20), vx: rnd(-.5, .5), vz: rnd(.2, 1.2), t: 0, l: 22, c: pick(c), g: 0 }); };
  if (q.id === 'seri_x' && q.t > 58 && q.t < 98) puff(a.x, a.z + 48, ['#ffffff', '#a8c8ff', '#ffe888']);
  if (q.id === 'nabi_x' && q.t > 58 && q.t < 104) puff(a.x, a.z + 48, ['#ff88bc', '#84ecd8', '#d484f4']);
  if (q.id === 'halla_x' && q.t > 26 && q.t < 90) puff(a.x, 20 + (q.t % 30) * 3, ['#ffcc40', '#74cc8c', '#ff9078']);
  if (q.id === 'magma_x' && q.t > 18) puff(a.x, a.z + 30, ['#ff9424', '#ffe884', '#e84c10'], 2);
  if (q.id === 'magma_f' && q.t > 8 && q.t < 74 && q.t % 2) puff(a.x + a.dir * 10, 50, ['#ff9424', '#ffe884']);
  if (q.t === s.hit || (s.hits && s.hits.includes(q.t))) {
    if (q.id === 'whip') { M.seq = null; v.dir = a.dir; a.y = clamp(a.y, 3, DEPTH - 3); set(v, 'run', { whip: true, bounce: 0, front: 0, z: 0 }); set(a, 'idle', {vx:0,vy:0}); a.fr = 'wh1'; sfx('whiff'); return; }
    hurt(a, v, s.dmg); if (s.big) { const h=contactMarker(a,a.fr,q.id==='knee'?1:0); impact(h.x,a.y+1,h.z,q.id==='knee'); } else thud(v.x+v.dir*pX(v.ch,v.fr,2),v.y,s.fin);
  }
  if (q.t >= s.end) {
    M.seq = null; a.z = v.z = 0; for (const f of [a, v]) f.x=boundX(f,f.x);
    if (s.lift) return holdLock(a, v);
    if (s.stun) set(v,'stun',{len:70,gut:true,fr:'hb1',vx:0,vy:0}); else {set(v,'down',{downT:downTime(v)+(s.fin?80:0),fr:'bump',vx:0,vy:0});}
    // Keep the last drawn attacker pose through the transition; the next
    // get-up/idle tick picks its recovery pose. No zero-frame standing flash.
    const last=a.fr;set(a,s.get?'getup':'idle',{fr:last,vx:0,vy:0}); if (s.fin) v.finT = 200;
  }
}

// ───────── 핀폴 ─────────
function startPin(a, v) {
  if (v.t < 6||zoneOf(a)||zoneOf(v)) return;
  if(a.weapon)dropProp(a);if(v.weapon)dropProp(v);
  const a0=snapPose(a),side=sign(a.x-v.x);
  set(a,'pin',{vx:0,vy:0,z:0,front:1,dir:-side,fr:'cover0'});
  set(v,'pinned',{vx:0,vy:0,fr:'pinned'});
  const tx=v.x+v.dir*pX(v.ch,v.fr,4)-a.dir*pX(a.ch,a.fr,4);
  a.x=a0.x;a.y=a0.y;
  const lv = level(), h = v.hp / 100; let out = null, need = 0;
  if (v.cpu) { // 상대는 체력과 난이도로 탈출 시점을 정한다
    const p = h > .35 ? 1 : clamp((.20 + h * 2.3) * lv.kick * (v.finT ? .35 : 1) * Math.pow(.72, v.pins), 0, .96);
    if (Math.random() < p) out = h > .6 ? rnd(18, 50) : h > .35 ? rnd(55, 105) : rnd(100, 142);
  } else need = Math.max(3,Math.round((4 + (1 - h) * 9 + (v.finT ? 5 : 0) + Math.min(4, v.pins))*lv.escape));
  v.pins++; M.pin = { a, v, t: -14, n: 0, out, need, got: 0, a0, tx }; say('폴!', '#ffe888');
}
function updatePin(ci) {
  const p = M.pin; p.t++; const u=ease((p.t+14)/12);p.a.x=lerp(p.a0.x,p.tx,u);p.a.y=lerp(p.a0.y,p.v.y+1,u); if (!p.v.cpu && ci) p.got += ci.taps; p.v.fr = p.v.cpu || !ci || !ci.taps ? (p.t % 20 < 10 ? 'pinned' : 'pinned') : 'kout';
  p.wig = (!p.v.cpu && ci && ci.taps) || (p.out !== null && p.t > p.out - 14) ? 1 - (M.t % 3) : 0;
  const n = p.t < 0 ? 0 : Math.floor(p.t / 48) + 1; if (n > p.n && n <= 3) { p.n = n; sfx('count'); M.shake = 3; M.count = { n, t: 0 }; M.ref.slap = 12; crowd(.12 + n * .1); }
  const free = p.v.cpu ? p.out !== null && p.t >= p.out : p.got >= p.need && p.t > 6;
  if (free && p.t < 144) {
    M.pin = null; const { a, v } = p; set(v, 'down', { downT: 26 }); v.t = 8; v.fr = 'kout'; a.dir = sign(v.x - a.x) || 1; set(a, 'hit', { len: 26, vx: -a.dir * 3.2, gut: true }); a.y = clamp(a.y, 3, DEPTH - 3);
    say(p.n >= 2 ? '카운트 ' + p.n + '에 탈출!' : '탈출!', '#fff'); sfx('cheer'); M.cheer = 70; return;
  }
  if (p.t >= 144 - 48 + 34) finish(p.a, p.v);
}
function finish(w, l) {
  M.pin = null; M.over = true; M.overT = 0; M.won = !w.cpu; const y = w.y; set(w, 'win', { z: 0, front: 0 }); w.x = clamp(w.x + (w.x > 0 ? -40 : 40), -150, 150); w.y = y; set(l, 'lose', { z: 0 });
  sfx('bell'); sfx('cheer'); M.cheer = 999; crowd(.3); releaseAll(); M.stop = 12;
}

// ───────── 상대 판단 ─────────
function ai(f) {
  const c = { x: 0, y: 0, a: false, b: false, c: false, taps: 0 }, o = other(f), lv = level(), dx = o.x - f.x, dy = o.y - f.y, ad = Math.abs(dx);
  if (f.st === 'run' && !f.whip) { if (ad < 74 && Math.abs(dy) < 16 && sign(dx) === f.dir && upright(o)) c.a = true; c.y = clamp(dy / 10, -1, 1); return c; }
  if (f.st === 'run' && f.whip) { if (f.bounce && ad < 60 && Math.random() < .03 * (M.round + 1)) c.a = true; return c; }
  if (f.st === 'top') { c.a = f.t > 16; return c; }
  if (f.st === 'stun') { c.taps = Math.random() < .02 + .02 * M.round ? 1 : 0; return c; }
  if (f.st !== 'idle') return c;
  if(!sameZone(f,o)){
    const side=zoneOf(f)||zoneOf(o),tx=side*(halfW(f.y)+(zoneOf(f)?44:-14));
    c.x=clamp((tx-f.x)/12,-1,1);c.y=clamp((o.y-f.y)/18,-1,1);
    if(gateSide(f)===side&&Math.abs(f.x-tx)<24){c.c=true;c.x=c.y=0;}
    return c;
  }
  if(zoneOf(f)&&!f.weapon&&nearbyProp(f)&&Math.random()<.05*lv.aggr){c.d=true;return c;}
  if(f.weapon&&ad<63&&Math.abs(dy)<10){if(f.think<=0){c.a=true;f.think=lv.think;}else f.think--;return c;}
  f.think--;
  const go = (x, y) => { const ex = x - f.x, ey = y - f.y, m = Math.hypot(ex, ey); if (m > 3) { c.x = ex / m; c.y = ey / m; } return m; };
  if (floored(o) || o.st === 'fall') {
    if(zoneOf(f)&&(f.plan==='pin'||f.plan==='top'))f.plan='lift';
    if (!f.plan) { const left = o.downT - o.t; const r = Math.random(); f.plan = zoneOf(f)?(r<.6?'lift':'elbow'):groggy(o) ? (r < .72 ? 'pin' : 'lift') : left > 100 && r < .24 ? 'top' : r < .52 ? 'elbow' : r < .86 ? 'lift' : 'wait'; }
    if (f.plan === 'top') { const p = POSTS.slice().sort((a, b) => Math.hypot(a[0] - f.x, a[1] - f.y) - Math.hypot(b[0] - f.x, b[1] - f.y))[0]; go(p[0] * .92, clamp(p[1], 6, DEPTH - 6)); if (corner(f) && floored(o)) c.c = true; if (o.downT - o.t < 30) f.plan = 'wait'; }
    else if (f.plan === 'wait') { if (ad < 70) c.x = -sign(dx) * .8; }
    else if (go(o.x, o.y) < 24 && floored(o) && o.t > 10) { if (f.plan === 'pin') { if (groggy(o)) c.d = true; else f.plan = 'lift'; } else if (f.plan === 'lift') c.b = true; else { c.a = true; f.plan = Math.random() < .5 ? 'wait' : ''; } }
    return c;
  }
  f.plan = '';
  if (o.st === 'getup' || o.safe) { if (ad < 60) c.x = -sign(dx) * .6; return c; }
  if (o.st === 'run' && sign(-dx) === o.dir && ad < 64 && Math.abs(dy) < 20) { if (f.think <= 0) { c[Math.random() < .5 ? 'a' : 'b'] = Math.random() < lv.aggr; f.think = 12; } return c; }
  if (o.st === 'stun') { if (go(o.x - sign(dx) * 28, o.y) < 12 && f.think <= 0) { c.b = true; f.think = lv.think * .5; } return c; }
  const reach = Math.max(25,tipX(f,'jl2')-5); const m = go(o.x - sign(dx) * reach, o.y);
  if (ad > 120 && Math.abs(dy) < 24 && Math.random() < .012 * (1 + M.round)) { c.c = true; c.x = sign(dx); return c; }
  if (m < 9 && Math.abs(dy) < 8) {
    c.x = c.y = 0;
    if (f.comboT > 0 && f.combo > 0 && Math.random() < lv.aggr * .3) c.a = true;
    else if (f.think <= 0) { f.think = lv.think * rnd(.7, 1.5); const r = Math.random(); if (r < lv.aggr) c[Math.random() < .5 ? 'a' : 'b'] = true; else if (r > .9) f.think = 6; else f.retreat = 22; }
  }
  if (f.retreat > 0) { f.retreat--; c.x = -sign(dx); c.y = f.y < DEPTH / 2 ? .6 : -.6; }
  return c;
}

// ───────── 경기 ─────────
let M = null;
function newMatch() {
  M = { round, difficulty, props:newProps(), p: mk(sel, -70, 1, false), e: mk(foes[round], 70, -1, true), lock: null, seq: null, pin: null, over: false, t: 0, stop: 0, shake: 0, cam: 0, cheer: 0, fx: [], rope: [0, 0], msg: null, count: null, banner: null, beam: null, ref: { x: 0, y: 10, fr: 'idle0', slap: 0, dir: 1, w: 0 }, intro: 84, demo: false };
  M.p.st = M.e.st = 'taunt'; M.p.t = M.e.t = 0; paused = false; releaseAll(); crowd(.1);
}
function tick() {
  M.t++;
  if (M.shake > 0) M.shake -= .7; if (M.msg && ++M.msg.t > 62) M.msg = null; if (M.count && ++M.count.t > 40) M.count = null; if (M.cheer) M.cheer--; for (let i = 0; i < 2; i++) if (M.rope[i]) M.rope[i]--;
  if (M.banner && ++M.banner.t > 84) M.banner = null;
  if (M.stop > 0) { M.stop--; return; }
  M.beam = null;
  if (M.intro > 0) { M.intro--; if (M.intro === 40) { sfx('bell'); sfx('cheer'); } for (const f of [M.p, M.e]) { f.t++; f.fr = M.intro > 45 ? (f.t % 60 < 36 ? 'tn0' : 'win0') : 'idle' + ((f.t / 8 | 0) % 6); } if (!M.intro) { set(M.p, 'idle'); set(M.e, 'idle'); clearPress(); } moveRef(); camera(); return; }
  const c = M.over ? { x: 0, y: 0, taps: 0 } : readInput(), { p, e } = M;
  if (M.over) M.overT++;
  if (M.seq) { updateSeq(); for (const f of [p, e]) { f.shown += clamp(f.hp - f.shown, -.8, .8); if (f.flash) f.flash--; } }
  else if (M.lock) updateLock(c);
  else if (M.pin) { updatePin(c); }
  else {
    const ce=M.over?{x:0,y:0,taps:0}:ai(e);
    const before=e.hp,st=e.st;
    update(p,c);
    if(!M.seq&&!M.lock&&!M.pin&&!M.stop&&e.hp===before&&e.st===st)update(e,ce);
    if (!M.stop && !M.seq && !M.lock && !M.pin && sameZone(p,e) && upright(p) && upright(e) && Math.abs(p.x - e.x) < 25 && Math.abs(p.y - e.y) < 11) { const s = p.x < e.x ? -1 : 1, k = (25 - Math.abs(p.x - e.x)) / 2; if (p.st !== 'run' || !p.whip) if (e.st !== 'run' || !e.whip) { p.x=boundX(p,p.x+s*k);e.x=boundX(e,e.x-s*k); } }
  }
  for(const f of [p,e])if(!M.over&&f.hp<=78&&M.t%(f.hp<=25?34:48)===0&&f.st!=='cross'){
    const h=contactMarker(f,f.fr,5);M.fx.push({x:h.x-3*f.dir,y:f.y,z:h.z,vx:-.45*f.dir,vz:1.1,g:.15,t:0,l:18,c:f.hp<=25&&M.t%68===0?'#b83e4c':'#b5ecf9',zone:zoneOf(f)});
  }
  for (const q of M.fx) { q.t++; if (!q.star) { q.x += q.vx; q.z += q.vz; q.vz -= q.g; if (q.z < 0) { q.z = 0; q.vz = 0; } } } M.fx = M.fx.filter(q => q.t < q.l);
  moveRef(); camera();
}
function moveRef() {
  const r = M.ref, { p, e } = M, mid = (p.x + e.x) / 2; let tx, ty;
  if (M.pin) { const v = M.pin.v; tx = v.x + (v.x > 0 ? -84 : 84); ty = clamp(v.y + 2, 6, DEPTH - 4); } else if (M.over) { const w = p.st === 'win' ? p : e; tx = w.x + 26; ty = w.y - 2; } else { tx = clamp(mid + (mid > 0 ? -84 : 84), -180, 180); ty = (p.y + e.y) / 2 > DEPTH * .45 ? 8 : DEPTH - 14; }
  const dx = tx - r.x, dy = ty - r.y, d = Math.hypot(dx, dy), v = M.pin ? 3.4 : 1.3; if (r.slap) r.slap--;
  if (d > (M.pin || M.over ? 4 : 22)) { r.x += dx / d * Math.min(v, d); r.y += dy / d * Math.min(v, d) * .8; r.w += .24; r.fr = 'walk' + ((r.w | 0) % 8); r.dir = sign(M.pin ? M.pin.v.x - r.x : dx); }
  else if (M.pin) { r.fr = r.slap ? 'ct1' : 'ct0'; r.dir = sign(M.pin.v.x - r.x); } else if (M.over) { r.fr = 'point'; r.dir = -1; } else { r.fr = M.intro > 0 && M.intro < 45 ? 'go' : M.t % 60 < 30 ? 'idle0' : 'idle3'; r.dir = sign(mid - r.x); }
}
function camera() { const lim=Math.max(0,(800-L.W)/2-8),off=zoneOf(M.p)||zoneOf(M.e)||M.p.st==='cross'||M.e.st==='cross',target=off?(sameZone(M.p,M.e)?(M.p.x+M.e.x)/2:M.p.x):(M.p.x+M.e.x)/2*(L.split?.92:.6),outsideLimit=lim+(L.split?32:110),want=clamp(target,-(off?outsideLimit:Math.min(lim,L.split?150:90)),off?outsideLimit:Math.min(lim,L.split?150:90)); M.cam += (want - M.cam) * .08; }

// ───────── 그리기 ─────────
const IMG = {};
const hp = v => Math.round(v * 2) / 2; // 화면 픽셀(반 칸)에 맞춤
const FONT = { 10: '10px Galmuri9, "Apple SD Gothic Neo", sans-serif', 12: 'bold 12px Galmuri11, "Apple SD Gothic Neo", sans-serif', 24: 'bold 24px Galmuri11, "Apple SD Gothic Neo", sans-serif' };
const tcache = new Map();
function text(s, x, y, { c = '#fff', o = '#14081c', size = 12, al = 'l' } = {}) { // 외곽선 글자를 한 번 그려 재사용
  const key = s + c + o + size; let t = tcache.get(key);
  if (!t) {
    if (tcache.size > 300) tcache.clear(); t = document.createElement('canvas'); const g = t.getContext('2d'); g.font = FONT[size]; const w = Math.ceil(g.measureText(s).width), k = size === 24 ? 2 : 1; t.width = w + k * 2 + 2; t.height = size + k * 2 + 6;
    g.font = FONT[size]; g.textBaseline = 'alphabetic'; const by = size + k; if (o) { g.fillStyle = o; for (const [i, j] of [[-k, 0], [k, 0], [0, -k], [0, k], [k, k], [-k, k], [k, -k], [-k, -k]]) g.fillText(s, k + i, by + j); } g.fillStyle = c; g.fillText(s, k, by); tcache.set(key, t);
  }
  x = al === 'c' ? x - t.width / 2 : al === 'r' ? x - t.width : x; cx.drawImage(t, hp(x), hp(y)); return t.width;
}
const rect = (x, y, w, h, c) => { cx.fillStyle = c; cx.fillRect(hp(x), hp(y), hp(w), hp(h)); };
function sprite(ch, fr, x, y, dir) { // 발 기준점에 그리기
  const a = at(ch, fr), w = a[2] / 2, h = a[3] / 2; x = hp(x); y = hp(y);
  const sx=cv.width/L.W, sy=cv.height/L.H;
  const left=x+(dir<0?-(a[4]+a[2])/2:a[4]/2), top=y+a[5]/2;
  const dx=Math.round(left*sx)/sx, dy=Math.round(top*sy)/sy;
  const dw=Math.round((left+w)*sx)/sx-dx, dh=Math.round((top+h)*sy)/sy-dy;
  if (dir < 0) { cx.save(); cx.translate(dx+dw,dy); cx.scale(-1,1); cx.drawImage(IMG[ch], a[0],a[1],a[2],a[3], 0,0,dw,dh); cx.restore(); }
  else cx.drawImage(IMG[ch], a[0],a[1],a[2],a[3],dx,dy,dw,dh);
}
function panel(x, y, w, h, bg = '#1c1640', bd = '#6c60a8') { rect(x, y, w, h, '#0a0818'); rect(x + 1, y + 1, w - 2, h - 2, bd); rect(x + 2, y + 2, w - 4, h - 4, bg); }
function button(id, label, x, y, w, h, fn, main) {
  const down = [...ptr.values()].some(p => p.u === id); x = Math.round(x); y = Math.round(y); const o = down ? 1 : 0;
  rect(x, y + 2, w, h - 2, '#0a0818'); rect(x + 1, y + o, w - 2, h - 3, main ? '#fff4c0' : '#9c90d8'); rect(x + 1, y + 1 + o, w - 2, h - 4, main ? '#f8a020' : '#443878'); rect(x + 1, y + h - 6 + o, w - 2, 3, main ? '#a84810' : '#241c50');
  text(label, x + w / 2, y + (h - 18) / 2 - 1 + o, { al: 'c', c: '#fff', o: main ? '#5c2408' : '#14081c' }); ui.push({ id, x: x - 3, y: y - 3, w: w + 6, h: h + 6, fn, main });
}
function drawArena(sx, sy) {
  const alt=M&&(M.cheer?M.t%16<8:M.t%64<32),im=alt?IMG.arena1:IMG.arena0;
  const x0=Math.round((400-L.W/2+sx)*2),y0=Math.round((L.bgY+sy)*2);
  // Camera may pan past the original painted audience at the side apron.
  // Clear and clip the source rather than leaving stale pixels in that area.
  rect(0,0,L.W,L.VH,'#18192e');
  const left=Math.max(0,x0),right=Math.min(im.width,x0+L.W*2),top=Math.max(0,y0),bottom=Math.min(im.height,y0+L.VH*2);
  if(right>left&&bottom>top)cx.drawImage(im,left,top,right-left,bottom-top,(left-x0)/2,(top-y0)/2,(right-left)/2,(bottom-top)/2);
  if(x0<0||x0+L.W*2>im.width){
    const d=x0<0?0:(right-x0)/2,w=x0<0?-x0/2:L.W-d;
    if(w>0){rect(d,0,w,L.VH,'#20283b');for(let j=0;j<L.VH/20;j++)rect(d,j*20,w,1,'#283348');}
  }
}
function drawRopes(front) {
  const X = x => hp(x - M.cam + L.W / 2 + M.sx), Y = (y, z) => hp(BACK + y - z - L.bgY + M.sy), col = [['#8c1828', '#d8384c', '#ff9c88'], ['#8890a8', '#dce4f0', '#ffffff'], ['#1c2c6c', '#3c60b8', '#90b4f4']], zs = [20, 34, 48];
  const bar = (x, y, w, c) => { rect(x, y, w, .5, c[2]); rect(x, y + .5, w, 1, c[1]); rect(x, y + 1.5, w, .5, c[0]); };
  const side = (s, c, z, bend) => { const x0 = X(s * 204), x1 = X(s * 236), y0 = Y(0, z), y1 = Y(DEPTH, z), n = Math.abs(y1 - y0) * 2; let px = null, py = 0; for (let i = 0; i <= n + 1; i++) { const k = i / n, x = i > n ? NaN : hp(x0 + (x1 - x0) * k + Math.sin(k * Math.PI) * bend), y = y0 + (y1 - y0) * k; if (x !== px) { if (px !== null) { rect(px - .5, py, 1.5, y - py, c[1]); rect(px + (s > 0 ? 1 : -1), py, .5, y - py, s > 0 ? c[0] : c[2]); } px = x; py = y; } } };
  if (!front) for (let i = 0; i < 3; i++) bar(X(-204), Y(0, zs[i]), 408, col[i]);
  if (!front) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) side(s, col[i], zs[i], M.rope[s > 0 ? 1 : 0] * s * .9);
  if (front) for (let i = 0; i < 3; i++) bar(X(-236), Y(DEPTH, zs[i]), 472, col[i]);
  for (const [px, py] of POSTS) if ((py > 0) === front) {
    const x = X(px), y = Y(py, 0); rect(x - 4, y - 57, 8, 61, '#0c0818'); ['#4c5468', '#98a4b8', '#e8f0f8', '#b4bed0', '#80889c', '#586074', '#3c4254'].forEach((c, i) => rect(x - 3.5 + i, y - 56, 1, 59, c));
    for (let i = 0; i < 3; i++) { const c = col[i], q = y - zs[i] - 4; rect(x - 5, q, 10, 9, '#0c0818'); rect(x - 4.5, q + .5, 9, 8, c[0]); rect(x - 4.5, q + .5, 8, 6.5, c[1]); rect(x - 4, q + 1, 3, 4, c[2]); }
    rect(x - 5.5, y - 60, 11, 4.5, '#0c0818'); rect(x - 5, y - 59.5, 10, 3.5, '#c88c1c'); rect(x - 5, y - 59.5, 10, 1.5, '#ffe070');
  }
}
function propArt(id,x,y,angle,scale=1,spent=false){
 const d=propDef(id);cx.save();cx.translate(hp(x),hp(y));cx.rotate(angle);cx.scale(scale,scale);
 const line=(a,b,c,e,w,col)=>{cx.strokeStyle=col;cx.lineWidth=w;cx.beginPath();cx.moveTo(a,b);cx.lineTo(c,e);cx.stroke();};
 const box=(x,y,w,h,col)=>{cx.fillStyle=col;cx.fillRect(x,y,w,h);};
 if(id==='chair'){box(1,-8,22,16,'#222b3b');box(3,-6,18,12,'#adbaca');box(5,-4,14,8,'#567086');line(4,-8,23,-12,2,'#c7d5df');line(4,8,23,12,2,'#c7d5df');line(1,0,-5,0,3,'#d8e1e8');}
 else if(id==='bat'){line(-3,0,15,0,4,'#785338');line(11,0,38,0,7,d.col);line(14,-2,37,-2,1,'#ffe0a0');line(-4,-2,-4,2,3,'#302a24');}
 else if(id==='stick'){line(-2,0,45,0,4,'#b18b4b');line(7,-1,44,-1,1,'#fff0b0');for(let i=10;i<45;i+=9)line(i,-2,i,2,1,'#7d5836');line(5,-5,5,5,2,'#433c32');}
 else if(id==='bin'){box(0,-12,25,24,'#394a60');box(2,-10,21,20,d.col);for(let i=6;i<24;i+=5)box(i,-9,1,18,'#c7d7e0');box(23,-13,4,26,'#c3cfd8');}
 else if(id==='table'){box(0,-11,34,22,'#4a3025');box(2,-9,30,18,d.col);box(2,-8,30,2,'#d7ab75');line(5,-9,28,9,2,'#55566a');line(5,9,28,-9,2,'#55566a');}
 cx.restore();
}
function drawFloor(X,Y0){
 const Y=(y,z)=>Y0(y,z)+FLOOR_DROP;
 // Paint the padded apron/floor beyond the ropes, leaving the original ring.
 for(const side of [-1,1]){
  cx.save();cx.beginPath();cx.moveTo(X(side*204),Y(0,0));cx.lineTo(X(side*390),Y(0,0));cx.lineTo(X(side*390),Y(DEPTH,0));cx.lineTo(X(side*236),Y(DEPTH,0));cx.closePath();cx.clip();
  rect(X(-390),Y(0,0),780,DEPTH,'#414856');
  for(let y=0;y<DEPTH;y+=20)rect(X(-390),Y(y,0),780,1,'#303744');
  for(let x=-390;x<390;x+=24)rect(X(x),Y(0,0),1,DEPTH,'#303744');
  rect(X(side>0?362:-390),Y(0,0),28,DEPTH,'#344354');cx.restore();
 }
 for(const p of M.props||[]) if(!p.owner&&p.uses>0){
  const x=X(p.x),y=Y(p.y,1+(p.zone?0:FLOOR_DROP));cx.globalAlpha=.45;disc(x,y,9,'#1e2532');cx.globalAlpha=1;
  propArt(p.id,x-9,y-5,-.10,.66);if(nearbyProp(M.p)===p)text(propDef(p.id).name,clamp(x,45,L.W-45),y+8,{size:10,al:'c',c:'#ffe888'});
 }
}
function damageMarks(f,x,y){
 const stage=f.hp<=25?3:f.hp<=50?2:f.hp<=78?1:0;if(!stage)return;
 const fr=f.fr,ch=f.ch,dir=f.dir;
 const dot=(lx,lz,w,h,col)=>{for(let i=0;i<w;i++)for(let j=0;j<h;j++)if(solidLocal(ch,fr,lx+i,lz-j)){rect(x+dir*(lx+i),y-lz+j,1,1,col);}};
 const head=[pX(ch,fr,5),pZ(ch,fr,5)],neck=[pX(ch,fr,3),pZ(ch,fr,3)],body=[pX(ch,fr,4),pZ(ch,fr,4)],hip=[pX(ch,fr,2),pZ(ch,fr,2)];
 // Pixel sweat and small non-graphic facial cuts. Use the same alpha
 // mask as collision, so marks cannot float outside the moving sprite.
 for(const [dx,dz] of [[-3,1],[4,-2],[0,-6]]){dot(head[0]+dx,head[1]+dz,2,3,'#a1e9f8');dot(head[0]+dx,head[1]+dz,1,1,'#ffffff');}
 if(stage>=2)for(const [lx,lz,light] of GEAR[ch]?.[fr]||[])dot(lx,lz,1,1,light?'#fff2cc':'#1e2434');
 if(stage===3){const [fx,fz]=FACE[ch]?.[fr]||head;dot(fx-1,fz+1,3,2,'#b52e3e');dot(fx,fz-1,1,4,'#8d2437');dot(fx+1,fz-2,1,2,'#cc4053');}
}
function heldProp(f,X,Y){if(!f.weapon)return;const l=weaponLine(f);propArt(l.def.id,X(l.x),Y(l.y,l.z)+floorDrop(f),Math.atan2(-l.dz,l.dx),.95);}
function drawFight() {
  const k = Math.max(0, M.shake); M.sx = k ? Math.round(rnd(-k, k) * .25) : 0; M.sy = k ? Math.round(rnd(-k, k) * .35) : 0;
  cx.save(); cx.beginPath(); cx.rect(0, 0, L.W, L.VH); cx.clip();
  drawArena(M.cam - M.sx, -M.sy);
  const X = x => x - M.cam + L.W / 2 + M.sx, Y = (y, z) => BACK + y - z - L.bgY + M.sy, { p, e, ref: r } = M;
  drawFloor(X,Y);drawRopes(false);
  const shadow = (ch, fr, x, y, dir) => { const a = at(ch, fr), w = clamp(a[2] * .2, 14, 46), m = hp(X(x) + dir * (a[4] + a[2] / 2) / 2), y0 = hp(Y(y, 0)); cx.fillStyle = 'rgba(20,16,60,.36)'; for (let i = -7; i <= 7; i++) { const q = hp(w * Math.sqrt(1 - i * i / 57)); cx.fillRect(m - q, y0 + i / 2, q * 2, .5); } };
  for (const f of [p,e])shadow(f.ch,f.fr,f.x,f.y+floorDrop(f),f.dir); shadow('ref', r.fr, r.x, r.y, r.dir);
  const lk = M.lock ? M.lock.jx || 0 : 0, wg = M.pin ? M.pin.wig || 0 : 0;
  const L3 = [{ y: r.y, d: () => sprite('ref', r.fr, X(r.x), Y(r.y, 0), r.dir) }];
  for (const f of [p, e]) L3.push({ y: f.y + (f.front ? .5 : 0), d: () => {
    if (f.safe && f.st === 'idle' && M.t % 4 < 2) cx.globalAlpha = .6; const x = X(f.x + lk + (f.st === 'pinned' || f.st === 'pin' ? wg : 0)), y = Y(f.y, f.z + zoff(f, f.fr))+floorDrop(f); sprite(f.ch, f.fr, x, y, f.dir);
    if (f.flash > 2) { cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = .55; sprite(f.ch, f.fr, x, y, f.dir); cx.globalCompositeOperation = 'source-over'; } cx.globalAlpha = 1;damageMarks(f,x,y);heldProp(f,X,Y);
    if (f.st === 'down' && groggy(f) && f.t > 7) for (let i = 0; i < 3; i++) { const a = M.t * .1 + i * 2.1; twinkle(x + f.dir * pX(f.ch, f.fr, 5) + Math.cos(a) * 12, y - pZ(f.ch, f.fr, 5) - 14 + Math.sin(a) * 3, 3, '#ff9ccc'); }
    if (f.st === 'stun') for (let i = 0; i < 3; i++) { const a = M.t * .12 + i * 2.1; twinkle(x + f.dir * pX(f.ch, f.fr, 5) + Math.cos(a) * 15, y - pZ(f.ch, f.fr, 5) - 13 + Math.sin(a) * 4, 3, '#ffe888'); }
  } });
  L3.sort((a, b) => a.y - b.y).forEach(s => s.d());
  for (const q of M.fx) {
    const x=X(q.x),y=Y(q.y,q.z)+(q.zone!==undefined?(q.zone?FLOOR_DROP:0):(Math.abs(q.x)>halfW(q.y)+27?FLOOR_DROP:0));
    if (q.sw) { // 주먹이나 발이 지나간 궤적
      const x0 = X(q.sx), y0 = Y(q.y,q.sz)+(Math.abs(q.x)>halfW(q.y)+27?FLOOR_DROP:0), k = q.t / q.l; for (let i = 0; i <= 26; i++) { const u = i / 26; if (u < k * .9) continue; const w = 7 * u * (1 - k), px = x0 + (x - x0) * u, py = y0 + (y - y0) * u - Math.sin(u * Math.PI) * 7; cx.globalAlpha = .75 * u; rect(px - 3, py - w / 2, 5, w, u > .7 ? '#ffffff' : '#bcd8ff'); } cx.globalAlpha = 1;
    } else if (q.star) { const s = q.star * (1 - q.t / q.l * .5); cx.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4, c = Math.cos(a), n = Math.sin(a), l = i % 2 ? s * .6 : s; for (let d = -l; d <= l; d += .75) { const w = Math.max(.5, hp((1 - Math.abs(d) / l) * 4)); cx.fillStyle = Math.abs(d) > l * .55 ? '#ffd040' : '#fff'; cx.fillRect(hp(x + c * d - w / 2), hp(y + n * d - w / 2), w, w); } } }
    else if (q.puff) { cx.globalAlpha = .5 * (1 - q.t / q.l); const s = q.puff + q.t * .2; rect(x - s, y - s / 2, s * 2, s, q.c); rect(x - s / 2, y - s, s, s * 2, q.c); cx.globalAlpha = 1; }
    else { const s = q.t < q.l * .6 ? 1.5 : 1; rect(x, y, s, s, q.c); }
  }
  drawRopes(true);
  if (M.lock || M.pin) gauges(X, Y); moveGuide();
  if (M.count) { const s = M.count.t < 5 ? 2 : 1; const t = '' + M.count.n; text(t, L.W / 2, L.VH * .30 - (s - 1) * 6, { size: 24, al: 'c', c: ['#fff', '#ffe888', '#ff8870'][M.count.n - 1] }); }
  if (M.msg && !M.banner) { const m = M.msg, r2 = Math.min(1, m.t / 5); text(m.text, L.W / 2, L.VH * .23 + (1 - r2) * 8, { c: m.col, al: 'c', size: m.size }); }
  if (M.banner) finBanner(); if (M.intro > 0) introText(); cx.restore();
  hud(); if (!M.over) pad(); if (M.over && M.overT > 70) result(); if (paused) pauseMenu();
}
const twinkle = (x, y, s, c) => { rect(x - s, y - .5, s * 2, 1, c); rect(x - .5, y - s, 1, s * 2, c); rect(x - 1, y - 1, 2, 2, '#fff'); };
function gauges(X, Y) {
  const mashing = (t, y) => { if (M.t % 16 < 11) text(t, L.W / 2, y, { al: 'c', c: '#ffe888' }); };
  if (M.lock) { const k = M.lock, me = k.a === M.p ? k.g : -k.g, x = clamp(X((k.a.x + k.b.x) / 2), 54, L.W - 54), y = Y(k.a.y, 112); panel(x - 46, y, 92, 11, '#c42c3c', '#fff'); rect(x - 44, y + 2, clamp((me + 1) / 2, 0, 1) * 88, 7, '#40d4e8'); rect(x - 1, y + 2, 2, 7, '#fff'); mashing('버튼 연타!', y - 17); }
  if (M.pin && !M.pin.v.cpu) { const p = M.pin, x = L.W / 2, y = L.VH - 26; panel(x - 46, y, 92, 11, '#241c50', '#fff'); rect(x - 44, y + 2, clamp(p.got / p.need, 0, 1) * 88, 7, '#ffcc40'); mashing('연타해서 탈출!', L.VH - 45); }
}
// New high-detail roster illustrations; source cells are four equal columns.
// Keep the original packed animation sheets and their atlas coordinates unchanged.
function rosterPortrait(i, x, y, w, h, mode = 'square') {
  const im = IMG.rosterV2;
  const cell = im.width / 4;
  let sw = cell, sh = Math.min(im.height, cell * h / w), sx = i * cell, sy = 0;
  if (mode === 'face') {
    sw = cell * .43; sh = sw;
    sx += cell * .35; sy = im.height * .11;
  } else if (mode === 'banner') {
    sh = cell * h / w; sy = im.height * .08;
  }
  cx.drawImage(im, sx, sy, sw, sh, x, y, w, h);
}
function finBanner() { const b = M.banner, w = b.who, k = clamp(b.t / 7, 0, 1), out = clamp((b.t - 70) / 12, 0, 1), y = L.VH * .26, x = -L.W * (1 - k) + L.W * out; rect(0, y, L.W, 52 * (1 - out), 'rgba(10,8,24,.86)'); rect(0, y, L.W, 2, w.S.col); rect(0, y + 50 * (1 - out), L.W, 2, w.S.col); if (out < 1) { const i = KEYS.indexOf(w.ch); rosterPortrait(i, hp(L.W / 2 - 124 + x), hp(y + 3), 96, 46, 'banner'); text('필살기!', L.W / 2 - 18 + x, y + 5, { c: w.S.col }); text(w.S.fin, L.W / 2 - 18 + x, y + 19, { size: 24 }); } }
function introText() { if (M.intro > 45) { text(round + 1 + '차전', L.W / 2, L.VH * .24, { size: 24, al: 'c', c: '#ffe888' }); text(M.p.S.name + '  대  ' + M.e.S.name, L.W / 2, L.VH * .24 + 32, { al: 'c' }); } else text('파이트!', L.W / 2, L.VH * .27, { size: 24, al: 'c', c: '#fff' }); }
function hud() {
  const W = L.W, bw = Math.min(150, W / 2 - 48);
  for (const [f, s] of [[M.p, 1], [M.e, -1]]) {
    const x = s > 0 ? 4 : W - 32, i = KEYS.indexOf(f.ch); panel(x, 4, 28, 28, '#1c1640', f.S.col); rosterPortrait(i, x + 2, 6, 24, 24, 'face');
    const bx = s > 0 ? 34 : W - 34 - bw, low = isLow(f), c = f.hp > 60 ? ['#48d060', '#a8f088'] : low ? ['#e03038', '#ff9080'] : ['#f0b020', '#ffe888'];
    rect(bx, 18, bw, 11, '#0a0818'); rect(bx + 1, 19, bw - 2, 9, '#3a3068'); const a = (bw - 2) * f.shown / 100, b = (bw - 2) * f.hp / 100, at = w => s > 0 ? bx + 1 : bx + bw - 1 - w; rect(at(a), 19, a, 9, '#fff'); rect(at(b), 19, b, 9, low && M.t % 20 < 10 ? c[1] : c[0]); rect(at(b), 20, b, 2, c[1]);
    text(f.S.name, s > 0 ? 34 : W - 33, 2, { al: s > 0 ? 'l' : 'r', c: f.S.col });
    const status=f.hp<=GROGGY||f.finT>0?'그로기':f.hp<=50?'손상':f.hp<=78?'땀':'';
    if(status&&f.hp>0)text(status,s>0?34+bw:W-34-bw,3,{size:10,al:s>0?'r':'l',c:status==='그로기'?'#ff9080':status==='손상'?'#ffcb82':'#b8eef4'});
  }
  const area=M.p.st==='cross'?'이동 중':zoneOf(M.p)?'장외':'링 안';
  text(area,W/2,35,{size:10,al:'c',c:zoneOf(M.p)?'#ffcc80':'#b9c8e2'});
  if(M.p.weapon)text(propDef(M.p.weapon.id).name+' '+M.p.weapon.uses+'/'+propDef(M.p.weapon.id).uses,4,32,{size:10,c:'#ffe888'});
  if(M.e.weapon)text(propDef(M.e.weapon.id).name+' '+M.e.weapon.uses,W-4,32,{size:10,c:'#ffbc80',al:'r'});
  if (!M.over && !paused) { const x = W / 2 - 9; panel(x, 5, 18, 18, '#241c50'); rect(x + 6, 10, 2, 8, '#fff'); rect(x + 10, 10, 2, 8, '#fff'); ui.push({ id: 'pause', x: x - 13, y: 0, w: 44, h: 36, fn: () => setPause(true) }); }
}
// 상황에 따라 바뀌는 버튼 이름
function labels() {
  const { p, e } = M, k = M.lock; if (M.seq || p.st === 'dive' || p.st === 'flat'||p.st==='cross'||p.st==='weapon') return ['', '', ''];
  if (M.pin) return M.pin.v === p ? ['탈출', '탈출', '탈출'] : ['', '', '']; if(k&&zoneOf(p))return['무릎차기','잡기','무릎차기'];if (k) return ['무릎차기', isLow(e) && p.gd === 'n' ? '필살기' : '기술', '로프'];
  if (p.st === 'down' || p.st === 'fall' || p.st === 'getup') return ['일어나', '일어나', '일어나']; if (p.st === 'top' || p.st === 'climb') return ['다이빙', '다이빙', '다이빙'];
  if(p.st==='run')return[p.weapon?'무기':p.S.run,'잡기','멈춤'];
  if(gateSide(p))return[p.weapon?'무기':'타격','잡기',zoneOf(p)?'복귀':'장외'];
  if(p.weapon)return['무기','잡기','달리기']; if (floored(e)) return [near(p, e, 46, 20) ? '엘보' : '타격', near(p, e, 46, 20) ? '일으키기' : '잡기', corner(p) ? '코너' : '달리기'];
  if(zoneOf(p)&&e.st==='stun'&&near(p,e,60,20))return['타격','잡기','달리기'];
  if (e.st === 'stun' && near(p, e, 60, 20)) return ['타격', isLow(e) && dirOf(padDir(), p) === 'n' ? '필살기' : '기술', '달리기'];
  return ['타격', '잡기', '달리기'];
}
const padDir = () => stickPos ? { x: stickPos.nx, y: stickPos.ny } : { x: (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0), y: (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0) };
function arrow(d, x, y, c) { // 방향 표시. d: l r u n
  for (let i = 0; i < 8; i++) { const w = (i + 1) * .5; if (d === 'l') rect(x + i / 2, y - w, .5, w * 2, c); if (d === 'r') rect(x + 3.5 - i / 2, y - w, .5, w * 2, c); if (d === 'u') { const v = 3.5 - Math.abs(i - 3.5) > 0 ? i : i; rect(x + 2 - w / 2 - .5, y - 5 + i / 2, w + .5, .5, c); rect(x + 2 - w / 2 - .5, y + 4.5 - i / 2, w + .5, .5, c); } }
  if (d === 'n') disc(x + 2, y, 2, c);
}
function moveGuide() { // 잡았을 때 방향별 기술 이름
  const { p, e } = M, near2 = e.st === 'stun' && near(p, e, 60, 20) && p.st === 'idle'; if (M.over || paused || M.seq || zoneOf(p) || !(M.lock || near2)) return;
  const d = M.lock ? p.gd : dirOf(padDir(), p), fw = p.dir > 0, w = Math.min(84, (L.W - (L.split ? 8 : 222)) / 3 | 0), x0 = (L.W - w * 3) / 2 - (L.split ? 0 : 14), y0 = L.VH - 42, cell = (k, a, x, y) => {
    const on = d === k, id = k === 'n' && isLow(e) ? 'x' : k, hot = id === 'x'; rect(x + 1, y, w - 2, 18, on ? (hot && M.t % 10 < 5 ? '#fff' : '#f0c048') : 'rgba(12,8,28,.82)'); if (!on) rect(x + 1, y + 17, w - 2, 1, hot ? '#ff9040' : '#6c60a8');
    arrow(a, x + 5, y + 9, on ? '#5c2408' : '#ffe888'); text(moveName(p.ch, id), x + 12, y + 1.5, { size: 10, c: on ? '#2c1008' : hot ? '#ffc890' : '#fff', o: on ? null : '#14081c' }); };
  cell('v', 'u', x0 + w, y0); cell(fw ? 'b' : 'f', 'l', x0, y0 + 20); cell('n', 'n', x0 + w, y0 + 20); cell(fw ? 'f' : 'b', 'r', x0 + w * 2, y0 + 20);
}
const dcache = new Map();
function disc(x, y, r, c) { // 원은 한 번 그려 재사용
  r = hp(r); if (r <= 0) return; const key = r + c; let d = dcache.get(key);
  if (!d) { if (dcache.size > 80) dcache.clear(); d = document.createElement('canvas'); d.width = d.height = r * 4; const g = d.getContext('2d'), R = r * 2; g.fillStyle = c; for (let i = -R; i < R; i++) { const w = Math.round(Math.sqrt(R * R - (i + .5) * (i + .5))); g.fillRect(R - w, R + i, w * 2, 1); } dcache.set(key, d); }
  cx.drawImage(d, hp(x) - r, hp(y) - r, r * 2, r * 2);
}
function hint() { // 세로 화면 맨 아래 한 줄 도움말
  const { p, e } = M; if (M.seq || M.pin || p.st === 'down') return ''; if (M.lock) return zoneOf(p)?'장외에서는 무릎차기로 제압':'스틱으로 기술을 고르고 잡기 연타';
  if(gateSide(p))return zoneOf(p)?'복귀 버튼으로 링에 들어가기':'장외 버튼으로 로프 밖으로 이동';
  if(p.weapon)return propDef(p.weapon.id).name+' · 타격으로 사용, 내려놓기로 버리기';
  if(nearbyProp(p))return '줍기 버튼으로 '+propDef(nearbyProp(p).id).name+' 획득';
  if (floored(e)) return groggy(e)&&!zoneOf(p)&&!zoneOf(e) ? '그로기! 폴 버튼으로 3카운트를 노리세요' : '잡기로 일으키거나 엘보로 공격하세요'; if (e.st === 'stun') return '방향 + 잡기로 바로 기술을 쓸 수 있어요'; return isLow(e) ? '지금 잡으면 필살기를 쓸 수 있어요' : '타격 3번이면 상대가 비틀거려요';
}
function padSpecialLabel(){const p=M.p;if(p.weapon)return '내려놓기';if(nearbyProp(p))return '줍기';return '폴';}
function pad() {
  if (L.split) { rect(0, L.VH, L.W, L.H - L.VH, '#1a1430'); if (L.H - L.VH > 200) text(hint(), L.W / 2, L.H - 30, { al: 'c', size: 10, c: '#b8b0e0' }); rect(0, L.VH, L.W, 2, '#f0c048'); rect(0, L.VH + 2, L.W, 2, '#7c1c34'); }
  const a = L.split ? 1 : .62, s = L.stick, q = stickPos || { x: s.x, y: s.y, dx: 0, dy: 0 }; cx.globalAlpha = a * .8; disc(q.x, q.y, s.r + 2, '#0a0818'); disc(q.x, q.y, s.r, '#30265e'); cx.globalAlpha = a; disc(q.x + q.dx, q.y + q.dy, s.r * .48 + 1, '#0a0818'); disc(q.x + q.dx, q.y + q.dy, s.r * .48, stickPos ? '#d0d8e8' : '#9c90d8');
  const lb = labels(), C = { a: ['#c42c3c', '#ff8870', '#5c0c18'], b: ['#e07014', '#ffcc40', '#6c300c'], c: ['#2c5cb0', '#7cb4f0', '#141c44'] }; let i = 0;
  C.d = ['#b81c6c', '#ffa4d0', '#4c0828']; const po=specialOn();if(po)lb.push(padSpecialLabel());
  for (const k of po ? ['a', 'b', 'c', 'd'] : ['a', 'b', 'c']) { const b = L.btn[k], t = lb[i++], on = inp.held[k] || keyHeld(k), dy = on ? 2 : 0, hot = (t === '필살기' || k === 'd') && M.t % 24 < 8; cx.globalAlpha = t ? a : a * .35; disc(b.x, b.y + 2, b.r + 1, '#0a0818'); disc(b.x, b.y + 3, b.r, C[k][2]); disc(b.x, b.y + dy - 1, b.r - 1, hot ? '#fff' : C[k][1]); disc(b.x, b.y + dy, b.r - 2, hot ? '#ffe888' : C[k][0]); cx.globalAlpha = 1; if (t) text(t, b.x, b.y + dy - 9, { al: 'c', size: t.length > 3 ? 10 : 12 }); }
}
const keyHeld = k => Object.keys(KEYMAP).some(c => KEYMAP[c] === k && keys.has(c));
const dim = () => rect(0, 0, L.W, L.H, 'rgba(10,8,24,.66)');
function result() {
  const W = L.W, w = 210, h = 118, x = (W - w) / 2, y = L.split ? L.VH + 6 : (L.H - h) / 2 + 12; if (L.split) rect(0, L.VH, W, L.H - L.VH, '#1a1430'); panel(x, y, w, h, '#1c1640', M.won ? '#f0c048' : '#6c60a8');
  text(M.won ? '승리!' : '패배', W / 2, y + 8, { size: 24, al: 'c', c: M.won ? '#ffe888' : '#b8cae2' });
  if (M.won) button('next', round < 2 ? '다음 경기' : '시상식', x + 45, y + 46, 120, 28, () => { if (round < 2) { round++; go('vs'); } else go('champ'); }, true); else button('retry', '다시 도전', x + 45, y + 46, 120, 28, () => go('vs'), true);
  button('quit', '선수 선택', x + 45, y + 80, 120, 30, () => go('select'));
}
function pauseMenu() {
  const W=L.W,sp=L.split,wide=sp||W>=380,below=sp&&L.H-L.VH>=280;
  rect(0,below?L.VH:0,W,below?L.H-L.VH:L.H,'rgba(10,8,24,.36)');ui=[];
  // Leave the arena visible above the filter menu on tall phones.
  const y=below?L.VH+2:L.H/2-(sp?145:100),x=sp||!wide?W/2:W/2-84;
  panel(x-82,y,164,184);text('일시정지 · '+DIFFICULTY.find(d=>d.id===M.difficulty).name,x,y+8,{al:'c',c:'#ffe888'});
  button('resume','계속하기',x-66,y+28,132,28,()=>setPause(false),true);
  button('mute',mute?'소리 켜기':'소리 끄기',x-66,y+62,132,26,()=>setMute(!mute));
  text('도트 필터',x,y+93,{size:10,al:'c',c:'#b8b0e0'});
  FILTERS.forEach((f,i)=>button('filter-'+f.id,f.label,x-78+i*39,y+106,38,31,()=>setSpriteFilter(f.id),filterId===f.id));
  button('quit','선수 선택으로',x-66,y+148,132,29,()=>go('select'));
  if(wide){const mx=sp?W/2-82:W/2+6,my=sp?y+186:y+28,ph=below?90:100;panel(mx,my,164,ph,'#241c50',M.p.S.col);text(M.p.S.name+'의 방향 + 잡기',mx+10,my+5,{size:10,c:M.p.S.col});moveList(M.p.ch,mx+12,my+21,below?13:15);}
}
function setPause(p) { paused = p; releaseAll(); if (p) crowd(.03); else { crowd(.1); audioOn(); } }

// ───────── 화면들 ─────────
let scr = 'load', scrT = 0, sel = 'seri', foes = [], round = 0, paused = false, champs = 0;
function go(s) { scr = s; scrT = 0; paused = false; ui = []; anyTap = null; releaseAll(); if (s === 'select') round = 0; if (s === 'champ') sfx('win'); if (s === 'fight') newMatch(); else crowd(.04); if (s === 'vs' && M && M.over && !M.won) sfx('whiff'); }
function titleBackdrop(){
  const w=L.W,h=L.H,im=L.split?IMG.titleDuelTall:IMG.titleDuelWide;
  const s=L.split?Math.max(w/im.width,h/im.height):(w/h<1.50?Math.min(w/im.width,h/im.height):Math.max(w/im.width,h/im.height));
  const dw=im.width*s,dh=im.height*s;
  rect(0,0,w,h,'#090b1c');
  cx.save();cx.imageSmoothingEnabled=true;cx.imageSmoothingQuality='high';
  cx.drawImage(im,(w-dw)/2,(h-dh)/2,dw,dh);
  cx.restore();
  const shade=cx.createLinearGradient(0,0,0,h);shade.addColorStop(0,'rgba(6,7,17,.32)');shade.addColorStop(.22,'rgba(6,7,17,0)');shade.addColorStop(.68,'rgba(6,7,17,0)');shade.addColorStop(1,'rgba(6,7,17,.80)');cx.fillStyle=shade;cx.fillRect(0,0,w,h);
}
function drawTitle(){
  const W=L.W,H=L.H,lg=IMG.logo;titleBackdrop();
  const lw=Math.min(L.split?W*.78:W*.29,218),lh=lg.height*lw/lg.width;
  const ly=L.split?clamp(H*.023,9,16):7;
  cx.drawImage(lg,hp((W-lw)/2),ly,lw,lh);
  text('도트 프로레슬링',W/2,ly+lh+4,{al:'c',c:'#ffe888'});
  const bw=Math.min(180,W*.68),by=H-(L.split?106:83);
  const dw=Math.min(64,(W-22)/3),dx=W/2-dw*1.5;
  text('난이도',W/2,by-43,{al:'c',size:10,c:'#fff1c6'});
  DIFFICULTY.forEach((d,i)=>{button('diff-'+d.id,d.name,dx+dw*i,by-27,dw-2,24,()=>setDifficulty(d.id),d.id===difficulty);ui[ui.length-1].main=false;});
  const selected=DIFFICULTY.findIndex(d=>d.id===difficulty);
  rect(dx+selected*dw+3,by-5,dw-8,2,'#ffe888');
  button('start','경기 시작',W/2-bw/2,by,bw,38,()=>go('select'),true);
  titleBits(W/2,H-37);
}
function titleBits(c, y) {
  const fs = document.fullscreenEnabled && matchMedia('(pointer:coarse)').matches; button('mute', mute ? '소리 켜기' : '소리 끄기', fs ? c - 72 : c - 36, y, 72, 30, () => setMute(!mute));
  if (fs) button('fs', '전체 화면', c + 4, y, 72, 30, () => { const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); if (p) p.catch(() => {}); });
}
function moveList(ch, x, y, gap = 14, w = 0) { // 방향별 기술표
  [['n', 'n'], ['r', 'f'], ['l', 'b'], ['u', 'v']].forEach(([a, d], i) => { arrow(a, x, y + i * gap + 6.5, '#ffe888'); text(moveName(ch, d), x + 9, y + i * gap, { size: 10 }); });
  text('필살기 ' + ROSTER[ch].fin, x - 1, y + 4 * gap, { size: 10, c: '#ffc060' });
}
function selectPortrait(i,x,y,w,h,full=false){
  const im=IMG.rosterSelect,cell=im.width/4;
  let sw=cell,sh=full?im.height:Math.min(im.height,cell*h/w);
  if(full){
    const scale=Math.min(w/sw,h/sh),dw=sw*scale,dh=sh*scale;
    cx.drawImage(im,i*cell,0,sw,sh,hp(x+(w-dw)/2),hp(y+(h-dh)/2),hp(dw),hp(dh));
  }else cx.drawImage(im,i*cell,0,sw,sh,x,y,w,h);
}
function previewDot(ch,fr,x,y,w,h){
  const a=at(ch,fr),s=Math.min(w/a[2],h/a[3]),dw=a[2]*s,dh=a[3]*s;
  cx.drawImage(IMG[ch],a[0],a[1],a[2],a[3],hp(x+(w-dw)/2),hp(y+(h-dh)/2),hp(dw),hp(dh));
}
function drawSelect() {
  const W = L.W, H = L.H, R = ROSTER[sel]; rect(0, 0, W, H, '#1a1430'); rect(0, 0, W, 24, '#7c1c34'); rect(0, 24, W, 2, '#f0c048'); text('선수를 고르세요', W / 2, 4, { al: 'c' });
  const sp = L.split, s = sp ? 62 : Math.min(100, (W - 14) / 4 | 0), x0 = (W - s * 4 - 9) / 2, oy = sp ? Math.max(0, (H - 470) / 2) | 0 : 0, y0 = (sp ? oy + 36 : 31), fr = scrT % 200 < 130 ? 'idle' + ((scrT / 8 | 0) % 6) : scrT % 200 < 165 ? 'tn0' : 'win0';
  KEYS.forEach((k, i) => {
    const x = x0 + i * (s + 3), y = y0, on = sel === k; rect(x, y, s, s, on ? (scrT % 24 < 14 ? '#fff' : ROSTER[k].col) : '#443878'); selectPortrait(i, x + 2, y + 2, s - 4, s - 4); if (!on) rect(x + 2, y + 2, s - 4, s - 4, 'rgba(26,20,48,.35)');
    text(ROSTER[k].name, x + 5, y + (sp ? s - 18 : 3), { c: ROSTER[k].col }); ui.push({ id: 'c' + k, x, y, w: s, h: s, fn: () => { sel = k; } });
  });
  const stats = (x, y, g) => [['힘', (R.pow - .7) / .5], ['속도', (R.spd - .6) / .65], ['맷집', (R.def - .7) / .55]].forEach(([n, v], i) => { text(n, x, y + i * g, { size: 10 }); for (let j = 0; j < 8; j++) rect(x + 26 + j * 7, y + i * g + 4, 5.5, 6, j < Math.round(clamp(v, .12, 1) * 8) ? R.col : '#3a3068'); });
  if (sp) {
    const y = y0 + s + 8, ph = clamp(H - y - 60, 150, 250); panel(8, y, W - 16, ph, '#241c50', R.col); rect(10, y + 2, W - 20, 20, 'rgba(10,8,24,.5)'); text(R.job + ' ' + R.name, 15, y + 3, { c: R.col }); text(R.age + '세 · ' + R.type, W - 15, y + 3, { al: 'r' });
    const tx=128,tall=ph>215,artH=tall?130:ph-30;
    selectPortrait(KEYS.indexOf(sel),12,y+24,112,artH,true);
    if(tall&&ph-199>30)previewDot(sel,fr,16,y+156,104,ph-199);
     stats(tx, y + 27, 14); text('방향 + 잡기', tx - 1, y + 74, { size: 10, c: '#b8b0e0' }); moveList(sel, tx, y + 90, Math.min(17, (ph - 96) / 5)); if (tall) text('타격 마무리  ' + R.heavy, 15, y + ph - 38, { size: 10 }); if (tall) text('달리기 공격  ' + R.run, 15, y + ph - 22, { size: 10 });
    button('ok', '이 선수로 시작', W / 2 - 80, Math.min(H - 46, y + ph + 9), 160, 38, start, true);
  } else {
    const y = y0 + s + 6, ph = H - y - 5, px = Math.max(4, (W - 440) / 2), pw = W - px * 2; panel(px,y,pw,ph,'#241c50',R.col);
    const portraitW=pw>=372?73:58;
    selectPortrait(KEYS.indexOf(sel),px+4,y+4,portraitW,ph-8,true);
    previewDot(sel,fr,px+portraitW+5,y+4,pw>=372?40:27,ph-8);
    const mx = px + pw - 192, sx = px + 120; if (pw >= 372) { text(R.name, sx, y + 6, { c: R.col }); text(R.age + '세, ' + R.job, sx, y + 21, { size: 10 }); stats(sx, y + 38, 14); } moveList(sel, mx, y + 7, Math.min(16, (ph - 22) / 4.4)); button('ok', '결정', px + pw - 90, y + ph / 2 - 19, 82, 38, start, true);
  }
}
function start() { foes = KEYS.filter(k => k !== sel).sort(() => Math.random() - .5); round = 0; go('vs'); }
function drawVs() {
  const W = L.W, H = L.H, a = ROSTER[sel], b = ROSTER[foes[round]], k = clamp(scrT / 12, 0, 1), off = Math.round((1 - k) * 200), fi = c => KEYS.indexOf(c); rect(0, 0, W, H, '#0a0818');
  if (L.split) { const h = H / 2 | 0; rect(0, 0, W, h, '#30265e'); rect(0, h, W, H - h, '#5c142c'); rosterPortrait(fi(sel), 6 - off, h - 160, 160, 160); cx.save(); cx.translate(W - 6 + off, H - 160); cx.scale(-1, 1); rosterPortrait(fi(foes[round]), 0, 0, 160, 160); cx.restore(); rect(0, h - 2, W, 4, '#f0c048'); text(a.name, 172 - off, h - 44, { size: 24, c: a.col }); text(a.job, 172 - off, h - 62); text(b.name, W - 172 + off, H - 44, { size: 24, c: b.col, al: 'r' }); text(b.job, W - 172 + off, H - 62, { al: 'r' }); text('대결', W / 2, h - 16, { size: 24, al: 'c', c: '#ffe888' }); text(round + 1 + '차전' + (round === 2 ? ' · 타이틀 매치' : ''), W / 2, 10, { al: 'c' }); }
  else { rect(0, 0, W / 2, H, '#30265e'); rect(W / 2, 0, W / 2, H, '#5c142c'); const y = 40; rosterPortrait(fi(sel), Math.round(W / 4 - 80 - off), y, 160, 160); cx.save(); cx.translate(Math.round(W * .75 + 80 + off), y); cx.scale(-1, 1); rosterPortrait(fi(foes[round]), 0, 0, 160, 160); cx.restore(); rect(0, 200, W, 40, '#0a0818'); rect(0, 200, W, 2, '#f0c048'); rect(W / 2 - 1, 40, 2, 160, '#f0c048'); text(a.job + ' ' + a.name, W / 4, 211, { al: 'c', c: a.col }); text(b.job + ' ' + b.name, W * .75, 211, { al: 'c', c: b.col }); text('대결', W / 2, 104, { size: 24, al: 'c', c: '#ffe888' }); text(round + 1 + '차전' + (round === 2 ? ' · 타이틀 매치' : ''), W / 2, 14, { al: 'c' }); }
  anyTap=()=>{if(scrT>15)go('entrance');};if(scrT>95)go('entrance');
}
// Individual athlete entrance: animated ramp, spotlights, walk cycle
// and character introduction, then the original ring intro.
function drawEntrance(){
 const W=L.W,H=L.H,second=scrT>=105,t=second?scrT-105:scrT,ch=second?foes[round]:sel,R=ROSTER[ch],side=second?-1:1;
 rect(0,0,W,H,'#10152d');
 cx.save();cx.globalAlpha=.32;cx.drawImage(IMG.arena0,0,0,IMG.arena0.width,IMG.arena0.height*.42,0,0,W,H*.64);cx.restore();
 rect(0,H*.56,W,H*.44,'#161d32');
 const bx=W/2,gy=H*.76,top=H*.14;
 for(let i=0;i<8;i++){const py=top+i*(gy-top)/8,pw=35+i*(W*.46-35)/7;rect(bx-pw,py,pw*2,(gy-top)/8+1,i%2?'#343651':'#282c42');rect(bx-pw,py,2,10,R.col);rect(bx+pw-2,py,2,10,R.col);}
 rect(bx-55,top-4,110,74,'#070a18');rect(bx-57,top-6,114,3,R.col);
 for(let j=0;j<2;j++){const x=j?W-22:22,y=H*.08,tx=bx+Math.sin(scrT*.06+j*3)*W*.23;cx.globalAlpha=.17;cx.fillStyle=R.col;cx.beginPath();cx.moveTo(x,y);cx.lineTo(tx-42,gy);cx.lineTo(tx+42,gy);cx.fill();cx.globalAlpha=1;rect(x-7,y-2,14,5,'#eaf3ff');}
 const u=ease(t/64),x=lerp(bx-side*20,bx+side*54,u),y=lerp(top+60,gy,u),walk=t<64,fr=walk?'walk'+((t/4|0)%8):t<85?'tn0':'win0';
 cx.globalAlpha=.35;disc(x,y-1,20,'#090b15');cx.globalAlpha=1;sprite(ch,fr,x,y,side);
 const py=Math.min(H-70,H*.8);rect(0,py,W,66,'rgba(8,10,25,.93)');rect(0,py,W,2,R.col);selectPortrait(KEYS.indexOf(ch),10,py+5,54,54);
 text(second?'RED CORNER':'BLUE CORNER',72,py+5,{size:10,c:R.col});
 text(R.name,72,py+18,{size:24,c:R.col});text(R.job,72,py+44,{size:10});
 button('skip-entrance','건너뛰기',W-78,6,72,24,()=>go('fight'),true);anyTap=()=>go('fight');
 if(scrT>=210)go('fight');
}
function drawChamp() {
  const W = L.W, H = L.H, R = ROSTER[sel], gy = L.split ? 250 : 196; const bg = IMG.arena0; cx.drawImage(scrT % 20 < 10 ? bg : IMG.arena1, 800 - W, (BACK - gy + 50) * 2, W * 2, Math.min(H, 380 - (BACK - gy + 50)) * 2, 0, 0, W, Math.min(H, 380 - (BACK - gy + 50))); if (L.split) rect(0, 300, W, H, '#1a1430');
  for (let i = 0; i < 46; i++) { const x = (i * 97 + Math.sin(scrT * .03 + i) * 12) % W, y = (i * 53 + scrT * (1 + i % 3 * .4)) % (L.split ? 300 : H); rect(x, y, 2, 3, ['#ffcc40', '#ff74a8', '#40d4e8', '#fff'][i % 4]); }
  sprite(sel, scrT % 40 < 20 ? 'win0' : 'win1', W / 2, gy, 1); text('챔피언!', W / 2, 26, { size: 24, al: 'c', c: '#ffe888' }); text(R.job + ' ' + R.name + ', 3연승 달성', W / 2, 56, { al: 'c', c: R.col }); button('again', '처음으로', W / 2 - 66, Math.min(L.split ? 330 : 202, H - 42), 132, 34, () => go('title'), true);
}

// ───────── 루프 ─────────
let last = 0, acc = 0, fps = 0, fpsN = 0, fpsT = 0; const showFps = location.hash === '#fps';
const STEP = 1000 / 60;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(100, now - last || STEP); last = now; acc += dt; let n = 0; played.length = 0;
  while (acc >= STEP - .5 && n < 5) { acc -= STEP; n++; scrT++; if (scr === 'fight' && !paused) tick(); } if (n === 5) acc = 0; music();
  if (!n) return; // 고주사율 화면에서는 새로 계산한 프레임만 그린다
  ui = []; if (scr === 'fight') drawFight(); else if(scr==='entrance')drawEntrance(); else if (scr === 'title') drawTitle(); else if (scr === 'select') drawSelect(); else if (scr === 'vs') drawVs(); else if (scr === 'champ') drawChamp();
  if (showFps) { fpsN++; if (now - fpsT > 1000) { fps = Math.round(fpsN * 1000 / (now - fpsT)); fpsN = 0; fpsT = now; } text(fps + ' FPS', L.W / 2, 24, { size: 10, al: 'c' }); }
}
async function boot(state) {
  layout(); addEventListener('resize', layout); if (window.visualViewport) visualViewport.addEventListener('resize', layout);
  const bar = p => { rect(0, 0, L.W, L.H, '#0a0818'); rect(L.W / 2 - 61, L.H / 2 - 5, 122, 10, '#6c60a8'); rect(L.W / 2 - 60, L.H / 2 - 4, 120, 8, '#0a0818'); rect(L.W / 2 - 60, L.H / 2 - 4, 120 * p, 8, '#f0c048'); };
  try {
    bar(0); IMG.at = await (await fetch('art/atlas-v5.json')).json(); const files = { ref: 'ref', logo: 'logo', arena0: 'arena0', arena1: 'arena1', rosterV2: 'roster-v2', rosterSelect:'roster-select-v3',titleDuelWide:'title-duel-wide.webp',titleDuelTall:'title-duel-tall.webp' }; for (const k of KEYS) files[k] = k+'-v5'; const names = Object.keys(files); let done = 0;
    await Promise.all(names.map(n => new Promise((ok, no) => { const i = new Image(); i.onload = () => { IMG[n] = i; bar(++done / names.length); ok(); }; i.onerror = () => no(new Error(n)); i.src = 'art/' + files[n] + (files[n].endsWith('.webp')?'':'.png'); })));
    buildColliders();
  } catch (err) { bar(0); text('그림을 불러오지 못했어요. 새로고침해 주세요.', L.W / 2, L.H / 2 + 12, { al: 'c', size: 10 }); return; }
  if (document.fonts) { const ld = Promise.all(Object.values(FONT).map(f => document.fonts.load(f, '가'))).then(() => tcache.clear()).catch(() => {}); await Promise.race([ld, new Promise(r => setTimeout(r, 2500))]); }
  if (state && ROSTER[state.sel]) { sel = state.sel; mute = !!state.mute; if (Array.isArray(state.foes) && state.foes.length === 3 && state.round < 3) { foes = state.foes; round = state.round; } }
  go('title'); if (state && state.foes && state.foes.length === 3) go('vs'); requestAnimationFrame(frame);
}
const hot = window.claude && window.claude.hot; // 새 버전이 올라와도 고른 선수와 라운드 유지
if (hot && hot.snapshot) hot.snapshot(() => ({ sel, mute, round, foes: scr === 'fight' || scr === 'vs' ? foes : [] }));
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
