"""Decodifica um vídeo para frames em cinzento (uint8) à escala da app (lado maior 720 px) e escreve
frames.bin + meta.json (w, h, tempos em s) numa pasta. Só para os testes de integração, que correm em Node
e não têm descodificador de HEVC. Uso: python3 decode_frames.py VIDEO PASTA T0 T1"""
import json, sys, cv2

video, out, t0, t1 = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
cap = cv2.VideoCapture(video)
if not cap.isOpened():
    sys.exit('não abriu o vídeo')
times, w, h = [], 0, 0
with open(f'{out}/frames.bin', 'wb') as f:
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
        g = cv2.cvtColor(cv2.resize(im, None, fx=s, fy=s, interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
        h, w = g.shape
        f.write(g.tobytes())
        times.append(t)
json.dump({'w': w, 'h': h, 'times': times}, open(f'{out}/meta.json', 'w'))
