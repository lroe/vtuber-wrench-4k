#!/usr/bin/env python3
"""Build the SFX stem for the VTuber preview.

Reads scene_sync.js for beat/lens cuts, places the projector, camera-cut,
scene-tick, pixel-text, warp and finale cues on a 48 kHz timeline.
"""
import csv
import json
import os

import numpy as np
import soundfile as sf
import soxr

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUD = os.path.join(ROOT, 'audio')
SFX = os.path.join(AUD, 'sfx')
DUR = 668.76
SR = 48000

sync_raw = open(os.path.join(ROOT, 'js', 'data', 'scene_sync.js')).read()
sync = json.loads(sync_raw[sync_raw.index('{'):sync_raw.rindex(';')])
beats = sync['beats']


def load(path, target_sr=SR):
    data, sr = sf.read(path, always_2d=True, dtype='float32')
    if data.shape[1] == 1:
        data = np.repeat(data, 2, axis=1)
    elif data.shape[1] > 2:
        data = data[:, :2]
    if sr != target_sr:
        data = soxr.resample(data, sr, target_sr)
    return np.ascontiguousarray(data, dtype=np.float32)


# --------------------------------------------------------------- cue lists
cues = []

# 1. projector deploys after "Look closely at a"
cues.append({'t': 0.90, 'file': 'projector_deploy.wav', 'db': 4.0,
             'label': 'projector deploy'})

# 2. lens cuts (hard cuts) from the scene sync
lens_timeline = []
for b in beats:
    for e in b['lenses']:
        lens_timeline.append((e['t'], e['kind']))
lens_timeline.sort()
cuts = []
prev = None
for t, kind in lens_timeline:
    if prev is not None and kind != prev:
        cuts.append((t, kind))
    prev = kind

# every camera-mode change gets a whoosh; the sound depends on the move
for t, kind in cuts:
    if kind == 'close':
        cues.append({'t': t, 'file': 'whoosh_fast_in.wav', 'db': -14.0,
                     'label': 'whoosh into close'})
    elif kind == 'focus':
        if t < 10.0:
            cues.append({'t': t, 'file': 'whoosh_pass.wav', 'db': -12.0,
                         'label': 'whoosh into projector'})
        else:
            cues.append({'t': t, 'file': 'whoosh_back_short.wav', 'db': -13.0,
                         'label': 'whoosh back to projector'})
    elif kind == 'avatar':
        cues.append({'t': t, 'file': 'whoosh_finale.wav', 'db': -12.0,
                     'label': 'whoosh to avatar finale'})

# 4. pixel-label reveals (skip the two covered by bigger hits)
text_cues = [
    (66.97, '2% CODING GENES'),
    (89.68, 'EVO 2'),
    (102.78, '9 TRILLION LETTERS'),
    (150.60, 'BRCA1 >90%'),
    (224.52, '167M CELLS'),
    (233.38, '100M EXPERIMENTS'),
    (249.70, '+30-50% SIGNAL'),
    (255.98, '10,000 TESTS'),
    (310.00, 'PERTURB-AI'),
    (358.04, '32 MINUTES'),
    (406.84, 'REWIND THE TAPE'),
    (419.96, 'YAMANAKA FACTORS'),
    (501.64, 'IDENTITY PRESERVED'),
    (510.52, 'ER-100'),
    (591.44, 'HUMAN BODY SPEED'),
    (640.90, 'READ SIMULATE ENGINEER'),
]
for t, label in text_cues:
    cues.append({'t': t, 'file': 'text_blip.wav', 'db': -18.0,
                 'label': 'text ' + label})

# 5. warp-speed drop under the escape-velocity reveal (not the opening)
cues.append({'t': 550.90, 'file': 'warp_escape.wav', 'db': -12.0,
             'label': 'escape velocity warp'})

# 6. finale low boom
cues.append({'t': 665.70, 'file': 'finale_boom.wav', 'db': -10.0,
             'label': 'finale boom'})

# --------------------------------------------------------------- mix stem
n_total = int(round(DUR * SR))
stem = np.zeros((n_total, 2), dtype=np.float32)
rows = []

for c in cues:
    path = os.path.join(SFX, c['file'])
    data = load(path)
    start = int(round(c['t'] * SR))
    if start >= n_total:
        continue
    end = min(n_total, start + len(data))
    data = data[:end - start]
    gain = 10.0 ** (c['db'] / 20.0)
    stem[start:end] += data * gain
    rows.append({
        'time_s': f"{c['t']:.3f}",
        'label': c['label'],
        'sound': c['file'],
        'gain_db': f"{c['db']:.1f}",
        'duration_s': f"{len(data) / SR:.3f}",
    })
    print(f"{c['t']:8.2f}  {c['db']:+6.1f} dB  {c['file']:22s}  {c['label']}")

peak = float(np.max(np.abs(stem)))
print(f"\nSFX stem peak: {20 * np.log10(max(peak, 1e-9)):.2f} dBFS")
sf.write(os.path.join(AUD, 'sfx_stem.wav'), stem, SR, subtype='PCM_24')

with open(os.path.join(AUD, 'sfx_cues.csv'), 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=['time_s', 'label', 'sound', 'gain_db', 'duration_s'])
    w.writeheader()
    w.writerows(sorted(rows, key=lambda r: float(r['time_s'])))

print('wrote audio/sfx_stem.wav and audio/sfx_cues.csv')
