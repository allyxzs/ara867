#!/usr/bin/env python3
"""Gera assets/print.png e assets/demo.gif (900x500): a mesa analógica
com canais, VU meters e faders nas posições reais da demo (lida de
`ara867 demo --json`); o GIF sobe os VU meters até o nível depois."""
import json
import os
import subprocess

from PIL import Image, ImageDraw, ImageFont

W, H = 900, 500
FUNDO, MESA, CANAL, BORDA = (29, 25, 22), (43, 38, 34), (51, 44, 38), (20, 17, 16)
CREME, APAGADO, AMBAR = (243, 229, 200), (154, 134, 104), (224, 164, 88)
CORES = [(224, 164, 88), (183, 194, 106), (127, 178, 201),
         (217, 123, 90), (201, 162, 217), (143, 208, 178)]


def fonte(tamanho, negrito=False):
    nome = "DejaVuSerif-Bold.ttf" if negrito else "DejaVuSerif.ttf"
    caminho = f"/usr/share/fonts/truetype/dejavu/{nome}"
    if os.path.exists(caminho):
        return ImageFont.truetype(caminho, tamanho)
    return ImageFont.load_default()


def cena(demo, progresso=1.0):
    im = Image.new("RGB", (W, H), FUNDO)
    dr = ImageDraw.Draw(im)
    dr.rounded_rectangle([18, 14, W - 18, H - 14], 16, fill=MESA, outline=BORDA, width=3)
    dr.text((44, 38), "ARA 867 · Mixagem & Masterização", font=fonte(24, True), fill=CREME)
    dr.text((W - 44, 46), "127.0.0.1:8670", font=fonte(14), fill=APAGADO, anchor="ra")
    faixas = demo["faixas"]
    larg_canal = (W - 88 - (len(faixas) - 1) * 10) // len(faixas)
    for i, f in enumerate(faixas):
        x = 44 + i * (larg_canal + 10)
        y0, y1 = 84, 392
        dr.rounded_rectangle([x, y0, x + larg_canal, y1], 8, fill=CANAL,
                             outline=(74, 64, 54), width=2)
        nome = f["nome"].split(" ")[0]
        dr.text((x + larg_canal // 2, y0 + 20), nome, font=fonte(14, True),
                fill=CREME, anchor="mm")
        dr.text((x + larg_canal // 2, y0 + 40), f["tipo"].upper(), font=fonte(10),
                fill=APAGADO, anchor="mm")
        # VU meter: 14 segmentos pelo RMS depois do master
        nivel = f["rms_db"] + (f["rms_depois_db"] - f["rms_db"]) * progresso
        acesos = max(0, min(14, round((nivel + 36) / 36 * 14)))
        vu_x = x + larg_canal // 2 - 17
        for s in range(14):
            sy = y0 + 168 - s * 8
            if s < acesos:
                cor = (224, 79, 63) if s >= 12 else AMBAR if s >= 9 else (127, 176, 105)
            else:
                cor = (69, 59, 50)
            dr.rounded_rectangle([vu_x, sy - 6, vu_x + 34, sy], 2, fill=cor)
        # fader: posição pelo RMS (mais alto = mais para cima)
        trilho_x = x + larg_canal // 2
        dr.line([trilho_x, y0 + 196, trilho_x, y1 - 44], fill=(20, 17, 16), width=5)
        for marca in range(6):
            my = y0 + 196 + marca * (y1 - 44 - y0 - 196) // 5
            dr.line([trilho_x - 12, my, trilho_x + 12, my], fill=(90, 79, 67), width=2)
        frac = max(0.0, min(1.0, (f["rms_db"] + 30) / 18))
        fy = (y1 - 44) - frac * (y1 - 44 - y0 - 196)
        dr.rounded_rectangle([trilho_x - 26, fy - 9, trilho_x + 26, fy + 9], 4,
                             fill=CORES[i % len(CORES)], outline=BORDA, width=2)
        dr.line([trilho_x - 26, fy, trilho_x + 26, fy], fill=CREME, width=2)
        dr.text((x + larg_canal // 2, y1 - 20), f"{f['rms_db']:.0f}→{f['rms_depois_db']:.0f} dB",
                font=fonte(11), fill=APAGADO, anchor="mm")
    dr.rounded_rectangle([44, 408, W - 44, 462], 8, fill=CANAL, outline=(74, 64, 54), width=2)
    dr.text((64, 435), "MASTER", font=fonte(13, True), fill=APAGADO, anchor="lm")
    dr.text((W // 2, 435),
            f"{demo['loudness_antes_lufs']} → {demo['loudness_depois_lufs']} LUFS · "
            f"teto {demo['teto_dbtp']} dBTP · dominante: {demo['faixa_dominante']}",
            font=fonte(16, True), fill=AMBAR, anchor="mm")
    return im


def main():
    raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    saida = subprocess.run([os.path.join(raiz, "bin", "ara867"), "demo", "--json"],
                           capture_output=True, text=True, check=True)
    demo = json.loads(saida.stdout)
    cena(demo).save(os.path.join(raiz, "assets", "print.png"))
    quadros = [cena(demo, i / 17) for i in range(18)] + [cena(demo, 1.0)] * 6
    quadros[0].save(os.path.join(raiz, "assets", "demo.gif"), save_all=True,
                    append_images=quadros[1:], duration=100, loop=0)
    print("assets/print.png e assets/demo.gif gerados")


if __name__ == "__main__":
    main()
