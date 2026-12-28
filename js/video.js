/* Vídeo de fundo: nunca é pausado pelo site.
   O ganho de desempenho vem do formato: AV1 1080p só quando o aparelho o decodifica
   por hardware; nos demais, H.264 720p, que praticamente todo chip acelera. */
const AV1 = 'video.mp4', H264 = 'video-fallback.mp4';
const play = (v) => { const p = v.play(); if (p) p.catch(() => {}); };

function keepAlive(v) {
    v.muted = true;
    v.addEventListener('pause', () => { if (v.isConnected && !v.ended) play(v); });
    v.addEventListener('ended', () => { v.currentTime = 0; play(v); });
}

async function pick() {
    if (innerWidth < 1000 || !navigator.mediaCapabilities) return H264;
    try {
        const r = await navigator.mediaCapabilities.decodingInfo({
            type: 'file', video: { contentType: 'video/mp4; codecs="av01.0.08M.08"', width: 1920, height: 1080, bitrate: 3423279, framerate: 29 }
        });
        return r.supported && r.smooth && r.powerEfficient ? AV1 : H264;
    } catch { return H264; }
}

export async function initVideo() {
    let v = document.getElementById('bg-video');
    if (!v) return { lighten() {} };
    keepAlive(v);
    let src = await pick();
    v.addEventListener('error', () => { if (src === AV1) { src = H264; v.src = H264; play(v); } });
    v.src = src; play(v);
    /* o navegador pode suspender o vídeo com a aba oculta: na volta ele retoma sozinho */
    document.addEventListener('visibilitychange', () => { if (!document.hidden) play(v); });
    addEventListener('pageshow', () => play(v));

    return {
        get source() { return src; },
        /** Troca para o formato leve sem interromper: o novo só aparece já tocando. */
        lighten() {
            if (src !== AV1) return;
            src = H264;
            const n = v.cloneNode(false), old = v;
            n.removeAttribute('id'); n.classList.add('incoming'); n.src = H264; keepAlive(n);
            old.after(n);
            n.addEventListener('loadedmetadata', () => { n.currentTime = old.currentTime; }, { once: true });
            n.addEventListener('playing', () => {
                n.classList.remove('incoming'); n.id = 'bg-video'; v = n;
                old.remove(); old.removeAttribute('src'); old.load();
            }, { once: true });
            play(n);
        }
    };
}
