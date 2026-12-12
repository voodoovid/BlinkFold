#!/usr/bin/env python3
"""Speaks a batch of lines with Chatterbox (Resemble AI, MIT licence), copying the sound of tools/voice-ref.wav. Called by tools/voice.js.
   usage: chatterbox_batch.py ref.wav cache_dir jobs.json    (jobs.json: [[text, out.wav], ...])
   Each line is checked with a speech recogniser (faster-whisper base.en) and re-rendered with another seed (up to 4 tries) if the words
   do not come through; the best try is kept. Rendered lines are cached in cache_dir by text, so a stopped run carries on where it left off.
   Needs Python 3.12:  uv venv -p 3.12 tools/.venv && VIRTUAL_ENV=tools/.venv uv pip install chatterbox-tts faster-whisper "setuptools<81"
   (setuptools < 81 for the watermarker's pkg_resources). Models come from Hugging Face; set HF_HUB_DISABLE_XET=1 where only huggingface.co is reachable."""
import difflib, hashlib, json, os, re, shutil, sys, time, warnings
warnings.simplefilter('ignore')
import torch, torchaudio as ta, numpy as np
from chatterbox.tts import ChatterboxTTS
from faster_whisper import WhisperModel
ref, cache, jobs = sys.argv[1], sys.argv[2], json.load(open(sys.argv[3]))
# optional "k n": a helper that only fills the cache with every n-th line from k (run a few beside the main run to use more cores)
helper = len(sys.argv) > 5 and (int(sys.argv[4]), int(sys.argv[5]))
os.makedirs(cache, exist_ok=True)
# the look Thomas picked (sample "natural 2"): little acting, slow, plain
EX, CFG = 0.35, 0.3
norm = lambda t: re.sub(r'[^a-z0-9 ]', '', t.lower().replace('-', ' ')).split()
NUM = {'0':'zero','1':'one','2':'two','3':'three','4':'four','5':'five','6':'six','7':'seven','8':'eight','9':'nine','10':'ten','11':'eleven','12':'twelve'}
words = lambda t: [NUM.get(w, w) for w in norm(t)]
m = ChatterboxTTS.from_pretrained(device='cpu'); asr = WhisperModel('base.en', device='cpu', compute_type='int8')
def score(text, w):
    a = ta.functional.resample(w, m.sr, 16000).squeeze().numpy().astype(np.float32)
    heard = ' '.join(s.text for s in asr.transcribe(a, beam_size=3, language='en')[0])
    return difflib.SequenceMatcher(None, words(text), words(heard)).ratio(), heard
t0 = time.time(); low = []
for i, (text, out) in enumerate(jobs):
    if helper and i % helper[1] != helper[0]: continue
    key = os.path.join(cache, hashlib.sha1(('%s|%s|%s|' % (EX, CFG, os.path.getsize(ref)) + text).encode()).hexdigest()[:16] + '.wav')
    if not os.path.exists(key):
        best = None
        for seed in range(1, 5):
            torch.manual_seed(seed)
            w = m.generate(text, audio_prompt_path=ref, exaggeration=EX, cfg_weight=CFG)
            s, heard = score(text, w)
            if not best or s > best[0]: best = (s, w, heard)
            if s >= 0.9: break
        ta.save(key + '.tmp.wav', best[1], m.sr); os.replace(key + '.tmp.wav', key)
        if best[0] < 0.9: low.append((round(best[0], 2), text, best[2]))
    if helper: continue
    shutil.copy(key, out)
    print('  %d / %d  %.0f min' % (i + 1, len(jobs), (time.time() - t0) / 60), flush=True)
if low:
    print('lines the recogniser did not fully hear (best try kept):')
    for l in sorted(low): print('  ', l)
