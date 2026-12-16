// ARA 867 Mixagem & Masterização — núcleo de análise local.
//
// Recebe as medidas das faixas (pico, RMS, banda de frequência), estima o
// loudness integrado, aponta mascaramento entre faixas, sugere EQ e monta
// a cadeia de master até o alvo (padrão -14 LUFS, teto -1 dBTP).
// É uma estimativa simplificada, sem K-weighting: serve para decidir o
// rumo da mix, não substitui o medidor da sua DAW.

export interface Faixa {
  nome: string;
  tipo: string;
  pico_db: number;
  rms_db: number;
  banda_hz: [number, number];
  ganho_db?: number;
}

export interface Projeto {
  titulo: string;
  alvo_lufs?: number;
  teto_dbtp?: number;
  faixas: Faixa[];
}

export interface FaixaAnalisada {
  nome: string;
  tipo: string;
  pico_db: number;
  rms_db: number;
  banda_hz: [number, number];
  headroom_db: number;
  crista_db: number;
  estado: "clipando" | "quente" | "ok" | "baixa";
  eq_sugerida: string;
  rms_depois_db: number;
  pico_depois_db: number;
}

export interface Mascaramento {
  faixas: [string, string];
  centro_hz: number;
  sugestao: string;
}

export interface Resultado {
  ok: true;
  agente: "ara867";
  titulo: string;
  alvo_lufs: number;
  teto_dbtp: number;
  loudness_antes_lufs: number;
  loudness_depois_lufs: number;
  pico_mix_db: number;
  ganho_master_db: number;
  reducao_limitador_db: number;
  faixa_dominante: string;
  faixas: FaixaAnalisada[];
  mascaramentos: Mascaramento[];
  cadeia_master: string[];
  recomendacoes: string[];
}

const EQ_BASE: Record<string, string> = {
  voz: "passa-altas em 80 Hz; presença +2 dB em 4 kHz; de-esser se chiar",
  bateria: "corte de lama em 300 Hz; ataque +2 dB em 5 kHz na caixa",
  baixo: "reforço controlado em 60 Hz; corte em 250 Hz para abrir o bumbo",
  guitarra: "passa-altas em 100 Hz; corte em 3 kHz para não brigar com a voz",
  teclado: "passa-altas em 120 Hz; vale suave em 500 Hz",
  synth: "passa-altas em 120 Hz; vale suave em 500 Hz",
  cordas: "brilho +1,5 dB em 8 kHz; corte em 200 Hz",
  sopro: "passa-altas em 150 Hz; suavizar 2,5 kHz se estiver estridente",
  efeito: "passa-altas em 200 Hz e passa-baixas em 8 kHz (fundo, não frente)",
  bumbo: "peso em 55 Hz; clique +2 dB em 3,5 kHz",
};

function arredondar(v: number, casas = 2): number {
  const f = 10 ** casas;
  return Math.round(v * f) / f;
}

export function validar(p: Projeto): void {
  if (!p || typeof p.titulo !== "string" || p.titulo.trim() === "") {
    throw new Error("informe o título do projeto");
  }
  if (!Array.isArray(p.faixas) || p.faixas.length === 0 || p.faixas.length > 64) {
    throw new Error("informe de 1 a 64 faixas");
  }
  const alvo = p.alvo_lufs ?? -14;
  const teto = p.teto_dbtp ?? -1;
  if (alvo < -30 || alvo > -6) throw new Error("alvo_lufs deve ficar entre -30 e -6");
  if (teto < -6 || teto > 0) throw new Error("teto_dbtp deve ficar entre -6 e 0");
  for (const f of p.faixas) {
    if (!f.nome?.trim() || !f.tipo?.trim()) throw new Error("faixa sem nome ou tipo");
    if (!(f.pico_db >= -60 && f.pico_db <= 6)) {
      throw new Error(`faixa "${f.nome}": pico_db deve ficar entre -60 e 6`);
    }
    if (!(f.rms_db >= -80 && f.rms_db <= 0)) {
      throw new Error(`faixa "${f.nome}": rms_db deve ficar entre -80 e 0`);
    }
    if (f.rms_db > f.pico_db) {
      throw new Error(`faixa "${f.nome}": RMS não pode passar do pico`);
    }
    const [min, max] = f.banda_hz ?? [0, 0];
    if (!(min >= 20 && max <= 20000 && min < max)) {
      throw new Error(`faixa "${f.nome}": banda_hz deve ser [min, max] dentro de 20–20000 Hz`);
    }
    if (f.ganho_db !== undefined && !(f.ganho_db >= -24 && f.ganho_db <= 24)) {
      throw new Error(`faixa "${f.nome}": ganho_db deve ficar entre -24 e 24`);
    }
  }
}

/** Loudness integrado estimado: soma de energia das faixas (sem K-weighting). */
export function loudnessEstimado(faixas: Faixa[]): number {
  const energia = faixas.reduce(
    (soma, f) => soma + 10 ** ((f.rms_db + (f.ganho_db ?? 0)) / 10),
    0,
  );
  return 10 * Math.log10(energia);
}

function estadoDe(pico: number, rms: number, teto: number): FaixaAnalisada["estado"] {
  if (pico > teto) return "clipando";
  if (pico > -3) return "quente";
  if (rms < -32) return "baixa";
  return "ok";
}

export function analisar(p: Projeto): Resultado {
  validar(p);
  const alvo = p.alvo_lufs ?? -14;
  const teto = p.teto_dbtp ?? -1;
  const efetivas = p.faixas.map((f) => ({
    ...f,
    pico_db: f.pico_db + (f.ganho_db ?? 0),
    rms_db: f.rms_db + (f.ganho_db ?? 0),
  }));

  const antes = loudnessEstimado(p.faixas);
  const picoMix = Math.max(...efetivas.map((f) => f.pico_db));
  // ganho para bater o alvo, mas sem estourar o teto: o excesso vira
  // trabalho do limitador (e é reportado, não escondido).
  const ganhoIdeal = alvo - antes;
  const excesso = picoMix + ganhoIdeal - teto;
  const reducaoLimitador = Math.max(0, excesso);
  const ganhoMaster = ganhoIdeal;
  const depois = antes + ganhoMaster - reducaoLimitador * 0.6;

  const faixas: FaixaAnalisada[] = efetivas.map((f) => ({
    nome: f.nome,
    tipo: f.tipo,
    pico_db: arredondar(f.pico_db, 1),
    rms_db: arredondar(f.rms_db, 1),
    banda_hz: f.banda_hz,
    headroom_db: arredondar(teto - f.pico_db, 1),
    crista_db: arredondar(f.pico_db - f.rms_db, 1),
    estado: estadoDe(f.pico_db, f.rms_db, teto),
    eq_sugerida: EQ_BASE[f.tipo.toLowerCase()] ?? "passa-altas suave e ouvir em mono",
    rms_depois_db: arredondar(f.rms_db + ganhoMaster - reducaoLimitador, 1),
    pico_depois_db: arredondar(Math.min(f.pico_db + ganhoMaster, teto), 1),
  }));

  // Mascaramento: bandas sobrepostas com níveis parecidos. Reporta só os
  // 6 mais fortes (sobreposição larga + níveis próximos) para não virar ruído.
  const candidatos: (Mascaramento & { forca: number })[] = [];
  for (let i = 0; i < efetivas.length; i++) {
    for (let j = i + 1; j < efetivas.length; j++) {
      const a = efetivas[i];
      const b = efetivas[j];
      const ini = Math.max(a.banda_hz[0], b.banda_hz[0]);
      const fim = Math.min(a.banda_hz[1], b.banda_hz[1]);
      if (ini >= fim) continue;
      if (Math.abs(a.rms_db - b.rms_db) > 8) continue;
      const centro = Math.round(Math.sqrt(ini * fim));
      const maisBaixa = a.rms_db <= b.rms_db ? a : b;
      candidatos.push({
        faixas: [a.nome, b.nome],
        centro_hz: centro,
        sugestao: `corte de 2,5 dB em ${centro} Hz (Q 1,2) em "${maisBaixa.nome}" para abrir espaço`,
        forca: Math.log2(fim / ini) - Math.abs(a.rms_db - b.rms_db) / 4,
      });
    }
  }
  const mascaramentos: Mascaramento[] = candidatos
    .sort((x, y) => y.forca - x.forca)
    .slice(0, 6)
    .map(({ faixas: par, centro_hz, sugestao }) => ({ faixas: par, centro_hz, sugestao }));

  const dominante = efetivas.reduce((m, f) => (f.rms_db > m.rms_db ? f : m), efetivas[0]);
  const recomendacoes: string[] = [];
  for (const f of faixas) {
    if (f.estado === "clipando") {
      recomendacoes.push(`"${f.nome}" passa do teto (${f.pico_db} dB): baixe o fader antes do master.`);
    } else if (f.estado === "quente") {
      recomendacoes.push(`"${f.nome}" está quente (pico ${f.pico_db} dB): deixe headroom para o limitador respirar.`);
    } else if (f.estado === "baixa") {
      recomendacoes.push(`"${f.nome}" está baixa (RMS ${f.rms_db} dB): suba o fader ou comprima de leve.`);
    }
    if (f.crista_db > 18) {
      recomendacoes.push(`"${f.nome}" tem crista de ${f.crista_db} dB: um compressor 3:1 domaria os picos.`);
    }
  }
  if (reducaoLimitador > 3) {
    recomendacoes.push(
      `O limitador teria de segurar ${arredondar(reducaoLimitador, 1)} dB: baixe a mix ou aceite um alvo mais quieto.`,
    );
  }
  if (mascaramentos.length === 0) {
    recomendacoes.push("Nenhum mascaramento forte entre as faixas: a divisão de frequências está saudável.");
  }
  if (recomendacoes.length === 0) {
    recomendacoes.push("Níveis saudáveis e sem clipar: a mix está pronta para a cadeia de master acima.");
  }

  const cadeia = [
    `Ganho de entrada ${ganhoMaster >= 0 ? "+" : ""}${arredondar(ganhoMaster, 1)} dB (rumo a ${alvo} LUFS)`,
    "EQ corretiva: passa-altas em 25 Hz; vale de 1 dB onde houver lama (200–350 Hz)",
    "Compressor de cola 2:1, ataque 30 ms, release 150 ms, redução de até 2 dB",
    `Limitador de teto em ${teto} dBTP (redução estimada de ${arredondar(reducaoLimitador, 1)} dB)`,
    "Dither só na exportação final para 16 bits",
  ];

  return {
    ok: true,
    agente: "ara867",
    titulo: p.titulo,
    alvo_lufs: alvo,
    teto_dbtp: teto,
    loudness_antes_lufs: arredondar(antes, 1),
    loudness_depois_lufs: arredondar(depois, 1),
    pico_mix_db: arredondar(picoMix, 1),
    ganho_master_db: arredondar(ganhoMaster, 1),
    reducao_limitador_db: arredondar(reducaoLimitador, 1),
    faixa_dominante: dominante.nome,
    faixas,
    mascaramentos,
    cadeia_master: cadeia,
    recomendacoes,
  };
}

export function textoAnalise(r: Resultado): string {
  const linhas = [
    `MIXAGEM & MASTER — ${r.titulo}`,
    `loudness estimado: ${r.loudness_antes_lufs} → ${r.loudness_depois_lufs} LUFS (alvo ${r.alvo_lufs}) · pico da mix ${r.pico_mix_db} dB · teto ${r.teto_dbtp} dBTP`,
    `faixa dominante: ${r.faixa_dominante}`,
    "",
    "Faixas (antes → depois do master):",
  ];
  for (const f of r.faixas) {
    linhas.push(
      `  ${f.nome} [${f.tipo}] pico ${f.pico_db} → ${f.pico_depois_db} dB · RMS ${f.rms_db} → ${f.rms_depois_db} dB · ${f.estado}`,
    );
    linhas.push(`      EQ: ${f.eq_sugerida}`);
  }
  if (r.mascaramentos.length > 0) {
    linhas.push("", "Mascaramentos:");
    for (const m of r.mascaramentos) {
      linhas.push(`  ${m.faixas[0]} × ${m.faixas[1]} em ~${m.centro_hz} Hz — ${m.sugestao}`);
    }
  }
  linhas.push("", "Cadeia de master:");
  r.cadeia_master.forEach((passo, i) => linhas.push(`  ${i + 1}. ${passo}`));
  linhas.push("", "Recomendações:");
  for (const rec of r.recomendacoes) linhas.push(`  - ${rec}`);
  return linhas.join("\n") + "\n";
}
