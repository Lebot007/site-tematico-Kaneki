/* Player: mesmas faixas, mesma ordem e mesmo volume inicial de sempre. */
import { clamp } from './gl.js';

const playlist = [
    { src: 'musica.mp3', img: 'music1image.webp', name: 'Nuts', artist: 'Lil Peep' },
    { src: 'musica2.mp3', img: 'music2image.webp', name: 'CONSUME', artist: 'Chase Atlantic' },
    { src: 'musica3.mp3', img: 'music3image.webp', name: 'SWIM', artist: 'Chase Atlantic' }
];
const ICON = {
    play: '<path d="M8 5v14l11-7z"/>',
    pause: '<path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z"/>',
    mute: '<path d="M3 9v6h4l5 5V4L7 9H3z"/><path d="M15 9l6 6M21 9l-6 6" fill="none" stroke="currentColor" stroke-width="2"/>',
    low: '<path d="M7 9v6h4l5 5V4l-5 5H7z"/>',
    high: '<path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>'
};
const $ = (id) => document.getElementById(id);
const time = (s) => (!s || isNaN(s) ? '0:00' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`);

export function initPlayer() {
    const audio = $('bg-audio'), box = $('music-player'), bar = $('player-progress-bar'), vol = $('player-volume-slider');
    let track = 0, wanted = false, lastVol = 0.3, seeking = false;

    const paint = () => { $('player-play-icon').innerHTML = audio.paused ? ICON.play : ICON.pause; box.classList.toggle('playing', !audio.paused); };
    const play = () => { wanted = true; const p = audio.play(); if (p) p.catch(() => {}); return p; };
    const pause = () => { wanted = false; audio.pause(); };
    const toggle = () => (audio.paused ? play() : pause());
    function load(i) {
        track = (i + playlist.length) % playlist.length;
        const t = playlist[track];
        $('player-cover').src = t.img; $('player-track-name').textContent = t.name; $('player-track-artist').textContent = t.artist;
        $('player-time-current').textContent = $('player-time-total').textContent = '0:00'; bar.style.setProperty('--v', 0);
        $('audio-source').src = t.src; audio.load();
        if (wanted) play();
    }
    function volume(v) {
        v = clamp(v); audio.volume = v; vol.style.setProperty('--v', v);
        $('player-volume-icon').innerHTML = v === 0 ? ICON.mute : v < 0.5 ? ICON.low : ICON.high;
    }
    volume(0.3);

    /* arrastar: um caminho só para mouse, toque e caneta */
    function slider(el, onMove, onState = () => {}) {
        const at = (e) => { const r = el.getBoundingClientRect(); onMove(clamp((e.clientX - r.left) / r.width)); };
        el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); el.classList.add('dragging'); onState(true); at(e); });
        el.addEventListener('pointermove', (e) => { if (el.classList.contains('dragging')) at(e); });
        for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { el.classList.remove('dragging'); onState(false); });
    }
    slider(bar, (v) => { if (audio.duration) { audio.currentTime = v * audio.duration; bar.style.setProperty('--v', v); } }, (s) => { seeking = s; });
    slider(vol, (v) => { volume(v); if (v > 0) lastVol = v; });

    audio.addEventListener('play', paint); audio.addEventListener('pause', paint);
    audio.addEventListener('ended', () => { wanted = true; load(track + 1); });
    const total = () => { $('player-time-total').textContent = time(audio.duration); };
    audio.addEventListener('loadedmetadata', total); total();   // em conexão rápida o áudio chega antes deste código
    audio.addEventListener('timeupdate', () => {
        if (!audio.duration) return;
        if (!seeking) bar.style.setProperty('--v', audio.currentTime / audio.duration);
        $('player-time-current').textContent = time(audio.currentTime);
    });
    $('player-play').addEventListener('click', toggle);
    $('player-next').addEventListener('click', () => load(track + 1));
    $('player-prev').addEventListener('click', () => load(track - 1));
    let chosen = false;                    // depois que a pessoa escolhe, o site não mexe mais
    $('player-toggle').addEventListener('click', () => { chosen = true; box.classList.toggle('collapsed'); });
    $('player-volume-btn').addEventListener('click', () => { if (audio.volume > 0) { lastVol = audio.volume; volume(0); } else volume(lastVol || 0.3); });
    document.addEventListener('keydown', (e) => {
        if (e.target.closest('button, a, [role="button"], input, textarea') || document.body.classList.contains('gate-closed')) return;
        if (e.code === 'Space') { e.preventDefault(); toggle(); }
        else if (e.key === 'ArrowRight' && e.ctrlKey) load(track + 1);
        else if (e.key === 'ArrowLeft' && e.ctrlKey) load(track - 1);
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && wanted && audio.paused) play(); });
    return { play, compact(on) { if (!chosen) box.classList.toggle('collapsed', on); } };
}
