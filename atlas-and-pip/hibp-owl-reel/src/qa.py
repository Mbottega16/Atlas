# Acceptance checks, run on the rendered MP4. Prints and saves out/<reel>/qa/report.txt.
#   .venv/bin/python src/qa.py <reel>        (SUFFIX=-v2 to check out/atlas-<reel>-owl-reel-v2.mp4)
import json, subprocess, os, sys
import numpy as np

REEL = sys.argv[1]; O = f'out/{REEL}'
os.makedirs(f'{O}/qa', exist_ok=True)
_report = open(f'{O}/qa/report.txt', 'w')
_print = print
def print(*a, **k):
    _print(*a, **k); _print(*a, **{**k, 'file': _report}); _report.flush()

MP4, FPS = f"out/atlas-{REEL}-owl-reel{os.environ.get('SUFFIX', '')}.mp4", 30
P = json.load(open(f'{O}/probes.json')); P = P['frames'] if isinstance(P, dict) else P
info = json.load(open(f'{O}/info.json')); env = np.array(info['env']); segs = info['segments']
print(f'QA for {MP4}')

def crop(a, cx, cy, r):
    return a[max(0, cy - r):max(0, cy + r), max(0, cx - r):max(0, cx + r)]
def beak(f, who):
    return P[f]['beak'][who]
def visible(f, who):
    b = beak(f, who)
    return b['front'] and b['facing'] > 0.2 and 0 < b['x'] < 1080 and 0 < b['y'] < 1920
def mouth(a, f, who):
    """Share of the area around the beak in the mouth's unlit dark red (shaded orange/brown has far more green); open above 0.36%."""
    b = beak(f, who); r = int(max(24, 1.5 * b['ppu']))
    c = crop(a, b['x'], b['y'], r).astype(int)
    if c.size == 0: return 0.0
    R, G, B = c[..., 0], c[..., 1], c[..., 2]
    return float(((R > 40) & (R < 140) & (G < R * 0.2) & (B < R * 0.3)).sum()) / max(1, (2 * r) ** 2)
OPEN = 0.0036

# frames to keep for the picture sheets
pairs = []
for k, s in enumerate(segs):
    idx = [f for f in range(int(round((s['start'] + 0.25) * FPS)), int(round((s['start'] + s['dur'] - 0.25) * FPS))) if f < len(P) and visible(f, s['who'])]
    if not idx: continue
    loud = max(idx, key=lambda f: env[f]); quiet = min(idx, key=lambda f: env[f])
    pairs.append((k + 1, s['who'], loud, quiet))
motion_sets = [(t, who, f'{seg:02d}') for t, who, seg in info['motion']]
cuts = info['beats']
last = len(P) - 1
keep = {f for _, _, a, b in pairs for f in (a, b)}
keep |= {min(last, int(round((t + k * 0.25) * FPS))) for t, _, _ in motion_sets for k in range(3)}
keep |= {min(last, int(round(b[0] * FPS + 16))) for b in cuts}

dec = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', MP4, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
N = 1080 * 1920 * 3
frac, frames, i = [], {}, 0
while True:
    raw = dec.stdout.read(N)
    if len(raw) < N: break
    a = np.frombuffer(raw, np.uint8).reshape(1920, 1080, 3)
    who = P[i]['speaker'] if i < len(P) else None
    frac.append(mouth(a, i, who) if who and visible(i, who) else -1)
    if i in keep: frames[i] = a.copy()
    i += 1
print('decoded frames:', i)

def save(img, path):
    h, w = img.shape[:2]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-i', '-', '-q:v', '3', path], input=np.ascontiguousarray(img).tobytes(), check=True)
def tile(a, cx, cy, r, size):
    c = crop(a, cx, cy, r); o = np.zeros((2 * r, 2 * r, 3), np.uint8); o[:c.shape[0], :c.shape[1]] = c
    idx = (np.arange(size) * (2 * r) / size).astype(int)
    return o[idx][:, idx]

print('\n== 1. MOUTH (loudest vs quietest visible frame in each segment) ==')
rows = []
for seg, who, loud, quiet in pairs:
    tiles = []
    for f in (loud, quiet):
        b = beak(f, who)
        print(f"  seg {seg:02d} {who:5s} t={f / FPS:6.2f}s  rms={env[f]:.4f}  jaw={P[f][who]['jaw']:.2f}  open-area={100 * frac[f]:.1f}%  shot={P[f]['shot']}")
        tiles.append(tile(frames[f], b['x'], b['y'], int(max(40, 2.2 * b['ppu'])), 220))
    rows.append(np.concatenate([tiles[0], np.full((220, 8, 3), 255, np.uint8), tiles[1]], 1))
save(np.concatenate([np.concatenate([r, np.full((8, r.shape[1], 3), 255, np.uint8)], 0) for r in rows], 0), f'{O}/qa/1-mouth.jpg')
spk = [f for f in range(min(len(P), len(frac))) if P[f]['speaker']]
vis = [f for f in spk if frac[f] >= 0]
print(f'  speaking frames: {len(spk)}; speaker face on screen and toward camera: {len(vis)} ({100 * len(vis) / max(1, len(spk)):.0f}%)')
loud, quiet = [], []
for s in segs:
    idx = [f for f in range(int(round(s['start'] * FPS)), min(len(frac), int(round((s['start'] + s['dur']) * FPS)))) if frac[f] >= 0]
    if not idx: continue
    peak = np.quantile(env[idx], 0.93)
    loud += [frac[f] for f in idx if env[f] > 0.55 * peak]; quiet += [frac[f] for f in idx if env[f] < 0.06 * peak]
print(f'  loud frames  (n={len(loud)}): {100 * np.mean(np.array(loud) > OPEN):.0f}% visibly open')
print(f'  quiet frames (n={len(quiet)}): {100 * np.mean(np.array(quiet) <= OPEN):.0f}% closed')
jaw = np.array([P[f][P[f]['speaker']]['jaw'] for f in vis])
print(f'  correlation jaw vs audio: {np.corrcoef(jaw, env[vis])[0, 1]:.2f};  jaw vs on-screen mouth: {np.corrcoef(jaw, np.array(frac)[vis])[0, 1]:.2f}')

print('\n== 1b. MOUTH SHOWN, BY POSE AND BY SHOT (loud speaking frames with an open mouth on screen) ==')
by_pose, by_shot = {}, {}
for s in segs:
    idx = [f for f in range(int(round(s['start'] * FPS)), min(len(frac), int(round((s['start'] + s['dur']) * FPS))))]
    v = [f for f in idx if frac[f] >= 0]
    peak = np.quantile(env[v], 0.93) if v else 1
    for f in idx:
        if env[f] > 0.55 * peak:
            ok = frac[f] > OPEN
            by_pose.setdefault(P[f][s['who']]['name'], []).append(ok); by_shot.setdefault(P[f]['shot'], []).append(ok)
for title, d in (('pose', by_pose), ('shot', by_shot)):
    worst = sorted(d.items(), key=lambda kv: np.mean(kv[1]))[:6]
    print(f'  lowest by {title}: ' + ', '.join(f'{k} {100 * np.mean(v):.0f}% (n={len(v)})' for k, v in worst))

print('\n== 2. REAL MOTION (0.25 s apart, mid-sentence) ==')
rows = []
for t, who, seg in motion_sets:
    fs = [min(last, int(round((t + k * 0.25) * FPS))) for k in range(3)]
    for f in fs:
        q = P[f][who]
        print(f"  seg {seg} t={f / FPS:5.2f} {q['name']:12s} head(p,y,r)=({q['head'][0]:+.2f},{q['head'][1]:+.2f},{q['head'][2]:+.2f}) wingL={np.round(q['L'], 2).tolist()} wingR={np.round(q['R'], 2).tolist()}")
    rows.append(np.concatenate([tile(frames[f], beak(f, who)['x'], beak(f, who)['y'] + 150, 420, 420) for f in fs], 1))
save(np.concatenate(rows, 0), f'{O}/qa/2-motion.jpg')

print('\n== 3. NO STATUE (owl rendered alone on its mark, fixed camera, beak masked) ==')
m = json.load(open(f'{O}/motion.json')); v = np.array([x[2] for x in m])
w = min(m, key=lambda x: x[2])
print(f'  windows={len(m)}  least-moving={100 * v.min():.1f}% of the speaker pixels changed (t={w[0]}s {w[1]})  1st pct={100 * np.quantile(v, .01):.1f}%  median={100 * np.median(v):.1f}%  windows under 5%: {(v < 0.05).sum()}')

print('\n== 4. POSE AND SHOT PER BEAT ==')
after = []
for n, b in enumerate(cuts):
    a, c = max(0, int(round(b[0] * FPS - 3))), min(last, int(round(b[0] * FPS + 16)))
    after.append(frames[c][::4, ::4])
    if n:
        d = [np.abs(np.array(P[a][o][k]) - np.array(P[c][o][k])).max() for o in ('atlas', 'side') for k in ('L', 'R')]
        print(f"  cut {b[0]:6.2f}s {b[3]:20s} atlas {P[a]['atlas']['name']:11s}-> {P[c]['atlas']['name']:11s} side {P[a]['side']['name']:11s}-> {P[c]['side']['name']:13s} shot {P[a]['shot']:11s}-> {P[c]['shot']:11s} wing move {max(d):.1f}")
while len(after) % 6: after.append(np.zeros_like(after[0]))
save(np.concatenate([np.concatenate(after[r:r + 6], 1) for r in range(0, len(after), 6)], 0), f'{O}/qa/4-poses.jpg')

print('\n== 5. SPECS, PLAYBACK, AUDIO SYNC ==')
sh = lambda *c: subprocess.run(c, capture_output=True, text=True)
print(sh('ffprobe', '-v', 'error', '-show_entries', 'stream=codec_name,width,height,r_frame_rate', '-show_entries', 'format=duration', '-of', 'compact', MP4).stdout.strip())
print('  full decode errors:', len(sh('ffmpeg', '-v', 'error', '-i', MP4, '-f', 'null', '-').stderr.splitlines()))
def pcm(p): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', '8000', '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32)
a, b = pcm(f'media/{REEL}/voice.wav'), pcm(MP4); n = min(len(a), len(b)); a, b = a[:n], b[:n]
c = np.fft.irfft(np.fft.rfft(b, 2 * n) * np.conj(np.fft.rfft(a, 2 * n)), 2 * n); k = int(np.argmax(c)); k = k - 2 * n if k > n else k
print(f'  audio offset vs voice track: {1000 * k / 8000:.1f} ms, correlation {np.dot(a, b) / np.linalg.norm(a) / np.linalg.norm(b):.4f}')
print(' ', ' | '.join(l.strip() for l in sh('ffmpeg', '-hide_banner', '-nostats', '-i', MP4, '-af', 'ebur128=peak=true', '-f', 'null', '-').stderr.splitlines()[-14:] if l.strip().startswith(('I:', 'Peak:'))))
