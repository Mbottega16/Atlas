# Lay the recorded segments end to end (same 0.143 s gap as review #4) and write timings.json.
# Run after new audio, then audio.py, words.py and render.mjs. Not for HIBP: its timings are fixed.
#   python3 src/timings.py <reel> [tempo]
import sys, os, json, subprocess

reel = sys.argv[1]
tempo = float(sys.argv[2]) if len(sys.argv) > 2 else 1.0
M = f'media/{reel}'
names = list(json.load(open(f'reels/{reel}/voice.json'))['segments'])
cfg = json.load(open(f'reels/{reel}/voice.json')); pause = cfg.get('pause', {})
t, final = 0.0, {}
for name in names:
    path = next(p for p in (f'{M}/{name}.mp3', f'{M}/{name}.wav') if os.path.exists(p))  # a real .mp3 wins over the stand-in
    dur = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path])) / tempo
    final[name] = {'start': round(t, 3), 'dur': round(dur, 3)}
    t += dur + 0.143 + float(pause.get(name, 0)) / tempo
tail = float(cfg.get('tail', 0.6))
json.dump({'tempo': tempo, 'final': final, 'total': round(t - 0.143 + tail, 3)}, open(f'{M}/timings.json', 'w'), indent=1)
print(f'{reel}: {t - 0.143 + tail:.2f}s at tempo {tempo}')
