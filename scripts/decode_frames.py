"""Decodifica um vídeo para frames em cinzento (uint8) à escala da app (lado maior 720 px) e escreve
frames.bin (cinzento) + chroma.bin (R-G e B-(R+G)/2, por frame) + meta.json (w, h, tempos em s) numa pasta. Só para os testes de integração, que correm em Node
e não têm descodificador de HEVC. Uso: python3 decode_frames.py VIDEO PASTA T0 T1"""
import json, sys, cv2

video, out, t0, t1 = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
cap = cv2.VideoCapture(video)
if not cap.isOpened():
    sys.exit('não abriu o vídeo')
times, w, h = [], 0, 0
with open(f'{out}/frames.bin', 'wb') as f, open(f'{out}/chroma.bin', 'wb') as fc:
    while True:
        ok, im = cap.read()
        if not ok:
            break
        t = cap.get(cv2.CAP_PROP_POS_MSEC) / 1000
        if t < t0:
            continue
        if t > t1:
            break
        s = 720 / max(im.shape[:2])
        small = cv2.resize(im, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
        g = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
        h, w = g.shape
        f.write(g.tobytes())
        b, gg, r = [small[:, :, i].astype('int16') for i in range(3)]
        # R-G e B-(R+G)/2 (como toChroma da app), com 128 de desvio para caber em uint8
        fc.write((r - gg + 128).clip(0, 255).astype('uint8').tobytes())
        fc.write((b - (r + gg) // 2 + 128).clip(0, 255).astype('uint8').tobytes())
        times.append(t)
json.dump({'w': w, 'h': h, 'times': times}, open(f'{out}/meta.json', 'w'))
