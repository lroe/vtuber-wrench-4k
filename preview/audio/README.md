# Preview audio

The preview plays **`audio/mix.m4a`**: narration + the raw provided background
track at constant 0.25 + SFX.

## Final levels

| Stem / mix | Integrated loudness | True peak |
|---|---|---|
| Original narration (`audio.wav`) | -17.2 LUFS | -0.9 dBTP |
| Raw background track at 0.25 | about -25.9 LUFS | — |
| SFX stem (`sfx_stem.wav`) | events | -12.4 dBFS peak |
| **Master WAV (`mix.wav`)** | **-17.2 LUFS** | **-0.8 dBTP** |
| Distribution `mix.m4a` (AAC) | -17.2 LUFS | -0.5 dBTP |

The WAV master is exactly **-17.2 LUFS / -0.8 dBTP**, with no clipped samples.
The AAC version overshoots by ~0.3 dB in true peak, still below 0 dBTP and not
clipped.

## Background music

- Source: the exact track from
  `ASSETS/SFX/space travel background music/fronbondi_skegs-sfx-deep-space-travel-ambience-03-background-sound-effect-358469.mp3`
  (copied verbatim to `source/background_music.mp3`).
- Raw track, looped to 668.76 s.
- **Constant linear gain 0.25** (about -12 dB).
- **No ducking. No high-pass/low-pass. No pitch or octave layer. No fades.**
- The final mix has a small +0.05 dB mastering trim to land on -17.2 LUFS.

## SFX

| Time | Sound | Level |
|---|---|---|
| 0.90 | old projector roll, first 2 s + fade | +4 dB |
| 2.95 | whoosh into projector | -12 dB |
| every cut to close | short fast whoosh in | -14 dB |
| every cut back to focus | short swoosh out | -13 dB |
| cut to the avatar finale | heavy whoosh | -12 dB |
| every pixel-label reveal | tiny UI blip | -18 dB |
| 550.90 | warp-speed sub drop | -12 dB |
| 665.70 | finale low boom | -10 dB |

No slide-change ticks. No camera shutters.

## Rebuild

```bash
preview/audio/build_mix.sh
```

This regenerates `sfx_stem.wav`, `mix.wav`, and `mix.m4a`. The background track
is read directly from `source/background_music.mp3` at `volume=0.25`; there is
no generated music bed and no ducking filter.
