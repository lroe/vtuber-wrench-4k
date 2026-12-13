# Preview audio

The preview plays **`audio/mix.m4a`**. It is the narration + the provided
background-music track (sidechain-ducked under the voice) + the SFX stem.

## Levels (earshot measurements)

| Stem / mix | Integrated loudness | True peak |
|---|---|---|
| Original narration (`audio.wav`) | -17.2 LUFS | -0.9 dBTP |
| Background music, pre-duck (`music_bg.wav`) | **-18.0 LUFS** | -4.0 dBTP |
| Music under speech (ducked) | ~-26 LUFS | — |
| Music in pauses | ~-16 LUFS | — |
| SFX stem (`sfx_stem.wav`) | events | -12.4 dBFS peak |
| **Final mix** (`mix.m4a`) | **-16.9 LUFS** | -1.6 dBTP |

The music ducks about **10 dB** under the voice and swells back up in the
pauses. That is the sidechain: threshold `0.05`, ratio `4:1`, attack `25 ms`,
release `350 ms`, makeup `1.15`.

## Music

- The whole bed is **`source/background_music.mp3`** — the track from
  `Videos/backgroundmusic`.
- 152.04 s, looped to 668.76 s.
- 3 s fade-in, 3 s fade-out.
- High-pass 40 Hz, low-pass 1400 Hz so it sits under the voice.
- Pre-duck level **-18 LUFS**.
- Warp-speed is **not** used as the bed; it appears once at 550.9 s under
  “escape velocity”.

## SFX

| Time | Sound | Level |
|---|---|---|
| 0.90 | old projector roll, first 2 s + fade | **+4 dB** |
| 2.95 | whoosh into projector | -12 dB |
| every cut to close | short fast whoosh in | -14 dB |
| every cut back to focus | short swoosh out | -13 dB |
| cut to the avatar finale | heavy whoosh | -12 dB |
| every pixel-label reveal | tiny UI blip | -18 dB |
| 550.90 | warp-speed sub drop | -12 dB |
| 665.70 | finale low boom | -10 dB |

No slide-change ticks. No camera shutters. The projector roll was reduced from
+12 to **+4 dB** on request.

Earshot hears the intro roll as *“a printer printing”* under the voice, and the
550.9 s reveal as *“sub bass drop / soft air whoosh”*.

## Rebuild

```bash
preview/audio/build_mix.sh
```

This regenerates `sfx_stem.wav`, `music_bg.wav` (if missing), and `mix.m4a`.
`music_bg.wav` is a generated 123 MB WAV and is ignored by git. The source
background track and narration are included in the repo.

To taste-adjust the music, change the sidechain values in `build_mix.sh`.
