// Servidor local em 127.0.0.1:8670 — a mesa analógica. Sem log de acesso.
import { createServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { PROJETO_DEMO, demoResultado } from "./demo.ts";
import { analisar } from "./mixagem.ts";
import type { Projeto } from "./mixagem.ts";
import { PAGINA_HTML } from "./pagina.ts";

export const PORTA_PADRAO = 8670;
const LIMITE_CORPO = 512 * 1024;

function responderJson(res: ServerResponse, status: number, dados: unknown): void {
  const corpo = JSON.stringify(dados);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(corpo),
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  res.end(corpo);
}

async function lerJson(req: IncomingMessage): Promise<unknown> {
  const pedacos: Buffer[] = [];
  let total = 0;
  for await (const pedaco of req) {
    const buffer = pedaco as Buffer;
    total += buffer.length;
    if (total > LIMITE_CORPO) throw new Error("corpo da requisição grande demais");
    pedacos.push(buffer);
  }
  return JSON.parse(Buffer.concat(pedacos).toString("utf-8"));
}

export function criarServidor(): Server {
  return createServer((req, res) => {
    void tratar(req, res).catch((erro: Error) => {
      responderJson(res, 400, { ok: false, erro: erro.message });
    });
  });
}

async function tratar(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const rota = (req.url ?? "/").split("?")[0];
  if (req.method === "GET" && rota === "/") {
    res.writeHead(200, {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    });
    res.end(PAGINA_HTML);
    return;
  }
  if (req.method === "GET" && rota === "/api/health") {
    responderJson(res, 200, { ok: true, agente: "ara867", porta: PORTA_PADRAO, versao: "1.0.0" });
    return;
  }
  if (req.method === "GET" && rota === "/api/demo") {
    responderJson(res, 200, demoResultado());
    return;
  }
  if (req.method === "GET" && rota === "/api/demo-projeto") {
    responderJson(res, 200, PROJETO_DEMO);
    return;
  }
  if (req.method === "POST" && rota === "/api/analisar") {
    const projeto = (await lerJson(req)) as Projeto;
    responderJson(res, 200, analisar(projeto));
    return;
  }
  responderJson(res, 404, { ok: false, erro: "rota não encontrada" });
}

export function servir(porta = PORTA_PADRAO): Server {
  const servidor = criarServidor();
  servidor.listen(porta, "127.0.0.1", () => {
    console.log(`ARA 867 Mixagem & Masterização em http://127.0.0.1:${porta} (Ctrl+C para parar)`);
  });
  return servidor;
}
