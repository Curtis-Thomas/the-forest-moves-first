import { EASY, HARD, CLOUD, HIMMELI, HOME_ROW, PLACES, STARS, STREAKS, placeAt, type Level } from '../core/balance.ts';
import { add, isOpen, readSave } from '../core/save.ts';
import { advance, newRun, pluck, share, stars, times, whole, type Run } from '../core/run.ts';
import { bake, makeSound, record } from './sound.ts';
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

const touchy = matchMedia('(pointer: coarse)').matches, NAMES = ['D', 'F', 'Space', 'J', 'K'];
const KEYS_SHOWN = touchy ? '<p class="keys">Five strings from left to right: tap them with both thumbs.</p>' : `<p class="keys">${NAMES.map((n, k) => `<kbd class="k${k}">${n}</kbd>`).join('')}</p>`;
const view = makeView($<HTMLCanvasElement>('view'));
view.label(touchy ? ['', '', '', '', ''] : NAMES);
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
function float(text: string, timing = false) {
  const b = document.createElement('b');
  if (timing) b.className = 'timing';
  b.textContent = text;
  $('float').append(b);
  b.animate([{ transform: 'translate(-50%, 0) scale(.6)', opacity: 0 }, { transform: 'translate(-50%, -30px) scale(1.15)', opacity: 1, offset: 0.2 }, { transform: `translate(-50%, ${timing ? -45 : -120}px) scale(1)`, opacity: 0 }], { duration: 800, easing: 'ease-out' }).onfinish = () => b.remove();
}

const shown = (part: number) => '★'.repeat(stars(part)) + '☆'.repeat(5 - stars(part)) + (part === 1 ? ' ✦' : ''); // the spark: every single mushroom
const percent = (part: number) => `${Math.floor(part * 100)}%`;
function page(html: string, look = '') { $('page').innerHTML = html; $('card').className = look; $('card').hidden = false; $('page').querySelector<HTMLElement>('[data-first]')?.focus(); }

const LEVELS = [['Easy', 'three strings, one at a time'], ['Normal', 'five strings, sometimes two'], ['Hard', 'every note, and the forest can close the way'], ['Impossible', 'begins where Hard ends. Good luck']];
const open = (k: number) => isOpen(save, k as Level) || (import.meta.env.DEV && location.search.includes('all')); // ?all: for testing
const CHOOSE = () => `<fieldset class="levels">${LEVELS.map(([name, what], k) => `<label ${open(k) ? '' : 'class="locked"'}><input type="radio" name="level" value="${k}" ${save.level === k ? 'checked' : ''} ${open(k) ? '' : 'disabled'}><b>${name}</b><span>${open(k) ? what : 'Come home on Hard, and it opens'}</span></label>`).join('')}</fieldset>`;
/** The keys that this level does not use are pale. */
const shown3 = () => { document.querySelectorAll<HTMLElement>('.k0, .k4').forEach(k => k.classList.toggle('pale', save.level === EASY)); const w = document.getElementById('what'); if (w) w.textContent = `${LEVELS[save.level][0]}: ${LEVELS[save.level][1]}.${open(3) ? '' : ' Impossible opens when you come home on Hard.'}`; };
function settings() {
  for (const k of ['music', 'sounds'] as const) $<HTMLInputElement>(k).oninput = e => { save[k] = Number((e.target as HTMLInputElement).value); sound?.mix.volume(save.music, save.sounds); keep(); };
  document.querySelectorAll<HTMLInputElement>('input[name=level]').forEach(b => { b.onchange = () => { save.level = Number(b.value) as Level; keep(); shown3(); }; });
  shown3();
  $<HTMLInputElement>('soft').onchange = e => { save.soft = (e.target as HTMLInputElement).checked; keep(); };
  $('go').onclick = () => { if (!skipping) void out(); };
}
const SETTINGS = () => `<label>Music <input type="range" id="music" min="0" max="1" step="0.05" value="${save.music}"></label>
  <label>Sounds <input type="range" id="sounds" min="0" max="1" step="0.05" value="${save.sounds}"></label>
  <label><input type="checkbox" id="soft" ${save.soft ? 'checked' : ''}> Softer light</label>`;
const list = (now = -1) => save.best.length ? `<h2>Best baskets</h2><ol class="best">${save.best.map((b, i) => `<li ${i === now ? 'class="now"' : ''}><b>${b.mushrooms}</b><span class="stars">${shown(b.share)}</span><span>${percent(b.share)} played</span><span>streak ${b.streak}</span><span>${LEVELS[b.level][0]}</span></li>`).join('')}</ol>` : '';
/** The first page says it in one line. */
const best = () => save.best.length ? `<p class="record">Best basket: <b>${save.best[0].mushrooms}</b> mushrooms on ${LEVELS[save.best[0].level][0]} <span class="stars">${shown(save.best[0].share)}</span></p>` : '';
function kitchen() {
  to('kitchen');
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
const fetched = Promise.all(FILES.map(async f => {
  try { const r = (await fetch(`audio/${f}`)).body!.getReader(); for (let p = await r.read(); !p.done; p = await r.read()) loaded += p.value.length; } catch { /* makeSound tries again */ }
}));
let opening: Promise<void> | null = null;
/** The story is watched before the first run. After that a warm veil is enough. */
let heard = false, skipping = false;
const veil = (v: number) => { const o = v.toFixed(3); if ($('veil').style.opacity !== o) $('veil').style.opacity = o; };
function tell() {
  to('opening');
  $('card').hidden = true;
  (document.activeElement as HTMLElement | null)?.blur();
  run = fresh();
  view.opening.play({
    say(who, what) { const p = $('line'), [name, line] = p.children; p.getAnimations().forEach(a => a.cancel()); if (what) { name.textContent = who; line.textContent = what; } p.animate(what ? [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }] : [{ opacity: 1 }, { opacity: 0 }], { duration: what ? 450 : 300, fill: 'forwards' }); },
    veil, ready() { heard = true; ready(); },
    sound(what) { if (what === 'glow') sound?.mix.glow(); else { sound?.mix.pluck(0, 2, 'perfect'); view.pluck(run, { lane: 2, timing: 'perfect', count: 0, whole: false, lost: 0 }); } },
  });
}
/** Through a warm veil straight to the edge of the wood. */
async function skip() {
  if (skipping) return;
  skipping = true;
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
function onward() { void sound?.ctx.resume(); view.opening.next(); }
$('skip').onclick = () => void skip();
$('tale').onclick = e => { if (!(e.target as HTMLElement).closest('#skip')) onward(); };
/** The strings are tuned while the first page is read. A browser lets them sound only after the first click. */
const tune = () => opening ??= fetched.then(makeSound).then(s => { sound = s; s.mix.volume(save.music, save.sounds); if (state !== 'kitchen') void s.ctx.resume(); });
async function out(again = false) {
  void tune();
  void sound?.ctx.resume();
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
  hold(touchy ? 'Tap to run' : 'Press any key to run', touchy ? 'Tap a string when its light reaches the ring' : run.level === EASY ? 'F  Space  J: play a string when its light reaches the ring' : 'D  F  Space  J  K: play a string when its light reaches the ring');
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
  to('running');
}
function pause() {
  if (state !== 'running') return;
  to('paused');
  void sound!.ctx.suspend();
  page('<h1>A short rest</h1><p>The forest waits for you.</p><div class="row"><button id="on" data-first>Run on</button><button id="stop">Back to the kitchen</button></div>');
  $('on').onclick = () => { $('card').hidden = true; to('running'); void sound!.ctx.resume(); };
  $('stop').onclick = () => { void sound!.ctx.resume(); sound!.mix.quiet(); sound!.mix.stop(); run = fresh(); kitchen(); };
}
/** The last steps to the door. Then the evening gets warm and dim, and the house stays in sight. */
let arrived = 0;
function end() {
  to('arriving');
  $('hud').hidden = true;
  arrived = 0;
  run.lane = 2;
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
function lostWay(dt: number) {
  arrived += dt;
  if (arrived < 3.2) return;
  to('kitchen');
  save.runs++;
  keep();
  const p = PLACES[placeAt(run.at)];
  view.opening.title();
  page(`<h1>The forest closed the way</h1><p>You walk in circles, and no tree stands where it stood before. Then Aino calls your name, and there is the house again.</p>
    <p>You came as far as <b>${p.name}</b>, <b>${percent(run.at / HOME_ROW)}</b> of the way, with <b>${run.basket}</b> mushrooms. Longest streak: <b>${run.longest}</b>.</p>${CHOOSE()}
    <div class="row"><button id="go" data-first>Go out again</button>${SETTINGS()}</div>${list()}`);
  settings();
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
const WARM = ['The basket is light, but supper is warm.', 'Enough for a small pot of soup.', 'A good basket. Aino takes out the big pan.', 'The forest liked your song.', 'The whole forest came to listen.'];
function result() {
  to('kitchen');
  const part = whole(run), now = add(save, { mushrooms: run.basket, share: part, streak: run.longest, level: run.level });
  const opened = run.level === HARD && !save.hard;
  save.hard ||= run.level >= HARD;
  save.runs++;
  keep();
  page(`<div class="hero"><h1>${now === 0 ? 'Your best basket' : 'Home again'}</h1><p class="big"><b>${run.basket}</b> mushrooms</p><p class="stars">${shown(part)}</p><p class="aino">${part === 1 ? 'Every single mushroom. Even Tapio smiles.' : WARM[Math.max(0, stars(part) - 1)]}</p>${opened ? '<p><b>You came home on Hard. Impossible is open now.</b></p>' : ''}</div>
    <p class="facts">You played <b>${percent(part)}</b> of the music. Longest streak: <b>${run.longest}</b>. Perfectly in time: <b>${percent(run.played ? run.perfect / run.played : 0)}</b>.</p>
    <div class="result">${PLACES.map((p, i) => `<div>${p.name}<b>${percent(share(run, i))}</b></div>`).join('')}</div>${list(now)}${CHOOSE()}
    <div class="row"><button id="go" data-first>Go out again</button>${SETTINGS()}</div>`, 'supper');
  settings();
}

function hud() {
  $('caps').textContent = String(Math.round(run.basket)); $('caps').nextElementSibling!.textContent = Math.round(run.basket) === 1 ? 'mushroom' : 'mushrooms';
  $('times').textContent = times(run) > 1 ? `x${times(run)}` : '';
  const part = whole(run);
  $('hud').classList.toggle('away', placeAt(run.at) === CLOUD || placeAt(run.at) === HIMMELI);
  $('times').classList.toggle('shaky', run.missed > 0); // one more miss and it is gone
  $('fill').style.width = `${part * 100}%`;
  $('marks').querySelectorAll('i').forEach((s, k) => s.classList.toggle('lit', part >= STARS[k]));
}
const bump = (id: string) => $(id).animate([{ transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 160 });

function lost(n: number) { if (n >= STREAKS[0] && run.level >= HARD) float('Streak over', true); }
function richer(was: number) { if (times(run) > was) { sound!.mix.rise(Math.floor(run.at)); if (placeAt(run.at) !== HIMMELI) float(`x${times(run)}`, true); bump('times'); } }
function catchUp() {
  if (state !== 'running') return;
  const was = times(run);
  for (const e of advance(run, sound!.at())) {
    if (e.kind === 'missed') { lost(e.lost ?? 0); if (run.missed > 1) view.stumble(); }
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
  richer(was);
}
function press(lane: number) {
  if (run.level === EASY) lane = Math.max(1, Math.min(3, lane));
  if (state === 'ready') return void set();
  catchUp();
  if (state !== 'running') return;
  const was = times(run), p = pluck(run, lane);
  if (!p) return;
  const sky = p.note?.place === HIMMELI;
  sound!.mix.pluck(p.note?.bar ?? Math.max(0, Math.floor(run.at)), lane, sky && p.whole && p.note!.grand ? 'sky' : p.timing === 'stray' && run.level < HARD ? 'soft' : p.timing, sky ? 4 : times(run)); // the climax is for everybody
  view.pluck(run, p);
  lost(p.lost);
  if (p.note && !sky && p.whole) bump('caps');
  richer(was);
}
const KEYS: Record<string, number> = { KeyD: 0, KeyF: 1, Space: 2, KeyJ: 3, KeyK: 4, Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4 };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || ['Tab', 'Shift'].includes(e.key)) return;
  if (state === 'opening') { if (document.activeElement === $('skip') && ['Space', 'Enter'].includes(e.code)) return; e.preventDefault(); if (!e.repeat) { if (e.code === 'Escape') void skip(); else onward(); } return; }
  if (state === 'ready' || state === 'running') {
    if (e.code in KEYS) e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Escape') { if (state === 'ready') kitchen(); else pause(); }
    else if (state === 'ready') void set();
    else if (e.code in KEYS) press(KEYS[e.code]);
    else if (e.code === 'KeyP') pause();
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
// Every finger plays the string whose ring is nearest, and the outer strings reach to the edges of the screen.
$('view').addEventListener('pointerdown', e => { if (state === 'ready') void set(); else press([0, 1, 2, 3, 4].reduce((a, k) => (Math.abs(view.ringX(k) - e.clientX) < Math.abs(view.ringX(a) - e.clientX) ? k : a), 0)); });
addEventListener('pointerup', () => { if (state === 'ready') void sound?.ctx.resume(); }); // on some phones only a lifted finger may start the sound

let last = performance.now();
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
  const dark = view.draw(run, t / 1000, dt, state === 'running' || (state === 'arriving' && arrived < 2.2), save.soft);
  $('dark').style.opacity = String(state === 'running' || state === 'paused' ? dark : state === 'closing' ? Math.max(0, Math.min(1, (arrived - 1.5) / 1.2)) : 0);
  requestAnimationFrame(frame);
}
kitchen();
requestAnimationFrame(frame);
setTimeout(tune, 1500);
if (import.meta.env.DEV) Object.assign(window, { peek: () => ({ run, state, save, sound }), press, bot(late = 0) { const t = setInterval(() => { if (state !== 'running') return; const at = sound!.at(); for (let i = run.first; i >= 0 && i < run.notes.length && run.notes[i].t <= at + 0.02; i++) { const n = run.notes[i]; if (!n.done && !n.closed && n.t + late <= at + 0.01) n.lanes.forEach((l, j) => { if (!n.hit[j]) press(l); }); } }, 6); return t; }, record, bake }); // for the test in a real browser
if (import.meta.env.DEV) Object.assign(window, { story: view.opening });
if (watch) { (window as unknown as { bot: () => void }).bot(); setTimeout(() => { if (state === 'kitchen') void out(); }, 2500); }
