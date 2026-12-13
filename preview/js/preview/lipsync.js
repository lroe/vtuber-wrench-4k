/* ==========================================================================
   Alien mouth — driven by the real narration track (audio.wav).
   The Web Audio analyser gives the loudness; the word alignment gates the
   mouth so it stays shut between sentences.
   ========================================================================== */
(function () {
  'use strict';

  const avatar = document.getElementById('alienSvg');
  const narration = document.getElementById('master-audio');
  const words = (window.LIPSYNC && window.LIPSYNC.words) || [];

  const MOUTH_SEQUENCE = ['closed', 'small', 'mid', 'wide', 'small'];
  const analysers = new WeakMap();
  let audioCtx = null;
  let mouth = 'closed';
  let mouthLevel = 0;
  let lastMouthAt = 0;
  let fallbackIndex = 0;

  function setMouth(state) {
    if (!avatar || state === mouth) return;
    mouth = state;
    avatar.dataset.mouth = state;
  }

  function unlockAudio() {
    if (!audioCtx) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      audioCtx = new AudioCtor();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(function () {});
    return audioCtx;
  }

  function analyserFor(media) {
    if (!media) return null;
    if (analysers.has(media)) return analysers.get(media);
    const ac = unlockAudio();
    if (!ac) return null;
    try {
      const source = ac.createMediaElementSource(media);
      const analyser = ac.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.55;
      source.connect(analyser);
      analyser.connect(ac.destination);
      const entry = { analyser: analyser, buffer: new Uint8Array(analyser.fftSize) };
      analysers.set(media, entry);
      return entry;
    } catch (err) {
      console.warn('Lip-sync: analyser unavailable', err);
      analysers.set(media, null);
      return null;
    }
  }

  function rms(entry) {
    entry.analyser.getByteTimeDomainData(entry.buffer);
    let sum = 0;
    for (let i = 0; i < entry.buffer.length; i++) {
      const v = (entry.buffer[i] - 128) / 128;
      sum += v * v;
    }
    return Math.sqrt(sum / entry.buffer.length);
  }

  /* words = [[start, end], ...] sorted by start */
  function inWord(t) {
    if (!words.length) return true;
    const grace = 0.1;
    let lo = 0, hi = words.length - 1, idx = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (words[mid][0] <= t) { idx = mid; lo = mid + 1; }
      else hi = mid - 1;
    }
    if (idx >= 0 && t <= words[idx][1] + grace) return true;
    if (idx + 1 < words.length && words[idx + 1][0] - t <= grace) return true;
    return false;
  }

  function mouthFromLevel(level) {
    if (level > 0.115) return 'round';
    if (level > 0.075) return 'wide';
    if (level > 0.045) return 'mid';
    if (level > 0.022) return 'small';
    return 'closed';
  }

  function mediaPlaying(media) {
    return !!media && !media.paused && !media.ended && media.readyState >= 2;
  }

  let lastLipAt = 0;
  function lipLoop(now) {
    if (window.RENDER_MODE) return;
    if (now - lastLipAt < 33) {
      requestAnimationFrame(lipLoop);
      return;
    }
    lastLipAt = now;
    const narrating = mediaPlaying(narration);
    if (!narrating) {
      mouthLevel = 0;
      setMouth('closed');
      setTimeout(function () { requestAnimationFrame(lipLoop); }, 250);
      return;
    }
    let active = false;
    let target = 0;

    if (narrating) {
      const entry = analyserFor(narration);
      active = true;
      if (entry) {
        target = inWord(narration.currentTime) ? rms(entry) : 0;
      } else if (now - lastMouthAt > 120) {
        lastMouthAt = now;
        fallbackIndex = (fallbackIndex + 1) % MOUTH_SEQUENCE.length;
        setMouth(MOUTH_SEQUENCE[fallbackIndex]);
        requestAnimationFrame(lipLoop);
        return;
      }
    }

    if (active) {
      mouthLevel = mouthLevel * 0.55 + target * 0.45;
      if (now - lastMouthAt > 75) {
        lastMouthAt = now;
        setMouth(mouthFromLevel(mouthLevel));
      }
    } else {
      mouthLevel = 0;
      setMouth('closed');
    }
    requestAnimationFrame(lipLoop);
  }

  if (narration) {
    narration.addEventListener('play', function () {
      unlockAudio();
      analyserFor(narration);
    });
    narration.addEventListener('pause', function () {
      mouthLevel = 0;
      setMouth('closed');
    });
    narration.addEventListener('ended', function () {
      mouthLevel = 0;
      setMouth('closed');
    });
  }

  window.AlienVoice = {
    audio: narration,
    play: function () { if (narration) narration.play().catch(function () {}); },
    pause: function () { if (narration) narration.pause(); },
    setMouth: setMouth,
    setMouthAt: function (t) {
      if (!inWord(t)) { setMouth('closed'); return; }
      const seq = ['small', 'mid', 'wide', 'mid', 'small', 'round'];
      setMouth(seq[Math.floor(t * 11) % seq.length]);
    },
    isNarrating: function () { return mediaPlaying(narration); }
  };

  requestAnimationFrame(lipLoop);
}());
