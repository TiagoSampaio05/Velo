"""Gera um vídeo sintético de agachamento com velocidades conhecidas (sq.mp4).

Disco de 45 cm = 150 px, 60 fps, 2 subidas de 50 cm em 0,95 s e 1,15 s com perfil cosseno.
Resultado esperado: pico 0,827 e 0,683 m/s; VM 0,526 e 0,435 m/s.
Precisa de numpy, opencv-python e ffmpeg no PATH.
"""
import numpy as np, cv2, subprocess, math
W,H,fs=640,480,60
mpp=0.45/150  # disc diameter 150 px
# squat: 0.5s still, then 2 reps: down 0.85s, pause .12, up dur, rest .4
seq=[('s',0.5)]
for dur in [0.95,1.15]:
    seq+= [('d',0.85),('s',0.12),('u',dur),('s',0.4)]
depth=0.5
frames=[];y=0.0
for kind,d in seq:
    n=round(d*fs)
    for k in range(n):
        u=k/n
        pos=y
        if kind=='d': pos=y-depth*(1-math.cos(math.pi*u))/2
        if kind=='u': pos=y+depth*(1-math.cos(math.pi*u))/2
        frames.append(pos)
    if kind=='d': y-=depth
    if kind=='u': y+=depth
p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r',str(fs),'-i','-','-c:v','libx264','-pix_fmt','yuv420p','-crf','18','sq.mp4'],stdin=subprocess.PIPE)
rng=np.random.default_rng(1)
bg=(rng.integers(40,70,(H,W,3))).astype(np.uint8)
for pos in frames:
    f=bg.copy()
    cy=int(round(110 - pos/mpp))+150  # start disc center y=260
    cx=320
    cv2.circle(f,(cx,cy),75,(38,31,224),-1,cv2.LINE_AA)
    cv2.circle(f,(cx,cy),55,(26,20,158),2,cv2.LINE_AA)
    cv2.circle(f,(cx,cy),10,(0,207,255),-1,cv2.LINE_AA)
    cv2.circle(f,(cx,cy),4,(16,14,13),-1,cv2.LINE_AA)
    p.stdin.write(f.tobytes())
p.stdin.close();p.wait()
print(len(frames), 'expected MV', depth/0.95, depth/1.15, 'peak', depth*math.pi/2/0.95, depth*math.pi/2/1.15)
