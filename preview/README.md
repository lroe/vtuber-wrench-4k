# Local preview — *Stop Swinging a Wrench in the Dark*

A VTuber explainer using the alien-room mockup and the 42 projected chalkboard
scenes. This is a **localhost preview, not a render**. There is no frame dump
and no MP4 export here.

## Run it

```bash
cd /home/jeevankumar/Videos/mark1
python3 preview/serve.py 8010
```

Open **http://127.0.0.1:8010/preview/**

> Use `serve.py`, not `python3 -m http.server`. The preview server supports
> HTTP Range requests, which the browser needs to seek inside `audio/mix.m4a`.

## What you see

- **0:00–0.9 — avatar only.** The projector is still retracted; the right window is open space.
- **0.9s — projector loads.** It unfolds and is on screen by ~1.4s, before the
  narration reaches “single human cell” (1.56s). The B01 bubble is already there.
- **2.95s — hard cut.** “human cell” ends at 2.74s; the camera cuts to the
  projector immediately after. From here on the screen is the show.
- **8.12s — the cell interior cuts in.** The B02 scene takes over the screen
  while the camera stays in projector focus.
- The avatar/close-up shots return only for the dry punchlines and the finale.

The camera uses **only the three exact shots baked into
`ASSETS/characterInRoom/mainPose.html`**:

| Shot | Zoom | Centre | Used for |
|---|---|---|---|
| Avatar / room | `1.155` | `1934.7, 311.7` | cold open, finale |
| Character close | `1.820` | `1639.5, 414.1` | reaction punchlines |
| Projector focus | `1.695` | `2104, 286` | ~94% of the runtime |

Every change is a **hard cut** — no camera zooms, no fades, no cross-dissolves.
The avatar shot is the exported mockup crop, so the desk/table is below frame.

## Timeline

`scene_sync.js` is generated from the whisper word alignment, not from the old
estimated beat timestamps. Beat starts are sentence starts in the narration.
The old storyboard compressed 11:08 into 9:07; this map covers the full 668.76s.

| File | What it is |
|---|---|
| `preview/js/data/scene_sync.js` | 42 beats: start/end, planned duration, camera cues, title, cue line |
| `preview/js/data/lipsync.js` | 1,638 word start/end pairs for the mouth |
| `preview/scene_sync.csv` | readable beat/shot table |
| `chalkboard_scenes/B*.html` | scenes, with title plaques hidden and sync hooks added |

Earshot check against the narration: **74% of scene cuts land within 100 ms**
of an audio onset, median offset **41 ms**. The remaining cuts start on soft
consonants or over the music bed; the whisper timing is still the speech start.

## Sound

The preview plays **`preview/audio/mix.m4a`** — narration + the provided
`Videos/backgroundmusic` track, sidechain-ducked under the voice, + SFX.

- **Music**: the provided track, looped to 668.76 s, **-18 LUFS pre-duck**,
  high-pass 40 Hz / low-pass 1400 Hz. Sidechain: threshold 0.05, ratio 4:1,
  release 350 ms, makeup 1.15. It ducks about **10 dB** under narration and
  swells back in the pauses.
- **SFX**: projector roll at **0.9s** (now **+4 dB**, reduced), a passing swoosh
  into focus at **2.95s**, short fast whooshes on cuts to close, a different
  short swoosh back to focus, a heavy whoosh for the finale avatar, tiny blips
  on pixel labels, warp at 550.9s, finale boom. No slide ticks or shutters.
- **Measured final mix**: **-16.9 LUFS integrated**, true peak **-1.6 dBTP**
  (earshot). Music under speech sits around -26 LUFS; in pauses it returns to
  about -16 LUFS.
- Cue sheet: `preview/audio/sfx_cues.csv`. Rebuild: `preview/audio/build_mix.sh`.
  Full audio notes: `preview/audio/README.md`.

## Scene cleanup

- The big bordered title plaques (`.plaque`) and the chapter title overlay
  (`#titlePlaque`) are hidden. The projector housing is the only frame.
- The optional chalkboard border (`#stage.framed`) is disabled.
- Diagram labels that the narration actually names (`STRAW VIEW`,
  `WHOLE CHAPTER`, `READ / SIMULATE / MAP`, etc.) are kept.
- Key data moments now get **pixel-font text drawn inside the scene canvas**,
  timed to the exact narration word:
  B01 keeps one static pixel label, `SINGLE HUMAN CELL`, for the whole scene;
  B02 has no overlay text. Later data labels include:
  `2% CODING GENES`, `EVO 2`, `9 TRILLION LETTERS`, `BRCA1 >90% ACCURATE`,
  `167M CELLS` → `100M EXPERIMENTS`, `+30–50% SIGNAL`, `10,000 TESTS`,
  `PERTURB-AI`, `32 MINUTES`, `REWIND THE TAPE`, `YAMANAKA FACTORS`,
  `IDENTITY PRESERVED`, `ER-100`, `ESCAPE VELOCITY`, `HUMAN BODY SPEED`,
  `READ · SIMULATE · ENGINEER`, `OUT OF THE DARK`.

## Performance / heat

The preview is a live canvas compositor, not a video. It is now capped and parked:

- Scene canvases, the director and lip-sync render at **30 fps**.
- A **paused or hidden scene stops its animation loop** completely; a preload
  draws one held frame and sleeps.
- On every camera cut the **old scene is paused**; only one scene animates.
- The room, starfield and lip loops **stop when the player is paused/hidden**.
- The iframe brightness filter and all backdrop blurs are removed.
- Static dithered backgrounds, horizon floors and HUD grids are **cached as
  offscreen canvases** instead of redrawing tens of thousands of 1×1 fills per
  frame. This was the biggest canvas-CPU win.

For frame checks, `?still=1&t=...` draws one held frame and sleeps, so it is
safe to leave open. If the machine still gets hot, the next step is a one-time
pre-rendered MP4 (normal video playback) or a lower internal projector
resolution.

## Controls

| Key | Action |
|---|---|
| `Space` | play / pause |
| `←` `→` | seek 5s (`Shift` 15s) |
| `M` | mute |
| `F` | lock projector focus |
| `A` | lock avatar shot |
| `Esc` | release a locked shot / exit fullscreen |
| `H` | hide the preview UI |
| `R` | restart |

URL parameters for checking a frame:

```
/preview/?still=1&hud=0&t=551
```

`still` pauses on that timestamp, `hud=0` hides the preview controls.
`t` works in the normal player too (it seeks on load).
