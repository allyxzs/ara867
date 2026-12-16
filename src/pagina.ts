// Página: mesa de mixagem analógica — canais com fader e VU meter,
// seção master com loudness antes/depois e a cadeia de masterização.
export const PAGINA_HTML = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ARA 867 · Mixagem &amp; Masterização — mesa analógica</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;background:#1d1916;color:#f3e5c8;font-family:Georgia,'Times New Roman',serif;padding:22px}
  .mesa{max-width:1080px;margin:0 auto;background:linear-gradient(#3a332c,#2b2622);
    border:3px solid #141110;border-radius:16px;padding:20px 24px 26px;
    box-shadow:inset 0 1px 0 #5a4f43,0 18px 40px #00000088}
  header{display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap}
  h1{margin:0;font-size:26px} h1 b{color:#e0a458}
  .placa{font-size:12px;color:#c9b18a;border:1px solid #5a4f43;border-radius:4px;padding:3px 9px}
  p.sub{color:#d8c49c;max-width:780px}
  .canais{display:flex;gap:10px;overflow-x:auto;padding:8px 2px 14px}
  .canal{flex:1 0 128px;background:#332c26;border:1px solid #4a4036;border-radius:8px;
    padding:12px 10px;text-align:center}
  .canal h2{font-size:13px;margin:0 0 2px;min-height:32px}
  .tipo{font-size:11px;color:#9a8668;text-transform:uppercase;letter-spacing:1px}
  .vu{display:flex;flex-direction:column-reverse;gap:2px;height:132px;margin:12px auto 6px;width:34px}
  .seg{flex:1;border-radius:2px;background:#453b32}
  .seg.on-verde{background:#7fb069}.seg.on-ambar{background:#e0a458}.seg.on-vermelho{background:#e04f3f}
  .fader-slot{height:150px;display:flex;align-items:center;justify-content:center}
  input[type=range]{width:132px;transform:rotate(-90deg);accent-color:#e0a458;cursor:pointer}
  .ganho{font-family:ui-monospace,monospace;font-size:13px;color:#e0a458}
  .medidas{font-family:ui-monospace,monospace;font-size:11px;color:#c9b18a;line-height:1.5}
  .estado{font-size:11px;border-radius:10px;padding:2px 8px;display:inline-block;margin-top:6px;
    background:#453b32;color:#e8d9ba}
  .estado.clipando{background:#7a2418;color:#ffd9d2}.estado.quente{background:#7a5218;color:#ffe9c4}
  .master{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px;margin-top:8px}
  .secao{background:#332c26;border:1px solid #4a4036;border-radius:8px;padding:14px 16px}
  .secao h2{font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#9a8668;margin:0 0 10px}
  .loud{font-size:30px;color:#e0a458}
  .loud small{font-size:14px;color:#c9b18a}
  ol,ul{margin:6px 0;padding-left:20px;line-height:1.55;font-size:14px}
  .erro{color:#ff9a8a;min-height:18px}
  footer{color:#9a8668;font-size:12px;margin-top:16px}
</style></head><body>
<div class="mesa">
  <header><h1>ARA 867 · <b>Mixagem &amp; Masterização</b></h1>
    <span class="placa">MESA ANALÓGICA · 127.0.0.1:8670 · sem nuvem</span></header>
  <p class="sub">O som final polido: mexa nos faders de <em>Maré Alta</em> e veja o loudness
  estimado, os mascaramentos e a cadeia de master reagirem. Estimativa simplificada
  (sem K-weighting) para decidir o rumo — o medidor da DAW dá a palavra final.</p>

  <div class="canais" id="canais"></div>
  <p class="erro" id="erro"></p>

  <div class="master">
    <section class="secao"><h2>Seção master</h2>
      <div class="loud" id="loud">–</div>
      <div id="master-info"></div>
    </section>
    <section class="secao"><h2>Cadeia de master</h2><ol id="cadeia"></ol></section>
    <section class="secao"><h2>Mascaramentos &amp; conselhos</h2><ul id="conselhos"></ul></section>
  </div>
  <footer>CLI: <code>ara867 analisar exemplo/faixas-demo.json</code> ·
  API: GET /api/health · GET /api/demo · POST /api/analisar</footer>
</div>
<script>
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
let projeto = null;
const ganhos = {};

function montarCanais(faixas){
  const caixa = $("canais");
  caixa.innerHTML = "";
  for(const f of faixas){
    const div = document.createElement("div");
    div.className = "canal";
    div.innerHTML =
      "<h2>" + esc(f.nome) + "</h2><div class='tipo'>" + esc(f.tipo) + "</div>" +
      "<div class='vu'>" + "<div class='seg'></div>".repeat(14) + "</div>" +
      "<div class='medidas' data-medidas></div>" +
      "<div class='fader-slot'><input type='range' min='-12' max='12' step='0.5' value='" +
        (ganhos[f.nome] || 0) + "' aria-label='fader de " + esc(f.nome) + "'></div>" +
      "<div class='ganho'>" + (ganhos[f.nome] ? (ganhos[f.nome] > 0 ? "+" : "") + ganhos[f.nome] + " dB" : "0 dB") + "</div>" +
      "<span class='estado' data-estado></span>";
    const fader = div.querySelector("input");
    fader.addEventListener("input", () => {
      ganhos[f.nome] = +fader.value;
      div.querySelector(".ganho").textContent =
        (ganhos[f.nome] > 0 ? "+" : "") + ganhos[f.nome].toFixed(1) + " dB";
      analisar();
    });
    div.dataset.nome = f.nome;
    caixa.appendChild(div);
  }
}

function pintar(d){
  for(const f of d.faixas){
    const div = document.querySelector("[data-nome='" + CSS.escape(f.nome) + "']");
    if(!div) continue;
    // VU: -36 dB embaixo, 0 dB em cima, pelo RMS depois do master
    const acesos = Math.max(0, Math.min(14, Math.round((f.rms_depois_db + 36) / 36 * 14)));
    [...div.querySelectorAll(".seg")].forEach((seg, i) => {
      seg.className = "seg" + (i < acesos
        ? (i >= 12 ? " on-vermelho" : i >= 9 ? " on-ambar" : " on-verde") : "");
    });
    div.querySelector("[data-medidas]").innerHTML =
      "pico " + f.pico_db + " → " + f.pico_depois_db + " dB<br>RMS " +
      f.rms_db + " → " + f.rms_depois_db + " dB";
    const est = div.querySelector("[data-estado]");
    est.textContent = f.estado;
    est.className = "estado " + f.estado;
  }
  $("loud").innerHTML = d.loudness_antes_lufs + " → " + d.loudness_depois_lufs +
    " <small>LUFS estimados (alvo " + d.alvo_lufs + ")</small>";
  $("master-info").innerHTML =
    "<p>pico da mix " + d.pico_mix_db + " dB · teto " + d.teto_dbtp + " dBTP<br>" +
    "ganho de master " + (d.ganho_master_db > 0 ? "+" : "") + d.ganho_master_db +
    " dB · limitador segura " + d.reducao_limitador_db + " dB<br>" +
    "faixa dominante: <b>" + esc(d.faixa_dominante) + "</b></p>";
  $("cadeia").innerHTML = d.cadeia_master.map(p => "<li>" + esc(p) + "</li>").join("");
  const itens = d.mascaramentos.map(m =>
      "<li><b>" + esc(m.faixas[0]) + " × " + esc(m.faixas[1]) + "</b> em ~" +
      m.centro_hz + " Hz — " + esc(m.sugestao) + "</li>")
    .concat(d.recomendacoes.map(r => "<li>" + esc(r) + "</li>"));
  $("conselhos").innerHTML = itens.join("");
}

let timer = null;
function analisar(){
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const corpo = {...projeto, faixas: projeto.faixas.map(f =>
      ({...f, ganho_db: ganhos[f.nome] || 0}))};
    const r = await fetch("/api/analisar", {method:"POST",
      headers:{"content-type":"application/json"}, body:JSON.stringify(corpo)});
    const d = await r.json();
    if(!d.ok){ $("erro").textContent = d.erro; return; }
    $("erro").textContent = "";
    pintar(d);
  }, 120);
}

fetch("/api/demo-projeto").then(r => r.json()).then(d => {
  projeto = d;
  montarCanais(d.faixas);
  analisar();
});
</script></body></html>
`;
