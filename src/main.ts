// CLI do ARA 867 Mixagem & Masterização.
import { readFileSync, writeFileSync } from "node:fs";
import { demoResultado, demoTexto } from "./demo.ts";
import { graficoSvg } from "./grafico.ts";
import { analisar, textoAnalise } from "./mixagem.ts";
import type { Projeto } from "./mixagem.ts";
import { PORTA_PADRAO, servir } from "./servidor.ts";

const VERSAO = "1.0.0";

function ajuda(): void {
  console.log(`ARA 867 Mixagem & Masterização ${VERSAO} — mesa analógica local

Uso:
  ara867 demo [--json]                 análise do single de demonstração
  ara867 analisar faixas.json [--json] analisa as suas faixas medidas
  ara867 grafico [caminho.svg]         RMS antes/depois de cada faixa
  ara867 serve                         mesa em http://127.0.0.1:${PORTA_PADRAO}
  ara867 --version`);
}

function main(): void {
  const args = process.argv.slice(2);
  const comando = args[0] ?? "demo";
  switch (comando) {
    case "demo":
      if (args.includes("--json")) {
        console.log(JSON.stringify(demoResultado(), null, 2));
      } else {
        process.stdout.write(demoTexto());
      }
      break;
    case "analisar": {
      if (!args[1]) throw new Error("informe o arquivo: ara867 analisar faixas.json");
      const projeto = JSON.parse(readFileSync(args[1], "utf-8")) as Projeto;
      const resultado = analisar(projeto);
      if (args.includes("--json")) {
        console.log(JSON.stringify(resultado, null, 2));
      } else {
        process.stdout.write(textoAnalise(resultado));
      }
      break;
    }
    case "grafico": {
      const caminho = args[1] ?? "assets/grafico.svg";
      writeFileSync(caminho, graficoSvg());
      console.log(`gráfico gravado em ${caminho}`);
      break;
    }
    case "serve":
      servir();
      break;
    case "--version":
    case "-V":
    case "versao":
      console.log(`ara867 ${VERSAO}`);
      break;
    case "--help":
    case "-h":
    case "ajuda":
      ajuda();
      break;
    default:
      throw new Error(`comando desconhecido: "${comando}" (tente --help)`);
  }
}

try {
  main();
} catch (erro) {
  console.error(`erro: ${(erro as Error).message}`);
  process.exit(1);
}
