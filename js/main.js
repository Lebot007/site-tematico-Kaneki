/* Orquestração do site. GSAP, ScrollTrigger e Lenis vêm de /vendor (globais). */
import { quality } from './gl.js';
import { createHero } from './hero.js';
import { createFlower } from './flower.js';
import { initVideo } from './video.js';
import { initPlayer } from './player.js';
import { initCarousel } from './carousel.js';
import { quotes } from './data.js';

const { gsap, ScrollTrigger, Lenis } = window;
gsap.registerPlugin(ScrollTrigger);
const $ = (id) => document.getElementById(id);
const root = document.documentElement, body = document.body;
const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;

/* ---------- intensidade dos efeitos ----------
   As animações NÃO consultam a configuração do sistema (prefers-reduced-motion).
   Quem decide é o botão do site: `amp` vai de 1 (completo) a 0.35 (ameno) e só
   diminui amplitude. Nenhum elemento é desligado. */
const KEY = 'lebot:motion:v3', fx = { amp: 1, soft: false };
function setMotion(soft) {
    fx.soft = soft; gsap.to(fx, { amp: soft ? 0.35 : 1, duration: 0.8, ease: 'power2.out', onUpdate: () => carousel?.layout() });
    root.dataset.motion = soft ? 'soft' : 'full';
    $('motion-toggle').setAttribute('aria-pressed', String(soft));
    $('motion-label').textContent = soft ? 'Efeitos completos' : 'Amenizar efeitos';
}
let toastTimer = 0;
$('motion-toggle').addEventListener('click', () => {
    setMotion(!fx.soft);
    try { localStorage.setItem(KEY, fx.soft ? 'soft' : 'full'); } catch {}
    const t = $('motion-toast');
    t.textContent = fx.soft ? 'Movimento reduzido · salvo neste navegador' : 'Movimento completo · salvo neste navegador';
    t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
});
let saved = null; try { saved = localStorage.getItem(KEY); } catch {}
let carousel = null;
if (saved === 'soft') { setMotion(true); fx.amp = 0.35; }

/* ---------- peças ---------- */
const player = initPlayer();
carousel = initCarousel(fx);
let video = { lighten() {} }; initVideo().then((v) => { video = v; });

/* ---------- rolagem ---------- */
let lenis = null;
gsap.ticker.lagSmoothing(500, 33);
try {
    /* respectReducedMotion: false => a inércia não some quando o Windows está sem animações */
    lenis = new Lenis({ duration: 1.1, smoothWheel: true, respectReducedMotion: false });
    lenis.on('scroll', ScrollTrigger.update); lenis.stop();
} catch (e) { console.warn('[scroll] usando rolagem nativa', e); }

/* ---------- topo ---------- */
const heroEl = $('hero');
let hero = null;
(document.fonts?.load ? Promise.race([document.fonts.load('800 100px Shippori', 'Lebot'), new Promise((r) => setTimeout(r, 3000))]) : Promise.resolve()).catch(() => {}).then(() => {
    hero = createHero($('hero-gl'), $('hero-name'), fx);
    if (hero?.stage.ok) heroEl.classList.add('gl');
    $('hero-gl').addEventListener('gl:fail', () => heroEl.classList.remove('gl'));
    $('hero-gl').addEventListener('gl:ready', () => heroEl.classList.add('gl'));
    if (entered) growKagune();
    ScrollTrigger.refresh();
});
const growKagune = () => hero && gsap.fromTo(hero.state, { grow: 0 }, { grow: 1, duration: fx.soft ? 3 : 2.3, ease: 'power3.out' });

gsap.to('#video-overlay', { opacity: 0.8, ease: 'none', scrollTrigger: { trigger: heroEl, start: 'top top', end: 'bottom 20%', scrub: 0.4 } });
gsap.to('.kanji-bg', { y: () => innerHeight * 0.28, ease: 'none', scrollTrigger: { trigger: heroEl, start: 'top top', end: 'bottom top', scrub: 0.4, invalidateOnRefresh: true } });
ScrollTrigger.create({ trigger: heroEl, start: 'top top', end: 'bottom top', onUpdate: (s) => { if (hero) hero.state.scroll = s.progress; } });
/* fora do topo o player se recolhe para não cobrir o conteúdo */
const leftHero = (past) => { player.compact(past); body.classList.toggle('scrolled', past); };
ScrollTrigger.create({ trigger: heroEl, start: 'top top', end: 'bottom 62%', onLeave: () => leftHero(true), onEnterBack: () => leftHero(false) });
gsap.fromTo('#scroll-progress', { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.15 } });

/* ---------- títulos cortados ---------- */
document.querySelectorAll('.cut').forEach((h) => {
    const text = h.textContent; h.setAttribute('aria-label', text); h.textContent = '';
    for (const c of ['a', 'b']) { const s = document.createElement('span'); s.className = 'cut-half ' + c; s.setAttribute('aria-hidden', 'true'); s.textContent = text; h.append(s); }
    const b = document.createElement('i'); b.className = 'cut-blade'; h.append(b);
    h.classList.add('waiting');
    ScrollTrigger.create({ trigger: h, start: 'bottom 98%', once: true, onEnter: () => { h.classList.add('done'); setTimeout(() => h.classList.remove('waiting'), 330); } });
});

/* ---------- entrada nas seções: cada uma tem o seu gesto ---------- */
/* a ficha espera o retrato chegar: antes ela ficava na tela sozinha */
$('carousel').classList.add('waiting');
ScrollTrigger.create({ trigger: '#carousel', start: 'top 72%', once: true, onEnter: () => $('carousel').classList.remove('waiting') });
carousel.cards.forEach((c, i) => {
    /* os arquivos são distribuídos como cartas sobre a mesa. A transição do ponteiro fica de fora
       até o clearProps: ligada, ela recomeça a cada quadro e atrasa o que o GSAP escreve */
    c.firstElementChild.style.transition = 'none';
    gsap.from(c.firstElementChild, { yPercent: 70, rotationZ: (i - 2) * 9, z: 500, autoAlpha: 0, duration: 1.1, ease: 'expo.out', delay: [0, 0.12, 0.3, 0.36, 0.18][i], clearProps: 'all', scrollTrigger: { trigger: '#carousel', start: 'top 72%', once: true } });
});
/* cada conexão abre no instante em que encosta na tela; as que chegam juntas saem em cascata */
const rowsIn = new IntersectionObserver((es) => es.filter((e) => e.isIntersecting).forEach(({ target: r }, i) => {
    rowsIn.unobserve(r); r.style.setProperty('--i', i); r.classList.replace('waiting', 'done');
}));
document.querySelectorAll('.link-row').forEach((r) => { r.classList.add('waiting'); rowsIn.observe(r); });
document.querySelectorAll('.link-label').forEach((l) => {
    const text = l.textContent; l.textContent = '';
    const sr = document.createElement('span'); sr.className = 'sr-only'; sr.textContent = text; l.append(sr);
    [...text].forEach((c, i) => { const s = document.createElement('span'); s.className = 'ch'; s.dataset.c = c; s.style.setProperty('--c', i); s.textContent = c; s.setAttribute('aria-hidden', 'true'); l.append(s); });
});

/* ---------- A Máscara: flor e frases ---------- */
const flower = createFlower($('flower-gl'), fx), flowerEl = $('higanbana-flower'), textEl = $('quote-text'), authorEl = $('quote-author');
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
let queue = [], busy = false;
function pick() {
    if (!queue.length) { queue = [...quotes]; for (let i = queue.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [queue[i], queue[j]] = [queue[j], queue[i]]; } }
    return queue.shift();
}
function setQuote(q) {
    textEl.textContent = '';
    q.quote.split(' ').forEach((w, i) => { if (i) textEl.append(' '); const s = document.createElement('span'); s.className = 'w'; s.textContent = w; textEl.append(s); });
    authorEl.textContent = q.character; root.style.setProperty('--accent', q.color);
}
const inkIn = () => gsap.fromTo([...textEl.children, authorEl], { autoAlpha: 0, y: 22 * fx.amp, rotationX: -50 * fx.amp, transformPerspective: 500 }, { autoAlpha: 1, y: 0, rotationX: 0, duration: 0.75, ease: 'power3.out', stagger: Math.min(0.045, 0.9 / textEl.children.length) });
function change() {
    if (busy) return; busy = true;
    const q = pick(), c = rgb(q.color);
    gsap.to([textEl, authorEl], { autoAlpha: 0, duration: 0.3, ease: 'power2.in', onComplete: () => { setQuote(q); gsap.set([textEl, authorEl], { autoAlpha: 1 }); inkIn(); } });
    if (flower) {
        const s = flower.state, tl = gsap.timeline({ onComplete: () => { busy = false; } });
        tl.to(s, { bloom: fx.soft ? 0.72 : 0.12, duration: 0.42, ease: 'power3.in' }, 0)
          .to(s, { spin: 7 * fx.amp, duration: 0.42, ease: 'power2.in' }, 0)
          .to(s.color, { 0: c[0], 1: c[1], 2: c[2], duration: 0.3 }, 0.28)
          .to(s, { bloom: 1, duration: 1.25, ease: fx.soft ? 'power2.out' : 'elastic.out(1,.62)' }, 0.44)
          .to(s, { spin: 0, duration: 1.5, ease: 'power3.out' }, 0.44);
        setTimeout(() => { busy = false; }, 900);
    } else setTimeout(() => { busy = false; }, 700);
    gsap.fromTo('#flower-glow', { scale: 0.7, opacity: 0.5 }, { scale: 1, opacity: 0.24, duration: 1.2, ease: 'power3.out', delay: 0.35 });
    navigator.vibrate?.(15);
}
const first = pick(); setQuote(first); if (flower) flower.state.color = rgb(first.color);
gsap.set([...textEl.children, authorEl], { autoAlpha: 0 });
ScrollTrigger.create({ trigger: '#quote-container', start: 'top 82%', once: true, onEnter: inkIn });
if (flower) gsap.to(flower.state, { bloom: 1, ease: 'none', scrollTrigger: { trigger: flowerEl, start: 'top 88%', end: 'center 52%', scrub: 0.8, once: true } });
flowerEl.addEventListener('click', change);
flowerEl.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); change(); } });

/* ---------- ponteiro ---------- */
if (mouse) {
    const x = gsap.quickTo('#cursor', 'x', { duration: 0.18, ease: 'power3' }), y = gsap.quickTo('#cursor', 'y', { duration: 0.18, ease: 'power3' });
    addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        body.classList.add('has-cursor'); x(e.clientX); y(e.clientY);
        $('cursor').classList.toggle('hover', !!e.target.closest?.('a, button, [role="button"], .slider, .dossier-face'));
        if (hero) { hero.ptr.x = e.clientX / innerWidth * 2 - 1; hero.ptr.y = 1 - e.clientY / innerHeight * 2; }
        if (flower?.stage.visible) { const r = flowerEl.getBoundingClientRect(); flower.state.tx = Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1)); flower.state.ty = Math.max(-1, Math.min(1, (e.clientY - r.top) / r.height * 2 - 1)); }
    }, { passive: true });
}

/* ---------- Discord ---------- */
const discord = $('discord-card'); let copiedTimer = 0;
async function copy() {
    const name = discord.dataset.username;
    try { await navigator.clipboard.writeText(name); } catch {
        const ta = document.createElement('textarea'); ta.value = name; body.append(ta); ta.select(); document.execCommand('copy'); ta.remove();
    }
    discord.classList.add('copied'); navigator.vibrate?.(30); clearTimeout(copiedTimer); copiedTimer = setTimeout(() => discord.classList.remove('copied'), 1500);
}
discord.addEventListener('click', copy);
discord.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); copy(); } });

/* ---------- ritual do 1000-7 ---------- */
const cv = $('centipede-canvas'), figure = $('kaneki-img'), glitchEl = $('glitch-overlay');
let ritual = null, loading = null, playing = false;
const loadRitual = () => (loading ??= Promise.all([import('./ritual.js'), figure.decode().catch(() => {})]).then(([m]) => m.createRitual(cv, figure, fx)).then((r) => { ritual = r; return r; }).catch((e) => { console.warn('[ritual]', e); return null; }));
const glitch = () => { glitchEl.classList.remove('active'); void glitchEl.offsetWidth; glitchEl.classList.add('active'); };
async function trigger() {
    if (playing) return; playing = true;
    navigator.vibrate?.([50, 100, 50]);
    $('darken-overlay').classList.add('active'); body.classList.add('in-ritual'); glitch();
    await loadRitual();
    const done = () => { cv.classList.remove('active'); playing = false; };
    if (ritual?.start(done)) { cv.classList.add('active'); gsap.delayedCall(3.1, glitch); gsap.delayedCall(6.35, glitch); gsap.delayedCall(6.9, () => { $('darken-overlay').classList.remove('active'); body.classList.remove('in-ritual'); }); }
    else { /* sem WebGL2: a cena continua existindo com a imagem */
        $('kaneki-container').classList.add('active');
        setTimeout(() => { $('kaneki-container').classList.remove('active'); $('darken-overlay').classList.remove('active'); body.classList.remove('in-ritual'); glitch(); playing = false; }, 5500);
    }
}
$('rize-count').addEventListener('click', trigger);
$('rize-count').addEventListener('contextmenu', (e) => e.preventDefault());
let hold = 0;
$('rize-count').addEventListener('touchstart', () => { hold = setTimeout(trigger, 450); }, { passive: true });
for (const n of ['touchend', 'touchcancel', 'touchmove']) $('rize-count').addEventListener(n, () => clearTimeout(hold), { passive: true });

/* ---------- entrada ---------- */
const gate = $('entry-overlay'); let entered = false;
function enter() {
    if (entered) return; entered = true;
    player.play();
    const tl = gsap.timeline({ onComplete: () => gate.remove() });
    if (fx.soft) tl.to(gate, { autoAlpha: 0, duration: 0.8, ease: 'power2.inOut' });
    else tl.set('.gate-blade', { opacity: 1 })
        .fromTo('.gate-blade', { scaleX: 0 }, { scaleX: 1, duration: 0.22, ease: 'power4.in' })
        .to('.gate-text', { autoAlpha: 0, scale: 1.12, duration: 0.18 }, '-=.04').to('.gate-blade', { autoAlpha: 0, duration: 0.25 }, '<')
        .to('.gate-a', { xPercent: -7, yPercent: -76, rotation: -7, duration: 1.15, ease: 'expo.inOut' }, '<')
        .to('.gate-b', { xPercent: 7, yPercent: 76, rotation: -7, duration: 1.15, ease: 'expo.inOut' }, '<');
    gsap.delayedCall(fx.soft ? 0.3 : 0.75, () => { body.classList.remove('gate-closed'); lenis?.start(); growKagune(); ScrollTrigger.refresh(); });
    /* aquece a cena do 1000-7 quando o navegador estiver ocioso */
    setTimeout(() => (window.requestIdleCallback || setTimeout)(() => loadRitual().then((r) => r?.warm())), 3500);
}
gate.addEventListener('click', enter);
gate.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); enter(); } });

/* ---------- laço único + governador de qualidade ----------
   Se o aparelho não acompanha, cai a resolução do 3D e o vídeo passa para o
   formato leve. O vídeo não para e nenhuma animação é removida. */
let ms = 0, frames = 0;
gsap.ticker.add((time, delta) => {
    const dt = Math.min(delta, 50) / 1000;
    lenis?.raf(time * 1000);
    if (!ritual?.running) { hero?.frame(dt); flower?.frame(dt); }
    ritual?.frame(dt);
    if (document.hidden || delta > 250 || !entered) { ms = frames = 0; return; }
    ms += delta; frames++;
    if (ms < 2500) return;
    const fps = frames * 1000 / ms; ms = frames = 0;
    if (fps < 48 && quality.scale > 0.5) { quality.scale = Math.max(0.5, quality.scale - 0.17); if (fps < 40) video.lighten(); }
});
const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('out-of-view', !e.isIntersecting)));
document.querySelectorAll('.hero, .mask, .feast').forEach((s) => io.observe(s));
addEventListener('load', () => ScrollTrigger.refresh(), { once: true });

window.__lebot = { fx, quality, get video() { return video.source; }, get ritual() { return ritual; }, loadRitual, get hero() { return hero; }, flower, trigger };
