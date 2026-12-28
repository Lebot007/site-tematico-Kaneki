/* O Banquete: os retratos giram num arco 3D; o ativo abre a ficha como uma pasta.
   Tudo em CSS transform (compositor). O JS só escreve a posição de cada dossiê. */
import { projects } from './data.js';
import { clamp } from './gl.js';

export function initCarousel(fx) {
    const root = document.getElementById('carousel'), stage = document.getElementById('carousel-stage'), dotsBox = document.getElementById('carousel-dots');
    const n = projects.length; let active = 0, drag = 0;

    projects.forEach((p, i) => {
        const el = document.createElement('article');
        el.className = 'dossier'; el.setAttribute('role', 'group'); el.setAttribute('aria-roledescription', 'slide'); el.setAttribute('aria-label', `${i + 1} de ${n}: ${p.title}`);
        el.innerHTML = `<div class="dossier-face"><div class="dossier-img"><img src="${p.img}" alt="" loading="lazy" decoding="async" draggable="false"><div class="scan"></div></div><div class="card-kanji">${p.kanji}</div></div>
            <div class="dossier-sheet"><div class="card-number">${p.num}</div><h4 class="card-title">${p.title}</h4><div class="card-subtitle">${p.subtitle}</div><p class="card-desc">${p.desc}</p><div class="card-tags">${p.tags.map((t) => `<span class="card-tag">${t}</span>`).join('')}</div><div class="card-footer"><span class="card-year">${p.year}</span><button class="card-cta" type="button">Analisar</button></div></div>`;
        stage.append(el);
        const dot = document.createElement('button');
        dot.className = 'carousel-dot'; dot.type = 'button'; dot.setAttribute('aria-label', `Ir para ${p.title}`);
        dot.addEventListener('click', () => go(i)); dotsBox.append(dot);
        el.querySelector('.card-cta').addEventListener('click', () => { el.classList.remove('scanning'); void el.offsetWidth; el.classList.add('scanning'); });
        el.addEventListener('animationend', (e) => { if (e.animationName === 'scan') el.classList.remove('scanning'); });
    });
    const cards = [...stage.children], dots = [...dotsBox.children];

    const isSmall = (cs) => cs.getPropertyValue('--stack').trim() === '1';   // o CSS decide quando a ficha abre para baixo
    function layout() {
        const cs = getComputedStyle(root), small = isSmall(cs), face = cards[0].offsetWidth, sheet = small ? 0 : parseFloat(cs.getPropertyValue('--sheet')), amp = fx.amp;
        cards.forEach((el, i) => {
            let o = (i - active) % n; if (o > n / 2) o -= n; if (o < -n / 2) o += n;
            const on = o === 0, d = o + drag, s = Math.sign(o), a = Math.abs(o), st = el.style;
            let x, z, r;
            if (small) { x = d * face * 0.93; z = -Math.abs(d) * 150 * amp; r = -d * 34 * amp; }
            else {
                x = on ? -sheet / 2 : s * ((face + sheet) / 2 + face * (a === 1 ? 0.40 : 0.92));
                x += drag * 240; z = on ? 0 : -(a * 190) * amp - 20; r = (on ? drag * 16 : -s * (a === 1 ? 46 : 58) + drag * 10) * amp;
            }
            st.setProperty('--x', x.toFixed(1) + 'px'); st.setProperty('--z', z.toFixed(1) + 'px'); st.setProperty('--r', r.toFixed(2) + 'deg');
            st.setProperty('--dim', on ? 0 : a === 1 ? 0.45 : 0.72); st.zIndex = 5 - a;
            el.classList.toggle('active', on); el.setAttribute('aria-hidden', String(!on)); el.inert = false;
            el.querySelector('.dossier-sheet').inert = !on;
        });
        dots.forEach((d, i) => { d.classList.toggle('active', i === active); d.setAttribute('aria-current', String(i === active)); });
    }
    function go(i) { active = (i + n) % n; drag = 0; layout(); }
    const next = () => go(active + 1), prev = () => go(active - 1);
    document.getElementById('carousel-next').addEventListener('click', next);
    document.getElementById('carousel-prev').addEventListener('click', prev);

    let seen = false;
    new IntersectionObserver((es) => { seen = es[0].isIntersecting; }, { threshold: 0.25 }).observe(root);
    document.addEventListener('keydown', (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey || !seen) return;
        if (e.key === 'ArrowRight') next(); else if (e.key === 'ArrowLeft') prev();
    });

    /* arrastar segue o dedo; gesto vertical continua sendo rolagem nativa */
    let g = null;
    root.addEventListener('pointerdown', (e) => { if (e.button || e.target.closest('button')) return; g = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), axis: 0, hit: e.target.closest('.dossier') }; });
    root.addEventListener('pointermove', (e) => {
        if (!g || e.pointerId !== g.id) return;
        const dx = e.clientX - g.x, dy = e.clientY - g.y;
        if (!g.axis) {
            if (Math.hypot(dx, dy) < 9) return;
            g.axis = Math.abs(dx) > Math.abs(dy) ? 1 : 2;
            if (g.axis === 1) { root.classList.add('dragging'); root.setPointerCapture(e.pointerId); }
        }
        if (g.axis === 1) { drag = clamp(dx / clamp(innerWidth * 0.62, 240, 520), -1, 1); layout(); }
    });
    const end = (e) => {
        if (!g || e.pointerId !== g.id) return;
        const { axis, hit } = g, dx = e.clientX - g.x, v = Math.abs(dx) / (performance.now() - g.t); g = null; root.classList.remove('dragging');
        if (e.type === 'pointerup' && !axis && hit) { const i = cards.indexOf(hit); if (i !== active) go(i); return; }
        if (e.type === 'pointerup' && axis === 1 && (Math.abs(dx) > 60 || (v > 0.5 && Math.abs(dx) > 20))) (dx < 0 ? next : prev)(); else { drag = 0; layout(); }
    };
    root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);
    let cool = 0;
    root.addEventListener('wheel', (e) => {
        if (Math.abs(e.deltaX) < 30 || Math.abs(e.deltaX) < Math.abs(e.deltaY) || performance.now() < cool) return;
        cool = performance.now() + 600; (e.deltaX > 0 ? next : prev)();
    }, { passive: true });

    /* inclinação do retrato ativo com o ponteiro */
    root.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const f = cards[active].firstElementChild, r = root.getBoundingClientRect();
        const px = clamp((e.clientX - r.left) / r.width) * 2 - 1, py = clamp((e.clientY - r.top) / r.height) * 2 - 1;
        f.style.setProperty('--ty', (px * 13 * fx.amp).toFixed(2) + 'deg'); f.style.setProperty('--tx', (-py * 9 * fx.amp).toFixed(2) + 'deg');
        f.style.setProperty('--ty-n', px.toFixed(2)); f.style.setProperty('--tx-n', (-py).toFixed(2));
    }, { passive: true });
    root.addEventListener('pointerleave', () => cards.forEach((c) => { for (const k of ['--tx', '--ty', '--tx-n', '--ty-n']) c.firstElementChild.style.removeProperty(k); }));

    let raf = 0; addEventListener('resize', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(layout); }, { passive: true });
    layout();
    return { layout, cards, go };
}
