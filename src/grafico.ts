// grafico.svg determinístico: RMS de cada faixa antes/depois do master,
// com a linha do loudness alvo — como as fitas de uma mesa analógica.
import { demoResultado } from "./demo.ts";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
}

export function graficoSvg(): string {
  const r = demoResultado();
  const larg = 920;
  const alt = 150 + r.faixas.length * 62;
  const x0 = 190;
  const util = larg - x0 - 90;
  // escala: -36 dB na esquerda, 0 dB na direita
  const x = (db: number) => x0 + ((db + 36) / 36) * util;
  const partes: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${larg}" height="${alt}" viewBox="0 0 ${larg} ${alt}">`,
    `<rect width="${larg}" height="${alt}" fill="#2b2622"/>`,
    `<text x="36" y="44" font-family="Georgia,serif" font-size="24" fill="#f3e5c8">ARA 867 · Mixagem &amp; Masterização</text>`,
    `<text x="36" y="70" font-family="Georgia,serif" font-size="14" fill="#c9b18a">“${esc(r.titulo)}” · RMS antes (fita apagada) e depois (fita acesa) · ${r.loudness_antes_lufs} → ${r.loudness_depois_lufs} LUFS</text>`,
  ];
  for (const db of [-30, -24, -18, -12, -6, 0]) {
    partes.push(
      `<line x1="${x(db).toFixed(1)}" y1="92" x2="${x(db).toFixed(1)}" y2="${alt - 44}" stroke="#453b32"/>`,
      `<text x="${x(db).toFixed(1)}" y="${alt - 24}" text-anchor="middle" font-family="monospace" font-size="11" fill="#9a8668">${db} dB</text>`,
    );
  }
  const cores = ["#e0a458", "#b7c26a", "#7fb2c9", "#d97b5a", "#c9a2d9", "#8fd0b2"];
  r.faixas.forEach((f, i) => {
    const y = 104 + i * 62;
    const cor = cores[i % cores.length];
    partes.push(
      `<text x="36" y="${y + 20}" font-family="Georgia,serif" font-size="14" fill="#f3e5c8">${esc(f.nome)}</text>`,
      `<rect x="${x0}" y="${y}" width="${(x(f.rms_db) - x0).toFixed(1)}" height="13" rx="3" fill="#5a4f43"/>`,
      `<rect x="${x0}" y="${y + 19}" width="${(x(f.rms_depois_db) - x0).toFixed(1)}" height="13" rx="3" fill="${cor}"/>`,
      `<text x="${(x(f.rms_depois_db) + 8).toFixed(1)}" y="${y + 30}" font-family="monospace" font-size="12" fill="#e8d9ba">${f.rms_db} → ${f.rms_depois_db} dB</text>`,
    );
  });
  partes.push(
    `<line x1="${x(r.alvo_lufs).toFixed(1)}" y1="92" x2="${x(r.alvo_lufs).toFixed(1)}" y2="${alt - 44}" stroke="#e04f3f" stroke-width="2" stroke-dasharray="6 4"/>`,
    `<text x="${(x(r.alvo_lufs) + 6).toFixed(1)}" y="104" font-family="monospace" font-size="12" fill="#ff9a8a">alvo ${r.alvo_lufs} LUFS</text>`,
    "</svg>",
    "",
  );
  return partes.join("\n");
}
