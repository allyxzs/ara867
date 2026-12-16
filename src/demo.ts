// Demo determinística (referência 2026-12-16): o single fictício
// "Maré Alta" com seis faixas medidas.
import { analisar, textoAnalise } from "./mixagem.ts";
import type { Projeto, Resultado } from "./mixagem.ts";

export const PROJETO_DEMO: Projeto = {
  titulo: "Maré Alta (single)",
  alvo_lufs: -14,
  teto_dbtp: -1,
  faixas: [
    { nome: "Voz principal", tipo: "voz", pico_db: -8.5, rms_db: -23, banda_hz: [90, 12000] },
    { nome: "Bumbo", tipo: "bumbo", pico_db: -7.8, rms_db: -25, banda_hz: [40, 4000] },
    { nome: "Caixa e hats", tipo: "bateria", pico_db: -9.2, rms_db: -27, banda_hz: [150, 14000] },
    { nome: "Baixo", tipo: "baixo", pico_db: -8.9, rms_db: -24, banda_hz: [35, 900] },
    { nome: "Guitarra base", tipo: "guitarra", pico_db: -11.0, rms_db: -28, banda_hz: [100, 7000] },
    { nome: "Teclado pad", tipo: "teclado", pico_db: -13.5, rms_db: -31, banda_hz: [120, 9000] },
  ],
};

export function demoResultado(): Resultado {
  return analisar(PROJETO_DEMO);
}

export function demoTexto(): string {
  const r = demoResultado();
  return (
    "ARA 867 Mixagem & Masterização — demo determinística (referência 2026-12-16)\n" +
    `Mesa analógica local: ${r.faixas.length} faixas, loudness ${r.loudness_antes_lufs} → ${r.loudness_depois_lufs} LUFS.\n\n` +
    textoAnalise(r)
  );
}
