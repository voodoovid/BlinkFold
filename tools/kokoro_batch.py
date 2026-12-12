#!/usr/bin/env python3
"""Speaks a batch of lines with a Kokoro neural voice. Called by tools/voice.js.
   usage: kokoro_batch.py model_dir voice speed jobs.json    (jobs.json: [[text, out.wav], ...])
   model_dir holds kokoro-v1.0.onnx and voices-v1.0.bin (github.com/thewh1teagle/kokoro-onnx releases, model-files-v1.0); pip install kokoro-onnx soundfile"""
import json, os, sys, warnings
warnings.simplefilter('ignore')
import soundfile as sf
from kokoro_onnx import Kokoro
d, voice, speed, jobs = sys.argv[1], sys.argv[2], float(sys.argv[3]), json.load(open(sys.argv[4]))
k = Kokoro(os.path.join(d, 'kokoro-v1.0.onnx'), os.path.join(d, 'voices-v1.0.bin'))
for i, (text, out) in enumerate(jobs):
    a, sr = k.create(text, voice=voice, speed=speed, lang='en-gb')
    sf.write(out, a, sr)
    if i % 25 == 0: print('  ', i, '/', len(jobs), flush=True)
