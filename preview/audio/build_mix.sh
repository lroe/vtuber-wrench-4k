#!/usr/bin/env bash
# Rebuild the preview SFX stem and the final narration+music+SFX mix.
set -euo pipefail
cd "$(dirname "$0")/../.."   # project root (mark1)

PY="${PYTHON:-python3}"
if [ -x /home/jeevankumar/.venvs/earshot/bin/python ]; then
  PY=/home/jeevankumar/.venvs/earshot/bin/python
fi

if [ ! -f preview/audio/music_bg.wav ]; then
  echo "building music bed from source/background_music.mp3"
  ffmpeg -y -v error -stream_loop -1 -i preview/audio/source/background_music.mp3 \
    -t 668.76 \
    -af "highpass=f=40,lowpass=f=1400,afade=t=in:st=0:d=3,afade=t=out:st=665.7:d=3.06,loudnorm=I=-18:TP=-4:LRA=7" \
    -ar 48000 -ac 2 preview/audio/music_bg.wav
fi

"$PY" preview/audio/build_sfx_stem.py

ffmpeg -y -v error \
  -i audio.wav \
  -i preview/audio/music_bg.wav \
  -i preview/audio/sfx_stem.wav \
  -filter_complex "\
[0:a]aresample=48000,pan=stereo|c0=c0|c1=c0,volume=-1dB,asplit=2[voice][sc];\
[1:a]aresample=48000[music];\
[music][sc]sidechaincompress=threshold=0.05:ratio=4:attack=25:release=350:makeup=1.15[duck];\
[2:a]aresample=48000[s];\
[voice][duck][s]amix=inputs=3:normalize=0:duration=longest,\
alimiter=limit=0.891:level=false:latency=true,apad=whole_dur=668.76[out]" \
  -map "[out]" -c:a pcm_s24le preview/audio/mix.wav

ffmpeg -y -v error -i preview/audio/mix.wav \
  -c:a aac -b:a 192k -ar 48000 -movflags +faststart preview/audio/mix.m4a

echo "wrote preview/audio/mix.m4a"
