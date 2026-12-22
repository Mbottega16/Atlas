# Contact sheet of rendered stills: python3 src/sheet.py <reel> out.jpg cols crop_y crop_h t1 t2 ...
import sys, subprocess
reel, out, cols, cy, ch, *ts = sys.argv[1:]
cols = int(cols)
cmd = ['ffmpeg','-v','error','-y']
for t in ts: cmd += ['-i', f'out/{reel}/stills/t{float(t):.2f}.jpg']
n = len(ts)
f = ''.join(f'[{i}]crop=1080:{ch}:0:{cy},scale=540:-2,drawbox=w=iw:h=ih:color=white@0.4:t=2[v{i}];' for i in range(n))
lay = '|'.join(f'{(i%cols)*540}_{(i//cols)*(int(ch)//2)}' for i in range(n))
f += ''.join(f'[v{i}]' for i in range(n)) + f'xstack=inputs={n}:layout={lay}:fill=black'
subprocess.run(cmd + ['-filter_complex', f, '-q:v','3', out], check=True)
