import assert from "node:assert/strict";
import { test } from "node:test";
import { PROJETO_DEMO, demoResultado, demoTexto } from "../src/demo.ts";
import { graficoSvg } from "../src/grafico.ts";
import { analisar, loudnessEstimado, validar } from "../src/mixagem.ts";
import type { Projeto } from "../src/mixagem.ts";

test("demo: seis faixas rumo ao alvo de -14 LUFS", () => {
  const r = demoResultado();
  assert.equal(r.faixas.length, 6);
  assert.equal(r.alvo_lufs, -14);
  assert.ok(r.loudness_antes_lufs < -14, `antes ${r.loudness_antes_lufs}`);
  assert.ok(r.loudness_depois_lufs > r.loudness_antes_lufs);
  assert.ok(Math.abs(r.loudness_depois_lufs - -14) < 1.5, `depois ${r.loudness_depois_lufs}`);
  assert.equal(r.faixa_dominante, "Voz principal");
});

test("nenhuma faixa passa do teto depois do master", () => {
  const r = demoResultado();
  for (const f of r.faixas) {
    assert.ok(f.pico_depois_db <= r.teto_dbtp, `${f.nome} ${f.pico_depois_db}`);
    assert.ok(f.rms_depois_db > f.rms_db, f.nome);
  }
});

test("loudness soma energia: duas faixas iguais sobem ~3 dB", () => {
  const uma = [{ nome: "a", tipo: "voz", pico_db: -6, rms_db: -20, banda_hz: [90, 9000] as [number, number] }];
  const duas = [...uma, { ...uma[0], nome: "b" }];
  const diferenca = loudnessEstimado(duas) - loudnessEstimado(uma);
  assert.ok(Math.abs(diferenca - 3.01) < 0.05, `diferença ${diferenca}`);
});

test("fader (ganho_db) entra na conta", () => {
  const projeto: Projeto = {
    titulo: "Teste",
    faixas: [{ nome: "Voz", tipo: "voz", pico_db: -10, rms_db: -24, banda_hz: [90, 12000], ganho_db: 6 }],
  };
  const r = analisar(projeto);
  assert.equal(r.faixas[0].pico_db, -4);
  assert.equal(r.faixas[0].rms_db, -18);
});

test("estados: clipando, quente, baixa e ok", () => {
  const projeto: Projeto = {
    titulo: "Estados",
    faixas: [
      { nome: "Estourada", tipo: "bateria", pico_db: -0.2, rms_db: -12, banda_hz: [100, 9000] },
      { nome: "Quente", tipo: "baixo", pico_db: -2, rms_db: -16, banda_hz: [35, 800] },
      { nome: "Sumida", tipo: "efeito", pico_db: -20, rms_db: -38, banda_hz: [200, 8000] },
      { nome: "Boa", tipo: "voz", pico_db: -6, rms_db: -20, banda_hz: [90, 12000] },
    ],
  };
  const estados = Object.fromEntries(analisar(projeto).faixas.map((f) => [f.nome, f.estado]));
  assert.deepEqual(estados, { Estourada: "clipando", Quente: "quente", Sumida: "baixa", Boa: "ok" });
});

test("mascaramento detecta bandas sobrepostas audíveis", () => {
  const r = demoResultado();
  assert.ok(r.mascaramentos.length > 0);
  const par = r.mascaramentos.find(
    (m) => m.faixas.includes("Voz principal") && m.faixas.includes("Guitarra base"),
  );
  assert.ok(par, JSON.stringify(r.mascaramentos.map((m) => m.faixas)));
  assert.ok(par.centro_hz > 100 && par.centro_hz < 7000);
  assert.match(par.sugestao, /corte de 2,5 dB/);
});

test("cadeia de master tem ganho, EQ, compressor, limitador e dither", () => {
  const r = demoResultado();
  assert.equal(r.cadeia_master.length, 5);
  assert.match(r.cadeia_master[0], /Ganho de entrada/);
  assert.match(r.cadeia_master[3], /Limitador de teto em -1 dBTP/);
  assert.ok(r.recomendacoes.length > 0);
});

test("validação rejeita medidas impossíveis", () => {
  assert.throws(() => validar({ titulo: "", faixas: PROJETO_DEMO.faixas }));
  assert.throws(() => validar({ titulo: "x", faixas: [] }));
  assert.throws(() =>
    validar({ titulo: "x", faixas: [{ nome: "a", tipo: "voz", pico_db: -10, rms_db: -5, banda_hz: [90, 9000] }] }),
  );
  assert.throws(() =>
    validar({ titulo: "x", faixas: [{ nome: "a", tipo: "voz", pico_db: -6, rms_db: -20, banda_hz: [9000, 90] }] }),
  );
  assert.throws(() => analisar({ titulo: "x", alvo_lufs: -3, faixas: PROJETO_DEMO.faixas }));
});

test("demo e gráfico determinísticos", () => {
  assert.equal(demoTexto(), demoTexto());
  assert.equal(graficoSvg(), graficoSvg());
  assert.match(demoTexto(), /Maré Alta/);
  assert.match(graficoSvg(), /alvo -14 LUFS/);
});
