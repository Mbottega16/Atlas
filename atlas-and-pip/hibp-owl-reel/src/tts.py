# Stand-in voice from a free local model (Kokoro-82M, Apache 2.0), for drafts only.
# To use real recordings instead, drop files with the same names (.mp3) into media/<reel>/ and run src/timings.py.
#   .venv/bin/python src/tts.py <reel>
import sys, json
import soundfile as sf
from kokoro_onnx import Kokoro

reel = sys.argv[1]
cfg = json.load(open(f'reels/{reel}/voice.json'))
k = Kokoro('.venv/kokoro/kokoro-v1.0.onnx', '.venv/kokoro/voices-v1.0.bin')
for name, text in cfg['segments'].items():
    v = cfg['voices']['sidekick' if name.endswith('sidekick') else 'narrator']
    audio, rate = k.create(text, voice=v['voice'], speed=v['speed'], lang='en-us')
    sf.write(f'media/{reel}/{name}.wav', audio, rate)
    print(f'{name}: {len(audio) / rate:.2f}s')
