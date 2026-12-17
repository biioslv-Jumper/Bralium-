// visionBrowser.ts (do visionBrowser.js do Rafa)
// Análise 100% local no navegador (HTML5 Canvas) — sem Ollama, sem download e sem programas externos.
// Instantânea: cores (hex), distribuição vertical, silhueta, simetria e densidade de contornos.
/* eslint-disable */
// @ts-nocheck

function distRGB(r1, g1, b1, r2, g2, b2) {
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

function rgbParaHex(r, g, b) {
  return (
    "#" +
    [r, g, b]
      .map((v) =>
        Math.max(0, Math.min(255, Math.round(v)))
          .toString(16)
          .padStart(2, "0")
      )
      .join("")
  );
}

function rgbParaHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
  }

  return { h, s, l };
}

function nomeDaCor(r, g, b) {
  const { h, s, l } = rgbParaHsl(r, g, b);
  if (l < 0.14) return "preto / sombra profunda";
  if (l > 0.88 && s < 0.25) return "branco / brilho";
  if (s < 0.14) return l < 0.45 ? "cinza escuro" : "cinza claro";
  if (h < 15 || h >= 345) return l < 0.35 ? "vermelho escuro" : "vermelho";
  if (h < 42) return l < 0.4 ? "marrom / laranja escuro" : "laranja";
  if (h < 70) return "amarelo";
  if (h < 160) return l < 0.32 ? "verde escuro" : "verde";
  if (h < 205) {
    if (l > 0.72) return "ciano claro";
    if (l < 0.3) return "azul-petróleo escuro";
    return "ciano / turquesa";
  }
  if (h < 255) {
    if (l > 0.72) return "azul claro";
    if (l < 0.32) return "azul escuro";
    return "azul";
  }
  if (h < 295) return "roxo / violeta";
  return "rosa / magenta";
}

function carregarImagem(origem) {
  return new Promise((resolve, reject) => {
    if (origem instanceof HTMLImageElement) {
      if (origem.complete && origem.naturalWidth > 0) return resolve(origem);
      origem.onload = () => resolve(origem);
      origem.onerror = () => reject(new Error("Falha ao carregar imagem."));
      return;
    }

    const img = new Image();
    let objectUrl = null;

    if (typeof origem === "string") {
      if (!origem.startsWith("data:")) img.crossOrigin = "anonymous";
      img.src = origem;
    } else if (origem instanceof Blob) {
      objectUrl = URL.createObjectURL(origem);
      img.src = objectUrl;
    } else {
      return reject(new Error("Formato de imagem inválido."));
    }

    img.onload = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      reject(new Error("Não foi possível ler o arquivo de imagem."));
    };
  });
}

function paletaDominante(pixels, limite = 5) {
  const buckets = new Map();
  for (const [r, g, b] of pixels) {
    const key = `${Math.floor(r / 32) * 32}-${Math.floor(g / 32) * 32}-${Math.floor(b / 32) * 32}`;
    const item = buckets.get(key) || { count: 0, sr: 0, sg: 0, sb: 0 };
    item.count++;
    item.sr += r;
    item.sg += g;
    item.sb += b;
    buckets.set(key, item);
  }

  const total = Math.max(1, pixels.length);
  return [...buckets.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, limite)
    .map((b) => {
      const r = Math.round(b.sr / b.count);
      const g = Math.round(b.sg / b.count);
      const bl = Math.round(b.sb / b.count);
      return {
        hex: rgbParaHex(r, g, bl),
        nome: nomeDaCor(r, g, bl),
        percentual: Math.round((b.count / total) * 100),
      };
    });
}

export async function analisarImagemNoNavegador(origem: string | Blob | HTMLImageElement): Promise<{ resumoTexto: string; dados: any }> {
  const img = await carregarImagem(origem);

  const maxLado = 160;
  const escala = Math.min(1, maxLado / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * escala));
  const h = Math.max(1, Math.round(img.naturalHeight * escala));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);

  const { data } = ctx.getImageData(0, 0, w, h);
  const totalPixels = w * h;

  const cantos = [0, w - 1, (h - 1) * w, (h - 1) * w + (w - 1)].map((idx) => {
    const i = idx * 4;
    return { r: data[i], g: data[i + 1], b: data[i + 2], a: data[i + 3] };
  });

  const temAlpha = cantos.some((c) => c.a < 128);
  const br = cantos.reduce((s, c) => s + c.r, 0) / 4;
  const bg = cantos.reduce((s, c) => s + c.g, 0) / 4;
  const bb = cantos.reduce((s, c) => s + c.b, 0) / 4;
  let maxDistCantos = 0;
  for (let i = 0; i < cantos.length; i++) {
    for (let j = i + 1; j < cantos.length; j++) {
      maxDistCantos = Math.max(
        maxDistCantos,
        distRGB(cantos[i].r, cantos[i].g, cantos[i].b, cantos[j].r, cantos[j].g, cantos[j].b)
      );
    }
  }
  const fundoUniforme = !temAlpha && maxDistCantos < 42;

  const fg = new Uint8Array(totalPixels);
  const gray = new Float32Array(totalPixels);
  const pixelsFrente = [];
  const faixas = { topo: [], meio: [], base: [] };

  let minX = w, maxX = 0, minY = h, maxY = 0, fgCount = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const i = idx * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
      gray[idx] = 0.299 * r + 0.587 * g + 0.114 * b;

      const ehFundo = a < 128 || (fundoUniforme && distRGB(r, g, b, br, bg, bb) < 38);
      if (!ehFundo) {
        fg[idx] = 1;
        fgCount++;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
        pixelsFrente.push([r, g, b]);

        if (y < h / 3) faixas.topo.push([r, g, b]);
        else if (y < (2 * h) / 3) faixas.meio.push([r, g, b]);
        else faixas.base.push([r, g, b]);
      }
    }
  }

  // Fallback se a imagem ocupar tudo de forma muito parecida com os cantos
  if (fgCount < totalPixels * 0.03) {
    pixelsFrente.length = 0;
    faixas.topo.length = 0;
    faixas.meio.length = 0;
    faixas.base.length = 0;
    fgCount = 0;
    minX = 0; maxX = w - 1; minY = 0; maxY = h - 1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const i = idx * 4;
        if (data[i + 3] < 128) continue;
        fg[idx] = 1;
        fgCount++;
        const rgb = [data[i], data[i + 1], data[i + 2]];
        pixelsFrente.push(rgb);
        if (y < h / 3) faixas.topo.push(rgb);
        else if (y < (2 * h) / 3) faixas.meio.push(rgb);
        else faixas.base.push(rgb);
      }
    }
  }

  // Densidade de contornos/pontas (gradiente Sobel)
  let bordas = 0;
  let verificados = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (!fg[idx]) continue;
      verificados++;
      const gx =
        -gray[idx - w - 1] + gray[idx - w + 1] -
        2 * gray[idx - 1] + 2 * gray[idx + 1] -
        gray[idx + w - 1] + gray[idx + w + 1];
      const gy =
        -gray[idx - w - 1] - 2 * gray[idx - w] - gray[idx - w + 1] +
        gray[idx + w - 1] + 2 * gray[idx + w] + gray[idx + w + 1];
      if (Math.hypot(gx, gy) > 130) bordas++;
    }
  }
  const densidadeBordas = Math.round((bordas / Math.max(1, verificados)) * 100);

  // Simetria horizontal
  let simetricos = 0;
  let pares = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < Math.floor(w / 2); x++) {
      const a = y * w + x;
      const b = y * w + (w - 1 - x);
      pares++;
      if (temAlpha || fundoUniforme) {
        if (fg[a] === fg[b]) simetricos++;
      } else if (Math.abs(gray[a] - gray[b]) < 35) {
        simetricos++;
      }
    }
  }
  const simetriaPct = Math.round((simetricos / Math.max(1, pares)) * 100);

  const paleta = paletaDominante(pixelsFrente, 5);
  const corTopo = paletaDominante(faixas.topo, 1)[0];
  const corMeio = paletaDominante(faixas.meio, 1)[0];
  const corBase = paletaDominante(faixas.base, 1)[0];

  const largSilhueta = Math.round(((maxX - minX + 1) / w) * 100);
  const altSilhueta = Math.round(((maxY - minY + 1) / h) * 100);
  const perfilContorno =
    densidadeBordas >= 28
      ? "muitos traços/pontas definidas e alto detalhamento"
      : densidadeBordas >= 14
      ? "contornos moderados"
      : "superfície mais lisa/suave";

  const resumoTexto = [
    `Análise local da imagem (${img.naturalWidth}x${img.naturalHeight}px, ${temAlpha ? "com fundo transparente" : fundoUniforme ? "com fundo uniforme isolado" : "imagem completa"}):`,
    `- Cores principais: ${paleta.map((c) => `${c.nome} (${c.hex}, ${c.percentual}%)`).join(", ")}.`,
    `- Distribuição vertical: topo ${corTopo ? `${corTopo.nome} (${corTopo.hex})` : "indefinido"}, meio ${corMeio ? `${corMeio.nome} (${corMeio.hex})` : "indefinido"}, base ${corBase ? `${corBase.nome} (${corBase.hex})` : "indefinido"}.`,
    `- Geometria: silhueta ocupa ~${largSilhueta}% da largura e ~${altSilhueta}% da altura; simetria horizontal ~${simetriaPct}%.`,
    `- Contorno/textura: ${densidadeBordas}% de bordas fortes (${perfilContorno}).`,
  ].join("\n");

  return {
    resumoTexto,
    dados: {
      largura: img.naturalWidth,
      altura: img.naturalHeight,
      paleta,
      densidadeBordas,
      simetriaPct,
      silhueta: { larguraPct: largSilhueta, alturaPct: altSilhueta },
    },
  };
}