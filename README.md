# Stop Swinging a Wrench in the Dark — VTuber explainer

A localhost VTuber explainer with an alien-room avatar, a projector screen, and
42 pixel-art chalkboard scenes. It renders to **4K** in Google Colab.

## Preview locally

```bash
python3 preview/serve.py 8010
```

Open **http://127.0.0.1:8010/preview/**

Use the preview server, not `python3 -m http.server`; the browser needs HTTP
Range requests to seek the audio.

Controls: `Space` play/pause, `←`/`→` seek, `F` focus, `A` avatar, `M` mute,
`H` hide UI. URL frame check: `/preview/?still=1&hud=0&t=551`.

## 4K render in Colab

Open **`colab/render_4k.ipynb`** in Google Colab.

The first code cell mounts Google Drive. The notebook then installs Playwright,
clones this repo, renders 3840×2160 at 30 fps with live progress, muxes the audio,
and saves `MyDrive/vtuber_4k/vtuber_wrench_4k.mp4`.

A full render is roughly 3–6 hours on a Colab CPU; use a High-RAM runtime.
Set `TEST_SECONDS = 10` in the render cell for a smoke test.

## Audio

`preview/audio/mix.m4a` is the master:

- narration from `audio.wav`
- the raw provided background track, looped at a constant **0.25** linear gain
  (no ducking, no filters, no pitch/octave layer)
- projector roll, camera-cut whooshes, pixel-label blips, warp and finale boom
- master: **-17.2 LUFS / -0.8 dBTP**, no clipped samples

Details and levels: `preview/audio/README.md`. Rebuild with
`preview/audio/build_mix.sh` (the 123 MB generated music bed is git-ignored).

## What is in here

| Path | What |
|---|---|
| `preview/index.html` | the alien room + projector + avatar + timeline |
| `preview/js/preview/` | director, lip sync, camera/scene logic |
| `preview/audio/` | mix, SFX, background-music source, build scripts |
| `chalkboard_scenes/` | 42 cleaned scene pages |
| `colab/render_4k.ipynb` | Drive-first 4K render notebook |
| `scene_sync.csv` | 42 beats retimed to the real narration |
| `audio.wav` | narration reference |

The preview is capped at 30 fps, stops hidden/paused scene loops, keeps only one
live scene, and caches static dithered/grid/floor backgrounds so it does not
heat the machine.
