import assert from "node:assert/strict";
import { test } from "node:test";
import type { AddressInfo } from "node:net";
import { criarServidor } from "../src/servidor.ts";

async function comServidor(fn: (base: string) => Promise<void>): Promise<void> {
  const servidor = criarServidor();
  await new Promise<void>((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  const porta = (servidor.address() as AddressInfo).port;
  try {
    await fn(`http://127.0.0.1:${porta}`);
  } finally {
    servidor.close();
  }
}

test("health, demo e página da mesa", async () => {
  await comServidor(async (base) => {
    const health = await (await fetch(`${base}/api/health`)).json();
    assert.equal(health.agente, "ara867");
    assert.equal(health.porta, 8670);

    const demo = await (await fetch(`${base}/api/demo`)).json();
    assert.equal(demo.faixas.length, 6);
    assert.equal(demo.titulo, "Maré Alta (single)");

    const pagina = await (await fetch(`${base}/`)).text();
    assert.match(pagina, /MESA ANALÓGICA/);
    assert.match(pagina, /fader/);
  });
});

test("POST /api/analisar e erro 400", async () => {
  await comServidor(async (base) => {
    const corpo = {
      titulo: "Teste",
      faixas: [{ nome: "Voz", tipo: "voz", pico_db: -5, rms_db: -19, banda_hz: [90, 12000] }],
    };
    const resposta = await fetch(`${base}/api/analisar`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(corpo),
    });
    assert.equal(resposta.status, 200);
    const dados = await resposta.json();
    assert.equal(dados.ok, true);
    assert.equal(dados.cadeia_master.length, 5);

    const ruim = await fetch(`${base}/api/analisar`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ titulo: "x", faixas: [] }),
    });
    assert.equal(ruim.status, 400);

    const nada = await fetch(`${base}/nada`);
    assert.equal(nada.status, 404);
  });
});
