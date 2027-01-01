import './quick.ts';
import { EASY, HARD, CLOUD, HIMMELI, HOME_ROW, MIDDLE, PLACES, REACH, STARS, STREAKS, placeAt, type Level } from '../core/balance.ts';
import { add, bestOf, isOpen, readSave } from '../core/save.ts';
import { advance, habit, newRun, pluck, share, stars, times, whole, type Run } from '../core/run.ts';
import { bake, makeSound, record } from './sound.ts';
import { makeTale } from './tale.ts';
import { makeView } from './view.ts';
import notes from './notes.json';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const query = new URLSearchParams(location.search), from = import.meta.env.DEV ? Number(query.get('place') ?? 0) : 0;
const KEEP = 'the-forest-moves-first-strings';
const stored = () => { try { return localStorage.getItem(KEEP); } catch { return null; } };
const save = readSave(stored());
const watch = import.meta.env.DEV && query.has('watch'); // ?watch=3: the game plays that level by itself, and nothing is remembered
if (watch) Object.assign(save, { level: Number(query.get('watch')) as Level, runs: 1 });
const keep = () => { if (watch) return; try { localStorage.setItem(KEEP, JSON.stringify(save)); } catch { /* a private window: it lasts until the page is closed */ } };
if (matchMedia('(prefers-reduced-motion: reduce)').matches && !stored()) save.soft = true;

const touchy = matchMedia('(pointer: coarse)').matches, CODES = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'Space', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'], NAMES = ['A', 'S', 'D', 'F', 'Space', 'J', 'K', 'L', ';'];
const mine = (level: Level) => CODES.map((_, k) => k).filter(k => Math.abs(k - MIDDLE) <= REACH[level]); // the strings of a level
const KEYS_SHOWN = touchy ? '<p class="keys">Tap the strings, with several fingers if you like.</p>' : `<p class="keys">${NAMES.map((n, k) => `<kbd class="k${k}">${n}</kbd>`).join('')}</p>`;
const view = makeView($<HTMLCanvasElement>('view'));
view.label(touchy ? NAMES.map(() => '') : NAMES);
/** The same places on every keyboard, with the letters that are printed there. On a Finnish one the last key is an O with dots. */
function named(k: number, what: string) { if (touchy || !what || what === ' ' || what.length > 1 || NAMES[k] === what.toUpperCase()) return; NAMES[k] = what.toUpperCase(); view.label(NAMES); document.querySelectorAll(`.k${k}`).forEach(e => { e.textContent = NAMES[k]; }); }
void (navigator as unknown as { keyboard?: { getLayoutMap(): Promise<Map<string, string>> } }).keyboard?.getLayoutMap().then(m => CODES.forEach((c, k) => named(k, m.get(c) ?? ''))).catch(() => { /* then the English ones stay until the key is pressed */ });
type State = 'kitchen' | 'opening' | 'story' | 'ready' | 'running' | 'paused' | 'arriving' | 'closing';
let state: State = 'kitchen', run: Run = fresh(), sound: Awaited<ReturnType<typeof makeSound>> | null = null, since = 0;

function fresh() { return Object.assign(newRun(from, save.level), { freeUntil: -99 }); } // or her jacket is inside out before the first bar
function to(next: State) { state = next; since = performance.now(); $('hud').hidden = next === 'kitchen' || next === 'story' || next === 'opening'; $('tale').hidden = next !== 'opening'; }

function say(big: string, small = '', ms = 1200) {
  const s = $('say'), [b, line] = s.firstElementChild!.children;
  b.textContent = big;
  line.textContent = small;
  s.getAnimations().forEach(a => a.cancel());
  s.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none', offset: 0.08 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: ms, fill: ms === Infinity ? 'forwards' : 'none' });
}
function hold(big: string, small: string) { // stays until the next words
  say(big, small, 1);
  $('say').getAnimations().forEach(a => a.cancel());
  $('say').style.opacity = '1';
}
const quiet = () => { $('say').style.opacity = ''; $('say').getAnimations().forEach(a => a.cancel()); };
function float(text: string, timing = false, look = '') {
  const b = document.createElement('b');
  b.className = look;
  if (timing) { b.className = 'timing'; b.style.marginTop = `${$('float').querySelectorAll('.timing').length * 26}px`; } // one under the other
  b.textContent = text;
  $('float').append(b);
  b.animate([{ transform: 'translate(-50%, 0) scale(.6)', opacity: 0 }, { transform: 'translate(-50%, -30px) scale(1.15)', opacity: 1, offset: 0.2 }, { transform: `translate(-50%, ${timing ? -45 : -120}px) scale(1)`, opacity: 0 }], { duration: look ? 1300 : 800, easing: 'ease-out' }).onfinish = () => b.remove();
}

/** How close it was, in the same place every time, with the streak under it. */
const MARKS = { perfect: 'Perfect', good: 'Good', bad: 'Bad', miss: 'Miss' };
let faded: Animation | null = null;
function judge(mark: keyof typeof MARKS, off = 0) {
  const m = $('mark'), [word, side, row] = m.children;
  m.className = mark;
  word.textContent = MARKS[mark];
  side.textContent = mark === 'good' || mark === 'bad' ? off < 0 ? 'early' : 'late' : '';
  row.textContent = mark !== 'miss' && run.streak >= 5 ? String(run.streak) : '';
  faded?.cancel();
  faded = m.animate([{ opacity: 1, transform: `translate(-50%, -50%) scale(${mark === 'perfect' ? 1.3 : mark === 'good' ? 1.12 : 1})` }, { opacity: 1, transform: 'translate(-50%, -50%)', offset: 0.14 }, { opacity: 1, transform: 'translate(-50%, -50%)', offset: 0.6 }, { opacity: 0, transform: `translate(-50%, ${mark === 'miss' ? -30 : -60}%)` }], { duration: 750, easing: 'ease-out' });
}

const shown = (part: number) => '★'.repeat(stars(part)) + '☆'.repeat(5 - stars(part)) + (part === 1 ? ' ✦' : ''); // the spark: every single mushroom
const percent = (part: number) => `${Math.floor(part * 100)}%`;
function page(html: string, look = '') { $('page').innerHTML = html; $('card').className = look; $('card').hidden = false; const first = $('page').querySelector<HTMLElement>('[data-first]'); setTimeout(() => { if (first?.isConnected && !$('card').hidden) first.focus(); }, state === 'paused' ? 0 : 600); } // a little later, or the last notes of the run would press the button

const LEVELS = [['Easy', 'three strings, one at a time'], ['Normal', 'five strings, sometimes two at once'], ['Hard', 'seven strings, and the forest can close the way'], ['Impossible', 'nine strings, and it begins where Hard ends']];
const open = (k: number) => isOpen(save, k as Level) || (import.meta.env.DEV && location.search.includes('all')); // ?all: for testing
const CHOOSE = () => `<fieldset class="levels">${LEVELS.map(([name, what], k) => `<label ${open(k) ? '' : 'class="locked"'}><input type="radio" name="level" value="${k}" ${save.level === k ? 'checked' : ''} ${open(k) ? '' : 'disabled'}><b>${name}</b><span>${open(k) ? what : 'Come home on Hard, and it opens'}</span></label>`).join('')}</fieldset>`;
/** Only the keys that this level uses. */
const shown3 = () => { CODES.forEach((_, k) => document.querySelectorAll<HTMLElement>(`kbd.k${k}`).forEach(e => { e.hidden = !mine(save.level).includes(k); })); const w = document.getElementById('what'); if (w) w.textContent = `${LEVELS[save.level][0]}: ${LEVELS[save.level][1]}.${open(3) ? '' : ' Impossible opens when you come home on Hard.'}`; };
function settings() {
  for (const k of ['music', 'sounds'] as const) $<HTMLInputElement>(k).oninput = e => { save[k] = Number((e.target as HTMLInputElement).value); sound?.mix.volume(save.music, save.sounds); keep(); };
  document.querySelectorAll<HTMLInputElement>('input[name=level]').forEach(b => { b.onchange = () => { save.level = Number(b.value) as Level; keep(); shown3(); const r = document.getElementById('best'); if (r) r.outerHTML = best(); }; });
  shown3();
  $<HTMLInputElement>('soft').onchange = e => { save.soft = (e.target as HTMLInputElement).checked; keep(); };
  $('go').onclick = () => { if (!skipping) void out(); };
}
const SETTINGS = () => `<label>Music <input type="range" id="music" min="0" max="1" step="0.05" value="${save.music}"></label>
  <label>Sounds <input type="range" id="sounds" min="0" max="1" step="0.05" value="${save.sounds}"></label>
  <label><input type="checkbox" id="soft" ${save.soft ? 'checked' : ''}> Softer light</label>`;
const list = (now = -1, mine = bestOf(save, run.level)) => mine.length ? `<h2>Best baskets on ${LEVELS[run.level][0]}</h2><ol class="best">${mine.map((b, i) => `<li ${i === now ? 'class="now"' : ''}><b>${b.mushrooms}</b><span class="stars">${shown(b.share)}</span><span>${percent(b.share)}</span><span>streak ${b.streak}</span></li>`).join('')}</ol>` : '';
/** The first page says it in one line. */
const best = () => { const [b] = bestOf(save, save.level); return `<p class="record" id="best">${b ? `Best basket on ${LEVELS[b.level][0]}: <b>${b.mushrooms}</b> mushrooms <span class="stars">${shown(b.share)}</span>` : ''}</p>`; };
function kitchen() {
  to('kitchen');
  tale.stop(0.3);
  quiet();
  page(`<header><h1>The Forest <span>Moves First</span></h1><p>Supper needs mushrooms.<br>The forest has other plans.</p></header><div class="sheet">${CHOOSE()}<p id="what"></p>${KEYS_SHOWN}${best()}
    <div class="row"><button id="go" data-first>Go out</button>${save.runs ? '<button id="tell">See the story again</button>' : ''}</div><div class="row fine">${SETTINGS()}</div>
    <p class="small">About four minutes, best with headphones. Later there are glowing lights, moving patterns, and one moment of darkness that ends in a burst of light. "Softer light" turns them down.</p></div>`, 'title');
  view.opening.title();
  settings();
  const tell = document.getElementById('tell');
  if (tell) tell.onclick = () => { heard = false; void out(true); };
}

type Words = [string, string][];
const AFTER: Words = [['Aino', 'Back already? The potatoes are not even done.'], ['You', 'I was gone all night. The sky opened. There was a fox.'], ['Aino', 'You were gone for four minutes.'], ['', 'Over the table hangs the himmeli from last Christmas. Nobody has touched it. It is turning, very slowly.']];
function talk(words: Words, last: string, then: () => void, n = 0) {
  if (n >= words.length) return then();
  to('story');
  const [who, what] = words[n];
  page(`${who ? `<h2>${who}</h2>` : ''}<p class="aino">${what}</p><div class="row"><button id="next" data-first>${n === words.length - 1 ? last : 'Next'}</button></div>`, 'story');
  $('next').onclick = () => talk(words, last, then, n + 1);
}
/** The sounds are fetched while the first page is read, and played from the cache of the browser. The same files as in loadBank. */
const FILES = ['music.mp3', 'last.mp3', 'bdrum.mp3', 'shimmer.mp3', 'rain.mp3', ...['kantele', 'harp', 'glock', 'chime', 'clarinet', 'violin'].flatMap(v => (notes as unknown as Record<string, [string, number][]>)[v]?.map(([f]) => f) ?? [])], BYTES = 8.2e6;
let loaded = 0;
const tale = makeTale(); // the sounds of the story come first, and the long music after them
const fetched = tale.loaded.then(() => Promise.all(FILES.map(async f => {
  try { const r = (await fetch(`audio/${f}`)).body!.getReader(); for (let p = await r.read(); !p.done; p = await r.read()) loaded += p.value.length; } catch { /* makeSound tries again */ }
})));
let opening: Promise<void> | null = null;
/** The story is watched before the first run. After that a warm veil is enough. */
let heard = false, skipping = false;
const veil = (v: number) => { const o = v.toFixed(3); if ($('veil').style.opacity !== o) $('veil').style.opacity = o; };
function tell() {
  to('opening');
  $('card').hidden = true;
  (document.activeElement as HTMLElement | null)?.blur();
  run = fresh();
  tale.play(save.music, save.sounds);
  view.opening.play({
    say(who, what) { const p = $('line'), [name, line] = p.children; p.getAnimations().forEach(a => a.cancel()); if (what) { name.textContent = who; line.textContent = what; } p.animate(what ? [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }] : [{ opacity: 1 }, { opacity: 0 }], { duration: what ? 450 : 300, fill: 'forwards' }); },
    veil, ready() { heard = true; ready(); },
    pluck() { view.pluck(run, { lane: MIDDLE, timing: 'perfect', count: 0, whole: false, lost: 0, off: 0 }); }, // it sounds in tale.ts
    waits: tale.waits, clock: tale.at,
  });
}
/** Through a warm veil straight to the edge of the wood. */
async function skip() {
  if (skipping) return;
  skipping = true;
  tale.stop(0.3);
  const v = $('veil'), fade = (from: number, to: number, ms: number) => v.animate([{ opacity: from }, { opacity: to }], { duration: ms, easing: 'ease-in-out', fill: 'forwards' });
  const down = fade(Number(getComputedStyle(v).opacity), 1, 320);
  await down.finished;
  view.opening.stop();
  veil(0);
  heard = true; skipping = false;
  ready();
  down.cancel();
  fade(1, 0, 700).onfinish = e => (e.target as Animation).cancel();
}
function onward() { tale.wake(); void sound?.ctx.resume(); view.opening.next(); }
$('skip').onclick = () => void skip();
$('tale').onclick = e => { if (!(e.target as HTMLElement).closest('#skip')) onward(); };
/** The strings are tuned while the first page is read. A browser lets them sound only after the first click. */
const tune = () => opening ??= fetched.then(makeSound).then(s => { sound = s; s.mix.volume(save.music, save.sounds); s.late(save.lag); if (state !== 'kitchen') void s.ctx.resume(); });
async function out(again = false) {
  void tune();
  void sound?.ctx.resume();
  const go = document.getElementById('go');
  if (go) { go.textContent = 'Just a moment'; (go as HTMLButtonElement).disabled = true; }
  await view.prepared;
  if (again || watch || (!save.runs && !heard)) tell(); else void skip();
  await opening;
}
/** She stands in the forest. Nothing moves until a key is pressed. */
function ready() {
  $('card').hidden = true;
  $('wet').style.opacity = '0';
  (document.activeElement as HTMLElement | null)?.blur();
  run = fresh();
  to('ready');
  hud();
  hold(touchy ? 'Tap to run' : 'Press any key to run', touchy ? 'Tap a string when its mushroom is in the ring' : `Play a string when its mushroom is in the ring\n${mine(run.level).map(k => NAMES[k]).join('\u2003')}`);
}
let waiting = false;
async function set() {
  if (waiting || performance.now() - since < 250) return; // the key that closed the page is not the one that starts the run
  waiting = true;
  try {
    if (!sound) hold('Just a moment', 'You run as soon as the music is here');
    await opening;
    if (state === 'ready') await sound?.ctx.resume();
  } finally { waiting = false; }
  if (state !== 'ready' || !sound) return;
  quiet();
  sound.start(run.at);
  tale.stop(0.8);
  to('running');
}
function pause() {
  if (state !== 'running') return;
  to('paused');
  void sound!.ctx.suspend();
  page(`<h1>A short rest</h1><p>The forest waits for you.</p>${Math.abs(habit(run) ?? 0) < 0.04 ? '' : `<p>${late()}</p>`}<div class="row"><button id="on" data-first>Run on</button><button id="stop">Back to the house</button></div>`);
  fix();
  $('on').onclick = async () => { // three beats to find the strings again
    $('card').hidden = true;
    const here = run;
    for (const n of ['3', '2', '1']) { say(n, '', 480); await new Promise(r => setTimeout(r, 480)); }
    if (run !== here || state !== 'paused') return;
    to('running');
    void sound!.ctx.resume();
  };
  $('stop').onclick = () => { void sound!.ctx.resume(); sound!.mix.quiet(); sound!.mix.stop(); run = fresh(); kitchen(); };
}
/** The last steps to the door. Then the evening gets warm and dim, and the house stays in sight. */
let arrived = 0;
function end() {
  to('arriving');
  $('hud').hidden = true;
  arrived = 0;
  run.lane = MIDDLE;
  sound!.mix.end();
  sound!.mix.quiet();
}
function arrive(dt: number) {
  arrived += dt;
  run.at += dt * 0.32 * Math.max(0, 1 - arrived / 2.2);
  $('wet').style.opacity = String(Math.max(0, Math.min(1, (arrived - 1) / 1.4)));
  if (arrived < 3.4) return;
  talk(AFTER, 'Sit down to supper', result);
}
/** On Hard and Impossible: the trust is gone, and the forest closes the way. In the old stories people in its cover walked in circles until something called them back. */
function closed() {
  to('closing');
  arrived = 0;
  $('hud').hidden = true;
  quiet();
  sound!.mix.close();
}
/** Lost in the open sky: while it is dark the morning comes back, so that no northern lights stand behind the house. */
let morning: Run | null = null;
function lostWay(dt: number) {
  arrived += dt;
  if (arrived > 2.72 && placeAt(run.at) === HIMMELI) morning ??= newRun(0, run.level);
  if (arrived < 3.2) return;
  to('kitchen');
  save.runs++;
  const now = run.basket ? add(save, { mushrooms: run.basket, share: whole(run), streak: run.longest, level: run.level }) : -1;
  keep();
  const p = PLACES[placeAt(run.at)];
  view.opening.title();
  page(`<h1>The forest closed the way</h1><p>You walk in circles, and no tree stands where it stood before. Then Aino calls your name, and there is the house again.</p>
    <p>You came as far as <b>${p.name}</b>, <b>${percent(run.at / HOME_ROW)}</b> of the way, with <b>${run.basket}</b> mushrooms.</p>${marks()}${CHOOSE()}
    <div class="row"><button id="go" data-first>Go out again</button>${SETTINGS()}</div>${list(now)}`);
  settings();
  fix();
}
/** How far the trees have come in from both sides: 0 not at all, 0.5 up to the strings, 1 shut. */
let shut = 0, warned: Run | null = null;
const wood = [$('left'), $('right')];
const spruce = (x: number, top: number, wide: number) => { const n = 11, side = (s: number) => Array.from({ length: n }, (_, k) => { const t = (k + 1) / n, y = top + (1040 - top) * t; return [[x + s * wide * t * (0.9 + 0.2 * ((k * 7) % 3) / 2), y], [x + s * wide * t * 0.55, y - 14]]; }).flat(); return `M${[[x, top], ...side(1), ...side(-1).reverse()].map(p => p.map(Math.round).join(' ')).join('L')}Z`; };
for (const w of wood) w.innerHTML = `<svg viewBox="0 0 600 1000" preserveAspectRatio="none"><path fill="#17342b" d="${spruce(505, 250, 95)}${spruce(415, 90, 130)}"/><path fill="#0e241e" d="${spruce(330, -60, 170)}${spruce(450, 480, 90)}"/><path fill="#071410" d="M0 0H215V1000H0Z${spruce(215, -120, 190)}${spruce(350, 380, 120)}"/></svg>`;
function closeIn(dt: number) {
  const danger = (state === 'running' || state === 'paused') ? Math.max(0, Math.min(1, (0.8 - run.trust) / 0.8)) * 0.5 : 0;
  shut = state === 'closing' ? Math.min(1, shut + dt * 0.55) : state === 'running' || state === 'paused' ? shut + (danger - shut) * Math.min(1, dt * 3) : 0;
  const out = shut < 0.5 ? 100 - shut * 84 : 58 * (1 - (shut - 0.5) * 2) ** 2;
  wood.forEach((w, k) => { w.style.visibility = shut > 0.004 ? 'visible' : 'hidden'; w.style.transform = `translateX(${(k ? 1 : -1) * out}%)`; });
  if (state === 'running' && run.trust < 0.4 && warned !== run) { warned = run; say('The forest is closing in', 'Play, and it opens again', 2200); }
}
/** How every string was played. */
const FIX = '<button id="fix">Correct this</button>';
const fix = () => { const b = document.getElementById('fix'); if (b) b.onclick = () => { save.lag = Math.max(-0.3, Math.min(0.3, save.lag + (habit(run) ?? 0))); keep(); sound?.late(save.lag); Object.assign(run, { off: 0, near: [] }); b.replaceWith('Done, the mushrooms wait for you now.'); }; };
const late = () => { const ms = Math.round((habit(run) ?? 0) * 1000); return Math.abs(ms) < 15 ? 'You are right on the beat.' : `On average you play <b>${Math.abs(ms)} ms ${ms < 0 ? 'early' : 'late'}</b>. ${FIX}`; };
const marks = () => `<div class="marks">${(['perfect', 'good', 'bad', 'miss'] as const).map(m => `<div class="${m}"><b>${run.marks[m]}</b>${MARKS[m]}</div>`).join('')}</div><p class="facts">Longest streak: <b>${run.longest}</b>. ${habit(run) === null ? '' : late()}</p>`;
const WARM = ['The basket is light, but supper is warm.', 'Enough for a small pot of soup.', 'A good basket. Aino takes out the big pan.', 'The forest liked your song.', 'The whole forest came to listen.'];
function result() {
  to('kitchen');
  const part = whole(run), now = add(save, { mushrooms: run.basket, share: part, streak: run.longest, level: run.level });
  const opened = run.level === HARD && !save.hard;
  save.hard ||= run.level >= HARD;
  save.runs++;
  keep();
  page(`<div class="hero"><h1>${now === 0 ? 'Your best basket' : 'Home again'}</h1><p class="big"><b>${run.basket}</b> mushrooms</p><p class="stars">${shown(part)}</p><p class="aino">${part === 1 ? 'Every single mushroom. Even Tapio smiles.' : WARM[Math.max(0, stars(part) - 1)]}</p>${opened ? '<p><b>You came home on Hard. Impossible is open now.</b></p>' : ''}</div>
    ${marks()}
    <div class="result">${PLACES.map((p, i) => `<div>${p.name}<b>${percent(share(run, i))}</b></div>`).join('')}</div>${list(now)}${CHOOSE()}
    <div class="row"><button id="go" data-first>Go out again</button>${SETTINGS()}</div>`, 'supper');
  settings();
  fix();
}

/** Every picture asks for this, but the panels are only touched when something has changed, or the browser would paint them again sixty times a second. */
let panels = '';
function hud() {
  const part = whole(run), count = Math.round(run.basket), place = placeAt(run.at), now = [count, times(run), part.toFixed(4), place, run.missed > 0].join();
  if (now === panels) return;
  panels = now;
  $('caps').textContent = String(count); $('caps').nextElementSibling!.textContent = count === 1 ? 'mushroom' : 'mushrooms';
  $('times').textContent = times(run) > 1 ? `x${times(run)}` : '';
  $('hud').classList.toggle('away', place === CLOUD || place === HIMMELI);
  $('times').classList.toggle('shaky', run.missed > 0); // one more miss and it is gone
  $('fill').style.transform = `scaleX(${part})`;
  $('marks').querySelectorAll('i').forEach((s, k) => s.classList.toggle('lit', part >= STARS[k]));
}
const bump = (id: string) => $(id).animate([{ transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 160 });

function lost(n: number) { if (n >= STREAKS[0] && run.level >= HARD) float('Streak over', true); }
function richer(was: number) { if (times(run) > was) { sound!.mix.rise(Math.floor(run.at)); if (placeAt(run.at) !== HIMMELI) float(`x${times(run)}`, true); bump('times'); } }
function catchUp() {
  if (state !== 'running') return;
  const was = times(run), missed = run.marks.miss;
  for (const e of advance(run, sound!.at())) {
    if (e.kind === 'missed') for (const l of e.note!.lanes) view.missed(l);
    if (e.kind === 'missed') { lost(e.lost ?? 0); if (run.missed > 1) view.stumble(); }
    if (e.kind === 'gate') { sound!.gate(!!e.count); if (e.count) { float(`+${e.count}`, false, 'won'); bump('caps'); } else view.stumble(); } // what stood behind the trees, or branches in her face
    if (e.kind === 'jacket') { sound!.mix.jacket(); say('Jacket inside out!', 'The forest lets go. Now every string is right', 3000); }
    if (e.kind === 'place') {
      const p = placeAt(e.row), here = run;
      if (p !== HIMMELI) say(PLACES[p].name, PLACES[p].line, 3000);
      if (p === 0) setTimeout(() => { if (state === 'running' && run === here && placeAt(run.at) === p) say('', PLACES[1].hint, 3400); }, 7000); // the second gate closes just then
      if (PLACES[p].hint && p !== 1 && !(p === 2 && run.level === EASY)) setTimeout(() => { if (state === 'running' && run === here && placeAt(run.at) === p) say('', PLACES[p].hint, 3400); }, 3100);
    }
    if (e.kind === 'closed') { hud(); return closed(); }
    if (e.kind === 'home') { hud(); return end(); }
  }
  if (run.marks.miss > missed) judge('miss');
  richer(was);
}
function press(lane: number) {
  lane = Math.max(MIDDLE - REACH[run.level], Math.min(MIDDLE + REACH[run.level], lane));
  if (state === 'ready') return void set();
  catchUp();
  if (state !== 'running') return;
  const was = times(run), p = pluck(run, lane);
  if (!p) return;
  const sky = p.note?.place === HIMMELI;
  sound!.mix.pluck(p.note?.bar ?? Math.max(0, Math.floor(run.at)), lane, sky && p.whole && p.note!.grand ? 'sky' : p.timing === 'stray' && run.level < HARD ? 'soft' : p.timing, sky ? 4 : times(run)); // the climax is for everybody
  view.pluck(run, p);
  if (p.timing !== 'stray') judge(p.timing, p.off);
  lost(p.lost);
  if (p.note && !sky && p.whole) bump('caps');
  richer(was);
}
const KEYS: Record<string, number> = Object.fromEntries(CODES.map((c, k) => [c, k]));
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || ['Tab', 'Shift'].includes(e.key)) return;
  if (state === 'opening') { if (document.activeElement === $('skip') && ['Space', 'Enter'].includes(e.code)) return; e.preventDefault(); if (!e.repeat) { if (e.code === 'Escape') void skip(); else onward(); } return; }
  if (state === 'ready' || state === 'running') {
    if (e.code in KEYS) e.preventDefault();
    if (e.repeat) return;
    if (e.code in KEYS) named(KEYS[e.code], e.key);
    if (e.code === 'Escape') { if (state === 'ready') kitchen(); else pause(); }
    else if (state === 'ready') void set();
    else if (e.code in KEYS) press(KEYS[e.code]);
    else if (e.code === 'KeyP') pause();
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
if (!watch) addEventListener('blur', pause); // on a page like itch.io the keys no longer arrive then
$('rest').hidden = !touchy;
$('rest').onclick = pause;
// Every finger plays the string whose ring is nearest, and the outer strings reach to the edges of the screen.
$('view').addEventListener('pointerdown', e => { if (state === 'ready') void set(); else press(mine(run.level).reduce((a, k) => (Math.abs(view.ringX(k) - e.clientX) < Math.abs(view.ringX(a) - e.clientX) ? k : a))); });
addEventListener('pointerup', () => { if (state === 'ready') void sound?.ctx.resume(); }); // on some phones only a lifted finger may start the sound

let last = performance.now();
let dimmed = 0;
function frame(t: number) {
  if ((state === 'kitchen' || state === 'story' || state === 'paused') && t - last < (top === self && !document.hasFocus() ? 250 : 30)) return void requestAnimationFrame(frame); // behind a page half the pictures are enough, and in a forgotten window only a few
  const dt = Math.min(0.1, Math.max(0, (t - last) / 1000));
  last = t;
  if (state === 'running') {
    sound!.keepUp(placeAt(run.at) === HIMMELI ? 4 : times(run));
    catchUp();
    if (state === 'running') sound!.mix.rain(view.rain());
    hud();
  }
  $('load').hidden = !!sound || state !== 'ready';
  if (!sound) $('loaded').style.width = `${Math.min(96, loaded / BYTES * 96)}%`; // the rest is tuning the strings
  if (state === 'arriving') arrive(dt);
  if (state === 'closing') lostWay(dt);
  closeIn(dt);
  if (state !== 'closing' && state !== 'kitchen') morning = null;
  const dark = view.draw(morning ?? run, t / 1000, dt, state === 'running' || (state === 'arriving' && arrived < 2.2), save.soft);
  dimmed = save.soft ? dimmed + (dark * 0.75 - dimmed) * Math.min(1, dt * 3) : dark; // with softer light it never gets black, and the light comes up gently
  $('dark').style.opacity = String(state === 'running' || state === 'paused' ? dimmed : state === 'closing' ? Math.max(0, Math.min(1, (arrived - 1.5) / 1.2)) : 0);
  requestAnimationFrame(frame);
}
kitchen();
requestAnimationFrame(frame);
setTimeout(tune, 1500);
if (import.meta.env.DEV) Object.assign(window, { peek: () => ({ run, state, save, sound }), press, bot(late = 0) { const t = setInterval(() => { if (state !== 'running') return; const at = sound!.at(); for (let i = run.first; i >= 0 && i < run.notes.length && run.notes[i].t <= at + 0.02; i++) { const n = run.notes[i]; if (!n.done && !n.closed && n.t + late <= at + 0.01) n.lanes.forEach((l, j) => { if (!n.hit[j]) press(l); }); } }, 6); return t; }, record, bake }); // for the test in a real browser
if (import.meta.env.DEV) Object.assign(window, { story: view.opening });
if (watch) { (window as unknown as { bot: () => void }).bot(); setTimeout(() => { if (state === 'kitchen') void out(); }, 2500); }
