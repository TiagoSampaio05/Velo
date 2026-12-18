"""Cópia comprimida de um vídeo de teste, como a que sai de uma app de mensagens: 720p (lado maior) em H.264 pelo codificador do sistema
(OpenCV/AVFoundation, ~2 Mb/s a 60 fps; não deixa escolher o CRF). Uso: python3 compress_copy.py VIDEO SAIDA.mp4. Só para os testes de integração."""
import sys, cv2

video, out = sys.argv[1], sys.argv[2]
cap = cv2.VideoCapture(video)
fps = cap.get(cv2.CAP_PROP_FPS) or 60
ok, im = cap.read()
s = 720 / max(im.shape[:2])
w, h = (round(im.shape[1] * s) // 2 * 2, round(im.shape[0] * s) // 2 * 2)
wr = cv2.VideoWriter(out, cv2.VideoWriter_fourcc(*'avc1'), fps, (w, h))
if not wr.isOpened():
    sys.exit('sem codificador H.264')
while ok:
    wr.write(cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA))
    ok, im = cap.read()
wr.release()
