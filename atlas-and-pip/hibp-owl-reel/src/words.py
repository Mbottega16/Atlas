# Word timestamps (local Whisper) so gestures and caption typing follow the recorded voice.
import json, subprocess, sys
M = f'media/{sys.argv[1]}'
import numpy as np
from faster_whisper import WhisperModel
m = WhisperModel('base.en', device='cpu', compute_type='int8', download_root='.venv/models')
pcm = np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'{M}/voice.wav','-ac','1','-ar','16000','-f','f32le','-'], capture_output=True, check=True).stdout, np.float32).copy()
segs, _ = m.transcribe(pcm, word_timestamps=True, vad_filter=False, beam_size=5, condition_on_previous_text=False)
words = [{'w': w.word.strip(), 's': round(w.start, 3), 'e': round(w.end, 3)} for s in segs for w in s.words]
json.dump(words, open(f'{M}/words.json', 'w'))
print(' '.join(f"{w['w']}@{w['s']}" for w in words))
