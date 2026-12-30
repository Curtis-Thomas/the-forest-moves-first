import { CLOUD, HIMMELI, PLACES, STARS, STARTS, STREAKS, placeAt } from '../core/balance.ts';
import { add, readSave } from '../core/save.ts';
import { advance, newRun, share, side, stars, times, whole, type Run } from '../core/run.ts';
import { bake, makeSound, record } from './sound.ts';
import { makeView } from './view.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const query = new URLSearchParams(location.search), asked = Number(query.get('seed')), from = import.meta.env.DEV ? Number(query.get('place') ?? 0) : 0;
const KEEP = 'the-forest-moves-first';
const stored = () => { try { return localStorage.getItem(KEEP); } catch { return null; } };
const save = readSave(stored());
const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify(save)); } catch { /* a private window: it lasts until the page is closed */ } };
if (matchMedia('(prefers-reduced-motion: reduce)').matches && !stored()) save.soft = true;

const view = makeView($<HTMLCanvasElement>('view'));
type State = 'kitchen' | 'story' | 'ready' | 'running' | 'paused' | 'arriving';
let state: State = 'kitchen', run: Run = fresh(), sound: Awaited<ReturnType<typeof makeSound>> | null = null, since = 0;

function fresh() { return newRun(asked > 0 ? asked : 1 + Math.floor(Math.random() * 999999), from); }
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

function settings() {
  for (const k of ['music', 'sounds'] as const) $<HTMLInputElement>(k).oninput = e => { save[k] = Number((e.target as HTMLInputElement).value); sound?.mix.volume(save.music, save.sounds); keep(); };
  $<HTMLInputElement>('soft').onchange = e => { save.soft = (e.target as HTMLInputElement).checked; keep(); };
  $('go').onclick = () => void out();
}
const SETTINGS = () => `<label>Music <input type="range" id="music" min="0" max="1" step="0.05" value="${save.music}"></label>
  <label>Sounds <input type="range" id="sounds" min="0" max="1" step="0.05" value="${save.sounds}"></label>
  <label><input type="checkbox" id="soft" ${save.soft ? 'checked' : ''}> Softer light</label>`;
const list = (now = -1) => save.best.length ? `<h2>Best baskets</h2><ol class="best">${save.best.map((b, i) => `<li ${i === now ? 'class="now"' : ''}><b>${b.mushrooms}</b><span class="stars">${shown(b.share)}</span><span>${percent(b.share)} found</span><span>streak ${b.streak}</span></li>`).join('')}</ol>` : '';
function kitchen() {
  to('kitchen');
  quiet();
  page(`<h1>The Forest Moves First</h1><p>Supper needs mushrooms. The wood is just behind the house.</p>${list()}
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
  hold('Press any key to run', save.runs ? '' : 'Left and right change your lane. Move on the clap.');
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
  run.from = run.lane = 2;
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
function result() {
  to('kitchen');
  const part = whole(run), now = add(save, { mushrooms: run.basket, share: part, streak: run.longest });
  save.runs++;
  keep();
  page(`<h1>${now === 0 ? 'Your best basket' : 'A full basket'}</h1><p class="big"><b>${run.basket}</b> mushrooms <span class="stars">${shown(part)}</span></p>
    <p>You found <b>${percent(part)}</b> of them. Longest streak: <b>${run.longest}</b>. Moves on the beat: <b>${percent(run.needed ? run.onClap / run.needed : 0)}</b>.</p>
    <div class="result">${PLACES.map((p, i) => `<div>${p.name}<br><b>${percent(share(run, i))}</b></div>`).join('')}</div>${list(now)}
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
const bump = (id: string) => $(id).animate([{ transform: 'scale(1.35)' }, { transform: 'none' }], { duration: 260 });

function catchUp() {
  if (state !== 'running') return;
  const was = times(run);
  for (const e of advance(run, sound!.at())) {
    const m = sound!.mix;
    if (e.kind === 'mushroom') { m.pick(e.row, !!e.between, run.lane, times(run)); view.pick(run, e.row); if (placeAt(e.row) !== HIMMELI) float(`+${e.count}`); bump('basket'); } // nothing in front of the open sky
    if ((e.kind === 'missed' || e.kind === 'stumble') && (e.count ?? 0) >= STREAKS[0]) { m.lost(); float('Streak over', true); }
    if (e.kind === 'stumble') { m.stumble(); view.stumble(); }
    if (e.kind === 'jacket') { m.jacket(); say('Jacket inside out!', 'The forest lets go of you', 2200); }
    if (e.kind === 'place') {
      const p = placeAt(e.row), here = run;
      if (p !== HIMMELI) say(PLACES[p].name, PLACES[p].line, 3200);
      if (PLACES[p].hint) setTimeout(() => { if (state === 'running' && run === here && placeAt(run.at) === p) say('', PLACES[p].hint, 3000); }, 3300);
    }
    if (e.kind === 'home') { hud(); return end(); }
  }
  if (times(run) > was) { sound!.mix.rise(run.crossed); if (placeAt(run.at) !== HIMMELI) float(`x${times(run)}`, true); bump('times'); }
}
function press(what: 'left' | 'right') {
  if (state === 'ready') return void set();
  catchUp();
  if (state !== 'running') return;
  const timing = side(run, what === 'left' ? -1 : 1);
  if (timing === 'perfect' || timing === 'good') { view.clap(); float(timing === 'perfect' ? 'Perfect!' : 'Good', true); }
}
const KEYS: Record<string, 'left' | 'right'> = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || ['Tab', 'Shift'].includes(e.key)) return;
  if (state === 'ready' || state === 'running') {
    if (e.code in KEYS || e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Escape') { if (state === 'ready') kitchen(); else pause(); }
    else if (state === 'ready') void set();
    else if (e.code in KEYS) press(KEYS[e.code]);
    else if (e.code === 'KeyP') pause();
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
let touch: { x: number } | null = null;
$('view').addEventListener('pointerdown', e => { if (state === 'ready') void set(); else touch = { x: e.clientX }; });
$('view').addEventListener('pointermove', e => {
  if (!touch) return;
  const dx = e.clientX - touch.x;
  if (Math.abs(dx) < 24) return;
  touch = null;
  press(dx > 0 ? 'right' : 'left');
});
addEventListener('pointerup', e => { if (touch) press(e.clientX < innerWidth / 2 ? 'left' : 'right'); touch = null; });

let last = performance.now();
function frame(t: number) {
  const dt = Math.min(0.1, Math.max(0, (t - last) / 1000));
  last = t;
  if (state === 'running') {
    sound!.keepUp(times(run));
    catchUp();
    if (state === 'running') sound!.mix.rain(view.rain());
    hud();
  }
  if (state === 'arriving') arrive(dt);
  const dark = view.draw(run, t / 1000, dt, state === 'running' || (state === 'arriving' && arrived < 2.2), save.soft);
  $('dark').style.opacity = String(state === 'running' || state === 'paused' ? dark : 0);
  requestAnimationFrame(frame);
}
kitchen();
requestAnimationFrame(frame);
if (import.meta.env.DEV) Object.assign(window, { peek: () => ({ run, state, save, sound }), press, record, bake }); // for the test in a real browser
