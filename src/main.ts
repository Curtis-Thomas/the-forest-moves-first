import { EASY, HARD, CLOUD, HIMMELI, HOME_ROW, PLACES, STARS, STARTS, STREAKS, placeAt, type Level } from '../core/balance.ts';
import { add, isOpen, readSave } from '../core/save.ts';
import { advance, newRun, pluck, share, stars, times, whole, type Run } from '../core/run.ts';
import { bake, makeSound, record } from './sound.ts';
import { makeView } from './view.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const query = new URLSearchParams(location.search), from = import.meta.env.DEV ? Number(query.get('place') ?? 0) : 0;
const KEEP = 'the-forest-moves-first-strings';
const stored = () => { try { return localStorage.getItem(KEEP); } catch { return null; } };
const save = readSave(stored());
const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify(save)); } catch { /* a private window: it lasts until the page is closed */ } };
if (matchMedia('(prefers-reduced-motion: reduce)').matches && !stored()) save.soft = true;

const touchy = matchMedia('(pointer: coarse)').matches, NAMES = ['D', 'F', 'Space', 'J', 'K'];
const KEYS_SHOWN = touchy ? '<p class="keys">Five strings from left to right: tap them with both thumbs.</p>' : `<p class="keys">${NAMES.map((n, k) => `<kbd class="k${k}">${n}</kbd>`).join('')}</p>`;
const view = makeView($<HTMLCanvasElement>('view'));
view.label(touchy ? ['', '', '', '', ''] : NAMES);
type State = 'kitchen' | 'story' | 'ready' | 'running' | 'paused' | 'arriving' | 'closing';
let state: State = 'kitchen', run: Run = fresh(), sound: Awaited<ReturnType<typeof makeSound>> | null = null, since = 0;

function fresh() { return newRun(from, save.level); }
function to(next: State) { state = next; since = performance.now(); $('hud').hidden = next === 'kitchen' || next === 'story'; }

function say(big: string, small = '', ms = 1200) {
  const s = $('say');
  s.children[0].textContent = big;
  s.children[1].textContent = small;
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
function page(html: string) { $('page').innerHTML = html; $('card').hidden = false; $('page').querySelector<HTMLElement>('[data-first]')?.focus(); }

const LEVELS = [['Easy', 'three strings, one at a time'], ['Normal', 'five strings, sometimes two'], ['Hard', 'every note, and the forest can close the way'], ['Impossible', 'begins where Hard ends. Good luck']];
const open = (k: number) => isOpen(save, k as Level) || (import.meta.env.DEV && location.search.includes('all')); // ?all: for testing
const CHOOSE = () => `<fieldset class="levels">${LEVELS.map(([name, what], k) => `<label ${open(k) ? '' : 'class="locked"'}><input type="radio" name="level" value="${k}" ${save.level === k ? 'checked' : ''} ${open(k) ? '' : 'disabled'}><b>${name}</b><span>${open(k) ? what : 'Come home on Hard, and it opens'}</span></label>`).join('')}</fieldset>`;
/** The keys that this level does not use are pale. */
const shown3 = () => document.querySelectorAll<HTMLElement>('.k0, .k4').forEach(k => k.classList.toggle('pale', save.level === EASY));
function settings() {
  for (const k of ['music', 'sounds'] as const) $<HTMLInputElement>(k).oninput = e => { save[k] = Number((e.target as HTMLInputElement).value); sound?.mix.volume(save.music, save.sounds); keep(); };
  document.querySelectorAll<HTMLInputElement>('input[name=level]').forEach(b => { b.onchange = () => { save.level = Number(b.value) as Level; keep(); shown3(); }; });
  shown3();
  $<HTMLInputElement>('soft').onchange = e => { save.soft = (e.target as HTMLInputElement).checked; keep(); };
  $('go').onclick = () => void out();
}
const SETTINGS = () => `<label>Music <input type="range" id="music" min="0" max="1" step="0.05" value="${save.music}"></label>
  <label>Sounds <input type="range" id="sounds" min="0" max="1" step="0.05" value="${save.sounds}"></label>
  <label><input type="checkbox" id="soft" ${save.soft ? 'checked' : ''}> Softer light</label>`;
const list = (now = -1) => save.best.length ? `<h2>Best baskets</h2><ol class="best">${save.best.map((b, i) => `<li ${i === now ? 'class="now"' : ''}><b>${b.mushrooms}</b><span class="stars">${shown(b.share)}</span><span>${percent(b.share)} played</span><span>streak ${b.streak}</span><span>${LEVELS[b.level][0]}</span></li>`).join('')}</ol>` : '';
function kitchen() {
  to('kitchen');
  quiet();
  page(`<h1>The Forest Moves First</h1><p>Supper needs mushrooms. The wood is just behind the house. But the forest moves first, and closes the way. Play your kantele, and it opens.</p>${KEYS_SHOWN}${CHOOSE()}${list()}
    <div class="row"><button id="go" data-first>Go out</button>${SETTINGS()}</div>
    <p class="small">About four minutes, best with headphones. Later there are glowing lights, moving patterns, and one moment of darkness that ends in a burst of light. "Softer light" turns them down.</p>`);
  settings();
}

type Words = [string, string][];
const BEFORE: Words = [['Aino', 'Supper needs mushrooms. Drink your tea before you go, the evenings are cold now.'], ['You', 'What is in it?'], ['Aino', 'Chaga, from the birch behind the sauna. And something of my own.']];
const AFTER: Words = [['Aino', 'Back already? The potatoes are not even done.'], ['You', 'I was gone all night. The sky opened. There was a fox.'], ['Aino', 'You were gone for four minutes.'], ['', 'Over the table hangs the himmeli from last Christmas. Nobody has touched it. It is turning, very slowly.']];
function talk(words: Words, last: string, then: () => void, n = 0) {
  if (n >= words.length) return then();
  to('story');
  const [who, what] = words[n];
  page(`${who ? `<h2>${who}</h2>` : ''}<p class="aino">${what}</p><div class="row"><button id="next" data-first>${n === words.length - 1 ? last : 'Next'}</button></div>`);
  $('next').onclick = () => talk(words, last, then, n + 1);
}
let opening: Promise<void> | null = null;
async function out() {
  opening ??= makeSound().then(s => { sound = s; s.mix.volume(save.music, save.sounds); });
  if (save.runs) ready(); else talk(BEFORE, 'Drink', ready);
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
  hold('Press any key to run', touchy ? 'Tap a string when its light reaches the ring' : run.level === EASY ? 'F  Space  J: play a string when its light reaches the ring' : 'D  F  Space  J  K: play a string when its light reaches the ring');
}
async function set() {
  if (performance.now() - since < 250) return; // the key that closed the page is not the one that starts the run
  since = performance.now();
  await opening;
  if (state !== 'ready' || !sound) return;
  await sound.ctx.resume();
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
/** The last steps to the door. Then warm light, and the kitchen. */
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
function result() {
  to('kitchen');
  const part = whole(run), now = add(save, { mushrooms: run.basket, share: part, streak: run.longest, level: run.level });
  const opened = run.level === HARD && !save.hard;
  save.hard ||= run.level >= HARD;
  save.runs++;
  keep();
  page(`<h1>${now === 0 ? 'Your best basket' : 'A full basket'}</h1><p class="big"><b>${run.basket}</b> mushrooms <span class="stars">${shown(part)}</span></p>
    <p>You played <b>${percent(part)}</b> of the music. Longest streak: <b>${run.longest}</b>. Perfectly in time: <b>${percent(run.played ? run.perfect / run.played : 0)}</b>.</p>
    <div class="result">${PLACES.map((p, i) => `<div>${p.name}<br><b>${percent(share(run, i))}</b></div>`).join('')}</div>${opened ? '<p><b>You came home on Hard. Impossible is open now.</b></p>' : ''}${list(now)}${CHOOSE()}
    <div class="row"><button id="go" data-first>Go out again</button>${SETTINGS()}</div>`);
  settings();
}

function hud() {
  $('caps').textContent = String(Math.round(run.basket));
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
      if (PLACES[p].hint) setTimeout(() => { if (state === 'running' && run === here && placeAt(run.at) === p) say('', PLACES[p].hint, 3400); }, 3100);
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
// Every finger plays: the screen is five strings wide.
$('view').addEventListener('pointerdown', e => { if (state === 'ready') void set(); else press(Math.max(0, Math.min(4, Math.floor(e.clientX / innerWidth * 5)))); });

let last = performance.now();
function frame(t: number) {
  const dt = Math.min(0.1, Math.max(0, (t - last) / 1000));
  last = t;
  if (state === 'running') {
    sound!.keepUp(placeAt(run.at) === HIMMELI ? 4 : times(run));
    catchUp();
    if (state === 'running') sound!.mix.rain(view.rain());
    hud();
  }
  if (state === 'arriving') arrive(dt);
  if (state === 'closing') lostWay(dt);
  closeIn(dt);
  const dark = view.draw(run, t / 1000, dt, state === 'running' || (state === 'arriving' && arrived < 2.2), save.soft);
  $('dark').style.opacity = String(state === 'running' || state === 'paused' ? dark : state === 'closing' ? Math.max(0, Math.min(1, (arrived - 1.5) / 1.2)) : 0);
  requestAnimationFrame(frame);
}
kitchen();
requestAnimationFrame(frame);
if (import.meta.env.DEV) Object.assign(window, { peek: () => ({ run, state, save, sound }), press, bot(late = 0) { const t = setInterval(() => { if (state !== 'running') return; const at = sound!.at(); for (let i = run.first; i >= 0 && i < run.notes.length && run.notes[i].t <= at + 0.02; i++) { const n = run.notes[i]; if (!n.done && !n.closed && n.t + late <= at + 0.01) n.lanes.forEach((l, j) => { if (!n.hit[j]) press(l); }); } }, 6); return t; }, record, bake }); // for the test in a real browser
