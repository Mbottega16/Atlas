# Rebuild the final voice track from the recorded segments: each sped by timings.json "tempo" and placed at its "start".
import json, subprocess, sys
M = f'media/{sys.argv[1]}'
t = json.load(open(f'{M}/timings.json'))
keys = list(t['final'])
cmd = ['ffmpeg','-y','-v','error']
import os
for k in keys: cmd += ['-i', next(p for p in (f'{M}/{k}.mp3', f'{M}/{k}.wav') if os.path.exists(p))]
fc = []
for i,k in enumerate(keys):
    ms = round(t['final'][k]['start']*1000)
    fc.append(f"[{i}:a]atempo={t['tempo']},aresample=48000,adelay={ms}:all=1[a{i}]")
fc.append(''.join(f'[a{i}]' for i in range(len(keys))) + f"amix=inputs={len(keys)}:normalize=0,apad,atrim=0:{t['total']}[out]")
cmd += ['-filter_complex',';'.join(fc),'-map','[out]','-ac','2',f'{M}/voice.wav']
subprocess.run(cmd, check=True)
