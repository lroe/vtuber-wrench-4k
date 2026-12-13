#!/usr/bin/env bash
# Rebuild the preview SFX stem and the final mix.
# Background music: the raw provided track, constant linear 0.25, no ducking,
# no filters, no octave layer.
set -euo pipefail
cd "$(dirname "$0")/../.."   # project root (mark1)

PY="${PYTHON:-python3}"
if [ -x /home/jeevankumar/.venvs/earshot/bin/python ]; then
  PY=/home/jeevankumar/.venvs/earshot/bin/python
fi

"$PY" preview/audio/build_sfx_stem.py

# mastering gain used to hit the requested final loudness; adjust if needed
MIX_GAIN_DB="${MIX_GAIN_DB:-0.05}"

ffmpeg -y -v error \
  -i audio.wav \
  -stream_loop -1 -i preview/audio/source/background_music.mp3 \
  -i preview/audio/sfx_stem.wav \
  -filter_complex "\
[0:a]aresample=48000,pan=stereo|c0=c0|c1=c0[nar];\
[1:a]aresample=48000,volume=0.25,atrim=0:668.76,asetpts=PTS-STARTPTS[music];\
[2:a]aresample=48000[sfx];\
[nar][music][sfx]amix=inputs=3:normalize=0:duration=longest,\
volume=${MIX_GAIN_DB}dB,\
alimiter=limit=0.912:level=false:latency=true,apad=whole_dur=668.76[out]" \
  -map "[out]" -t 668.76 -c:a pcm_s24le preview/audio/mix.wav

ffmpeg -y -v error -i preview/audio/mix.wav \
  -c:a aac -b:a 192k -ar 48000 -movflags +faststart preview/audio/mix.m4a

echo "wrote preview/audio/mix.m4a (music raw x0.25, mix gain ${MIX_GAIN_DB} dB)"
