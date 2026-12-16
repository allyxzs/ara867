# ARA 867 · Mixagem & Masterização

![demo](assets/demo.gif)

<img src="assets/logo.svg" width="96" align="left" alt="logo do ARA 867">

**O som final polido, decidido na mesa.** Você traz as medidas das faixas
(pico, RMS e banda de frequência de cada uma); a mesa estima o **loudness
antes e depois**, aponta **mascaramento** entre faixas, sugere **EQ por
tipo** e monta a **cadeia de master** até o alvo — padrão −14 LUFS com teto
de −1 dBTP. Tudo local, sem nuvem, sem dependências.

<br clear="left">

![mesa analógica com faders e VU meters](assets/print.png)

> **Ressalva honesta:** o loudness aqui é uma **estimativa simplificada**
> (soma de energia das faixas, sem K-weighting nem gating de verdade).
> Serve para decidir o rumo da mix e comparar cenários; o número oficial
> continua sendo o do medidor da sua DAW.

## O que faz

- **Análise por faixa**: headroom até o teto, crista (pico − RMS) e estado
  (`clipando`, `quente`, `ok`, `baixa`), com pico/RMS antes e depois do master.
- **EQ sugerida por tipo** — voz, bumbo, bateria, baixo, guitarra, teclado,
  synth, cordas, sopro e efeito têm receitas próprias de passa-altas,
  cortes e presença.
- **Mascaramento**: pares de faixas com bandas sobrepostas e níveis
  parecidos, ordenados pela força, com o corte sugerido (frequência central
  da sobreposição, −2,5 dB, Q 1,2) na faixa mais baixa do par.
- **Loudness estimado e ganho de master**: quanto falta para o alvo, quanto
  o limitador teria de segurar para respeitar o teto (reportado, não
  escondido) e qual é a faixa dominante.
- **Cadeia de master em 5 passos**: ganho de entrada, EQ corretiva,
  compressor de cola 2:1, limitador de teto e dither só na exportação.
- **Mesa analógica web** em `127.0.0.1:8670`: canais com VU meter de 14
  segmentos e **faders que funcionam** — mexa e o loudness, os
  mascaramentos e a cadeia reagem na hora.

## Demo conferida

Saída real de `./bin/ara867 demo` (trecho; determinística, referência
2026-12-16):

```text
ARA 867 Mixagem & Masterização — demo determinística (referência 2026-12-16)
Mesa analógica local: 6 faixas, loudness -17.8 → -14 LUFS.

MIXAGEM & MASTER — Maré Alta (single)
loudness estimado: -17.8 → -14 LUFS (alvo -14) · pico da mix -7.8 dB · teto -1 dBTP
faixa dominante: Voz principal

Faixas (antes → depois do master):
  Voz principal [voz] pico -8.5 → -4.7 dB · RMS -23 → -19.2 dB · ok
      EQ: passa-altas em 80 Hz; presença +2 dB em 4 kHz; de-esser se chiar
  Bumbo [bumbo] pico -7.8 → -4 dB · RMS -25 → -21.2 dB · ok
      EQ: peso em 55 Hz; clique +2 dB em 3,5 kHz
  ...
Mascaramentos:
  Voz principal × Caixa e hats em ~1342 Hz — corte de 2,5 dB em 1342 Hz (Q 1,2) em "Caixa e hats" para abrir espaço
  ...
Cadeia de master:
  1. Ganho de entrada +3.8 dB (rumo a -14 LUFS)
  2. EQ corretiva: passa-altas em 25 Hz; vale de 1 dB onde houver lama (200–350 Hz)
  3. Compressor de cola 2:1, ataque 30 ms, release 150 ms, redução de até 2 dB
  4. Limitador de teto em -1 dBTP (redução estimada de 0 dB)
  5. Dither só na exportação final para 16 bits
```

![RMS antes e depois de cada faixa](assets/grafico.svg)

## Como rodar

Requer Node 22+ (type stripping nativo) — zero dependências, sem build.

```sh
./bin/ara867 demo                               # análise do single de demonstração
./bin/ara867 demo --json
./bin/ara867 analisar exemplo/faixas-demo.json  # analisa as suas faixas
./bin/ara867 analisar minhas-faixas.json --json
./bin/ara867 grafico assets/grafico.svg         # regenera o antes/depois
./bin/ara867 serve                              # mesa em http://127.0.0.1:8670
./bin/ara867 --version
```

Ou pelos atalhos do `Makefile`: `make demo`, `make serve`, `make test`,
`make check` (testes + gráfico byte a byte + análise do exemplo).

O projeto é um JSON com as medidas de cada faixa (veja
`exemplo/faixas-demo.json`); `ganho_db` é o fader opcional de cada canal:

```json
{"titulo": "Minha música", "alvo_lufs": -14, "teto_dbtp": -1, "faixas": [
  {"nome": "Voz", "tipo": "voz", "pico_db": -8.5, "rms_db": -23, "banda_hz": [90, 12000]},
  {"nome": "Baixo", "tipo": "baixo", "pico_db": -8.9, "rms_db": -24, "banda_hz": [35, 900], "ganho_db": 1.5}
]}
```

## API local

| Rota | O que devolve |
| --- | --- |
| `GET /api/health` | `{"ok":true,"agente":"ara867","porta":8670,"versao":"1.0.0"}` |
| `GET /api/demo` | análise completa do single de demonstração |
| `POST /api/analisar` | projeto JSON → faixas, mascaramentos, cadeia e recomendações |

## Testes

```sh
node --test tests/*.test.ts   # ou: make test
```

11 testes cobrem: a demo rumo ao alvo, teto respeitado depois do master,
soma de energia do loudness (+3 dB ao dobrar), fader entrando na conta,
os quatro estados de faixa, mascaramento com sugestão de corte, a cadeia
de 5 passos, validação de medidas impossíveis, determinismo de
demo/gráfico e o servidor (health, demo, página, POST e 400/404).

## Privacidade

Local e privado por construção: o servidor escuta **só** em `127.0.0.1:8670`,
não há rede externa, CDN, telemetria nem dependências. As medidas das suas
faixas nunca saem da máquina.

## Licença

MIT © 2026 allyxzs — veja [LICENSE](LICENSE).
