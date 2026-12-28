<div align="center">

# 喰 LEBOT — Portfólio temático Tokyo Ghoul

![License: MIT](https://img.shields.io/badge/Licença-MIT-red.svg)
![GSAP](https://img.shields.io/badge/GSAP-3.12-green.svg)
![Deploy](https://img.shields.io/badge/Deploy-Vercel-black.svg)

**[▶ Ver no ar: lebot.vercel.app](https://lebot.vercel.app/)**

Portfólio pessoal com a estética de Tokyo Ghoul — entrada que se rasga, kagune 3D
atravessando o nome, centopeia 3D em traço de anime, player de música, flor
higanbana interativa e dossiês dos personagens.

</div>

---

## ✨ Mecânicas

| Mecânica | Descrição |
|---|---|
| **1000-7** | Clique ou segure no contador: a lua vermelha surge, as correntes prendem o Kaneki e uma **centopeia 3D** dá a volta no corpo dele, passando por trás e pela frente |
| **Kagune** | Quatro tentáculos rinkaku em 3D atravessam o nome, projetam sombra nas letras e seguem o ponteiro |
| **Flor higanbana** | Flor 3D: o toque troca a frase (fila embaralhada, sem repetição) e a cor muda conforme o personagem — 22 frases |
| **Dossiês** | 5 personagens num arco 3D; o ativo abre a ficha como uma pasta. Arraste, teclado, setas e rolagem horizontal |
| **Player de música** | 3 faixas com capa, visualizador, seek, volume, prev/next, atalhos (`Space`, `Ctrl+←/→`) e modo recolhido automático ao rolar |
| **Amenizar efeitos** | Botão do site que só reduz a amplitude dos movimentos (`lebot:motion:v3`). Nada é desligado, e as animações não dependem das configurações do aparelho |

## 🎯 Desempenho

- **Motor WebGL2 próprio** (`js/gl.js`), sem Three.js: malhas instanciadas, tubo calculado na placa de vídeo e sombra num mapa pequeno
- **Teto de pixels** por cena: telas 4K e celulares densos não multiplicam o custo
- **Governador de FPS**: se o aparelho não acompanha, cai a resolução do 3D. O vídeo e as animações nunca param
- **Vídeo AV1 1080p** só quando o aparelho o decodifica por hardware; nos demais, H.264 720p
- **Só `transform` e `opacity`** nas animações contínuas; cenas fora da tela não são desenhadas
- **Fontes próprias** recortadas para os caracteres usados e imagens em WebP
- **Todos os aparelhos**: celular em pé e deitado, tablet, notebook, ultrawide e 4K, com áreas seguras do iPhone e alvos de toque de 44px

## 🧱 Stack

HTML/CSS/JS puro em módulos ES (sem build) · WebGL2 · GSAP + ScrollTrigger · Lenis · Vercel

## 📂 Estrutura

```
index.html          — marcação
css/style.css       — estilos
js/main.js          — orquestração, rolagem e botão de efeitos
js/gl.js            — motor WebGL2
js/hero.js          — kagune no nome
js/flower.js        — higanbana
js/ritual.js        — cena do 1000-7 (centopeia, correntes, lua)
js/carousel.js      — dossiês        js/player.js — música
js/video.js         — vídeo de fundo js/data.js   — frases e fichas
fonts/ img/         — fontes (Shippori Mincho e Zen Kaku Gothic New, licença OFL) e retratos
vendor/             — GSAP, ScrollTrigger e Lenis, com versão fixa
*.mp3 / *.mp4 / *   — mídia do site
```

## 🚀 Rodando localmente

É um site estático — qualquer servidor serve:

```bash
npx serve .           # ou
python3 -m http.server
```

## 📄 Licença

Código sob [MIT](LICENSE). Mídias são propriedade do autor.
*Tokyo Ghoul © Sui Ishida / Shueisha — projeto de fã, sem fins comerciais.*
