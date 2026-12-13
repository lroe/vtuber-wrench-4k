/* ==========================================================================
   VTuber explainer director — localhost preview
   Master clock = audio.wav. Scenes are loaded into the room's projector at
   the exact narration beat; the camera cuts between the room (avatar) and
   projector focus (board only) on the storyboard's shot list.
   ========================================================================== */
(function () {
  'use strict';

  const SYNC = window.SCENE_SYNC;
  if (!SYNC || !window.Mockup) {
    console.error('Preview: missing scene_sync.js or room runtime');
    return;
  }

  const BEATS = SYNC.beats;
  const DURATION = SYNC.duration;
  const audio = document.getElementById('master-audio');
  const params = new URLSearchParams(location.search);
  const frames = [
    document.getElementById('scene-frame-a'),
    document.getElementById('scene-frame-b')
  ];

  /* ------------------------------------------------------------- lenses */
  // Exact camera positions baked into the alien-room template.
  const LENSES = {
    avatar: { zoom: 1.155, cx: 1934.7, cy: 311.7 },  // exported mockup camera
    close:  { zoom: 1.820, cx: 1639.5, cy: 414.1 },  // template character focus
    focus:  { zoom: 1.695, cx: 2104.0, cy: 286.0 }   // template projector focus
  };
  const LENS_LABEL = {
    avatar: 'AVATAR · ROOM',
    close: 'AVATAR · CLOSE',
    focus: 'PROJECTOR'
  };

  const INTRO_DEPLOY_AT = 0.90;   // projector is loaded before "single human cell"

  let cam = { ...LENSES.avatar };
  let currentLens = null;
  let forcedLens = null;
  let avatarHidden = false;
  let projectorDeployed = false;

  let activeBeat = -1;
  let activeIdx = 0;
  let preloadedFor = -1;
  let started = false;
  let ended = false;
  let stillMode = params.get('still') === '1';
  const renderMode = params.get('render') === '1';
  let uiPinned = params.get('hud') !== '0';

  const el = {
    badge: document.getElementById('preview-badge'),
    ui: document.getElementById('preview-ui'),
    pp: document.getElementById('pp'),
    time: document.getElementById('time'),
    scrub: document.getElementById('scrub'),
    fill: document.getElementById('scrub-fill'),
    buffer: document.getElementById('scrub-buffer'),
    knob: document.getElementById('scrub-knob'),
    beatChip: document.getElementById('beat-chip'),
    beatId: document.getElementById('beat-id'),
    beatTitle: document.getElementById('beat-title'),
    beatCue: document.getElementById('beat-cue'),
    lensChip: document.getElementById('lens-chip'),
    lensText: document.getElementById('lens-text'),
    mute: document.getElementById('mute'),
    fs: document.getElementById('fs'),
    start: document.getElementById('start-screen'),
    playBtn: document.getElementById('play-btn'),
    end: document.getElementById('end-screen'),
    replay: document.getElementById('replay-btn')
  };

  /* ------------------------------------------------------------- helpers */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function beatIndexAt(t) {
    for (let i = BEATS.length - 1; i >= 0; i--) {
      if (t >= BEATS[i].start - 0.0005) return i;
    }
    return 0;
  }

  function fmt(t) {
    t = Math.max(0, t);
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    return m + ':' + String(s).padStart(2, '0');
  }

  function activeFrame() { return frames[activeIdx]; }
  function spareFrame() { return frames[1 - activeIdx]; }

  function post(frame, msg) {
    try {
      if (frame && frame.contentWindow) frame.contentWindow.postMessage(msg, '*');
    } catch (err) { /* iframe not ready */ }
  }

  function sceneOffset() {
    const beat = BEATS[activeBeat];
    if (!beat) return 0;
    return Math.max(0, Math.min(beat.dur, (audio.currentTime || 0) - beat.start));
  }

  function startScene(frame, play) {
    const beatAtCall = activeBeat;
    const fire = function () {
      if (activeBeat !== beatAtCall) return;
      post(frame, { type: 'scene-seek', t: sceneOffset() });
      if (play) post(frame, { type: 'scene-play' });
    };
    if (frame.dataset.ready === '1') fire();
    else frame.addEventListener('load', fire, { once: true });
  }

  function sceneUrl(beat, offset, hold) {
    return '../chalkboard_scenes/' + beat.file +
      '?d=' + beat.dur.toFixed(3) +
      '&t=' + Math.max(0, offset).toFixed(3) +
      '&hold=' + (hold ? '1' : '0') +
      '&v=4';
  }

  function loadScene(frame, beat, offset, hold, done) {
    frame.dataset.beat = beat.id;
    frame.dataset.preloadFor = '';
    frame.dataset.ready = '0';
    frame.onload = function () {
      frame.dataset.ready = '1';
      if (typeof done === 'function') done();
    };
    frame.src = sceneUrl(beat, offset, hold);
  }

  /* ------------------------------------------------------------- camera */
  // Hard cuts only. The camera lands on one of the template's exact shots.
  function setLens(kind, force) {
    if (!kind) kind = 'avatar';
    if (!LENSES[kind]) kind = 'avatar';
    if (kind === currentLens && !force) return;
    currentLens = kind;
    cam = { ...LENSES[kind] };
    applyCamera();
    updateLensChip(kind);
    setAvatarVisible(kind !== 'focus');
    document.body.classList.toggle('projector-focus', kind === 'focus');
    document.body.classList.toggle('focus-complete', kind === 'focus');
  }

  function applyCamera() {
    window.Mockup.setCamera({
      zoom: +cam.zoom.toFixed(4),
      cx: +cam.cx.toFixed(2),
      cy: +cam.cy.toFixed(2)
    });
  }

  function setAvatarVisible(visible) {
    avatarHidden = !visible;
    document.body.classList.toggle('avatar-hidden', avatarHidden);
  }

  /* --------------------------------------------------------- projector */
  function deployProjector(instant) {
    if (projectorDeployed) {
      const layer = document.getElementById('projector-layer');
      if (layer) layer.classList.add('visible');
      return;
    }
    projectorDeployed = true;
    try {
      if (typeof setProjector === 'function') setProjector(true);
    } catch (err) { /* runtime guard */ }
    if (instant) {
      setTimeout(function () {
        const layer = document.getElementById('projector-layer');
        if (layer) layer.classList.add('visible');
      }, 280);
    }
  }

  function retractProjector() {
    projectorDeployed = false;
    try {
      if (typeof setProjector === 'function') setProjector(false);
    } catch (err) { /* runtime guard */ }
    const layer = document.getElementById('projector-layer');
    if (layer) layer.classList.remove('visible');
  }

  function updateLensChip(kind) {
    if (!el.lensChip) return;
    el.lensChip.dataset.lens = kind;
    el.lensText.textContent = LENS_LABEL[kind] || kind.toUpperCase();
  }

  /* -------------------------------------------------------------- scenes */
  function applyLensAt(t) {
    if (forcedLens) {
      setLens(forcedLens, false);
      return;
    }
    const beat = BEATS[activeBeat];
    if (!beat) return;
    let ev = beat.lenses[0];
    for (let i = 0; i < beat.lenses.length; i++) {
      if (t + 0.0005 >= beat.lenses[i].t) ev = beat.lenses[i];
    }
    setLens(ev.kind, false);
  }

  function transitionTo(i) {
    if (i === activeBeat) return;
    activeBeat = i;
    preloadedFor = -1;
    const beat = BEATS[i];
    const next = spareFrame();
    const already = next.dataset.beat === beat.id && next.dataset.ready === '1' && next.dataset.preloadFor === String(i);

    if (already) {
      activateFrame(next);
      return;
    }

    loadScene(next, beat, 0, true, function () {
      if (beatIndexAt(audio.currentTime) !== i) return;
      activateFrame(next);
    });
  }

  function activateFrame(frame) {
    const old = activeFrame();
    if (old && old !== frame) post(old, { type: 'scene-pause' });
    frame.classList.add('active');
    old.classList.remove('active');
    activeIdx = frames.indexOf(frame);
    preloadedFor = -1;
    startScene(frame, !audio.paused);
    if (audio.paused) post(frame, { type: 'scene-pause' });
  }

  function maybePreload(i, t) {
    if (i + 1 >= BEATS.length) return;
    const remain = BEATS[i].end - t;
    if (remain > 5.0 || remain < 0) return;
    if (preloadedFor === i + 1) return;
    const next = spareFrame();
    const beat = BEATS[i + 1];
    preloadedFor = i + 1;
    next.dataset.preloadFor = String(i + 1);
    next.dataset.ready = '0';
    next.dataset.beat = beat.id;
    next.onload = function () { next.dataset.ready = '1'; };
    next.src = sceneUrl(beat, 0, true);
  }

  function hardSeek(t, snap) {
    t = clamp(t, 0, DURATION - 0.01);
    const i = beatIndexAt(t);
    const beat = BEATS[i];
    const offset = Math.max(0, t - beat.start);
    activeBeat = i;
    preloadedFor = -1;
    currentLens = null;

    const f = activeFrame();
    const s = spareFrame();
    s.classList.remove('active');
    s.dataset.preloadFor = '';
    f.classList.add('active');

    loadScene(f, beat, offset, true, function () {
      if (beatIndexAt(audio.currentTime) !== i) return;
      startScene(f, !audio.paused);
    });

    // Hard cut to the shot that belongs at this point in the edit.
    const ev = lastLensEvent(beat, t);
    if (ev) setLens(forcedLens || ev.kind, true);

    // Projector is retracted for the cold open, deployed after "Look closely".
    if (t >= INTRO_DEPLOY_AT) deployProjector(true);
    else retractProjector();

    updateUI(t, i);
  }

  function lastLensEvent(beat, t) {
    let ev = beat.lenses[0];
    for (let i = 0; i < beat.lenses.length; i++) {
      if (t + 0.0005 >= beat.lenses[i].t) ev = beat.lenses[i];
    }
    return ev;
  }

  /* --------------------------------------------------------------- clock */
  let lastTickT = -1;
  let lastBeatShown = -1;

  let lastDirectorAt = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    if (now - lastDirectorAt < 32) return;
    lastDirectorAt = now;
    const t = audio.currentTime || 0;
    if (started || stillMode) {
      const i = beatIndexAt(t);
      if (i !== activeBeat) transitionTo(i);
      if (!audio.paused || stillMode) {
        if (!projectorDeployed && t >= INTRO_DEPLOY_AT) deployProjector(false);
        applyLensAt(t);
        maybePreload(i, t);
      }
      if (Math.abs(t - lastTickT) > 0.12 || i !== lastBeatShown) {
        lastTickT = t;
        lastBeatShown = i;
        updateUI(t, i);
      }
    }
  }

  /* ------------------------------------------------------------------ UI */
  function buildTicks() {
    const track = document.getElementById('scrub-track');
    if (!track) return;
    BEATS.forEach(function (b) {
      const tick = document.createElement('div');
      tick.className = 'tick';
      tick.style.left = (b.start / DURATION * 100) + '%';
      track.appendChild(tick);
    });
  }

  function updateUI(t, i) {
    const beat = BEATS[i];
    if (!beat) return;
    const pct = clamp(t / DURATION, 0, 1) * 100;
    if (el.fill) el.fill.style.width = pct + '%';
    if (el.knob) el.knob.style.left = pct + '%';
    if (el.time) el.time.textContent = fmt(t) + ' / ' + fmt(DURATION);
    if (el.beatId) el.beatId.textContent = beat.id;
    if (el.beatTitle) el.beatTitle.textContent = beat.title;
    if (el.beatCue) el.beatCue.textContent = beat.cue;
  }

  function updateBuffer() {
    if (!audio || !el.buffer) return;
    try {
      if (audio.buffered.length && audio.duration) {
        const end = audio.buffered.end(audio.buffered.length - 1);
        el.buffer.style.width = clamp(end / DURATION, 0, 1) * 100 + '%';
      }
    } catch (err) { /* ignore */ }
  }

  /* -------------------------------------------------------------- transport */
  function startPlayback() {
    if (started) return;
    started = true;
    stillMode = false;
    document.body.classList.add('started');
    document.body.classList.remove('ended');
    ended = false;
    audio.play().catch(function (err) {
      console.warn('Preview audio blocked:', err);
    });
    scheduleHide();
  }

  function togglePlay() {
    if (!started) { startPlayback(); return; }
    if (audio.paused) {
      document.body.classList.remove('ended');
      ended = false;
      audio.play().catch(function () {});
    } else {
      audio.pause();
    }
  }

  function seekBy(delta) {
    const t = clamp((audio.currentTime || 0) + delta, 0, DURATION - 0.05);
    audio.currentTime = t;
    if (audio.paused) hardSeek(t, true);
  }

  function setMuted(m) {
    audio.muted = !!m;
    if (el.mute) {
      el.mute.textContent = audio.muted ? 'UNMUTE' : 'MUTE';
      el.mute.setAttribute('aria-pressed', audio.muted ? 'true' : 'false');
    }
  }

  /* ------------------------------------------------------------ scrub bar */
  let scrubbing = false;
  let scrubT = 0;

  function scrubValue(e) {
    const r = el.scrub.getBoundingClientRect();
    const x = clamp((e.clientX - r.left) / r.width, 0, 1);
    return x * DURATION;
  }

  function showScrub(t) {
    const pct = clamp(t / DURATION, 0, 1) * 100;
    if (el.fill) el.fill.style.width = pct + '%';
    if (el.knob) el.knob.style.left = pct + '%';
    if (el.time) el.time.textContent = fmt(t) + ' / ' + fmt(DURATION);
  }

  /* ------------------------------------------------------------------ UI auto-hide */
  let hideTimer = 0;
  function scheduleHide() {
    clearTimeout(hideTimer);
    if (!uiPinned || !started || audio.paused || scrubbing) return;
    hideTimer = setTimeout(function () {
      if (!audio.paused && !scrubbing) document.body.classList.add('ui-hidden');
    }, 2800);
  }
  function showUI() {
    if (!uiPinned) return;
    document.body.classList.remove('ui-hidden');
    scheduleHide();
  }

  /* -------------------------------------------------------------- listeners */
  if (audio) {
    audio.addEventListener('play', function () {
      started = true;
      window.PREVIEW_PAUSED = false;
      document.body.classList.add('started', 'playing');
      document.body.classList.remove('ended');
      ended = false;
      startScene(activeFrame(), true);
      updatePP();
      scheduleHide();
    });
    audio.addEventListener('pause', function () {
      window.PREVIEW_PAUSED = true;
      document.body.classList.remove('playing');
      post(activeFrame(), { type: 'scene-pause' });
      updatePP();
      showUI();
    });
    audio.addEventListener('ended', function () {
      ended = true;
      window.PREVIEW_PAUSED = true;
      document.body.classList.add('ended');
      document.body.classList.remove('playing');
      post(activeFrame(), { type: 'scene-pause' });
      updatePP();
      showUI();
    });
    audio.addEventListener('seeked', function () {
      if (audio.readyState > 0) hardSeek(audio.currentTime, audio.paused);
    });
    audio.addEventListener('progress', updateBuffer);
    audio.addEventListener('loadedmetadata', updateBuffer);
    audio.addEventListener('error', function () {
      console.error('Preview: audio failed to load');
    });
  }

  function updatePP() {
    if (!el.pp) return;
    el.pp.textContent = audio && !audio.paused ? '❚❚' : '▶';
    el.pp.setAttribute('aria-label', audio && !audio.paused ? 'Pause' : 'Play');
  }

  if (el.playBtn) el.playBtn.addEventListener('click', function () {
    el.playBtn.blur();
    startPlayback();
  });
  if (el.pp) el.pp.addEventListener('click', togglePlay);
  if (el.mute) el.mute.addEventListener('click', function () { setMuted(!audio.muted); });
  if (el.replay) el.replay.addEventListener('click', function () {
    audio.currentTime = 0;
    hardSeek(0, true);
    document.body.classList.remove('ended');
    ended = false;
    if (!started) startPlayback();
    else audio.play().catch(function () {});
  });

  if (el.fs) el.fs.addEventListener('click', function () {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(function () {});
    } else {
      document.exitFullscreen && document.exitFullscreen().catch(function () {});
    }
  });

  if (el.scrub) {
    el.scrub.addEventListener('pointerdown', function (e) {
      if (!started && !stillMode) return;
      scrubbing = true;
      el.scrub.setPointerCapture && el.scrub.setPointerCapture(e.pointerId);
      scrubT = scrubValue(e);
      showScrub(scrubT);
      document.body.classList.remove('ui-hidden');
    });
    el.scrub.addEventListener('pointermove', function (e) {
      if (!scrubbing) return;
      scrubT = scrubValue(e);
      showScrub(scrubT);
    });
    el.scrub.addEventListener('pointerup', function (e) {
      if (!scrubbing) return;
      scrubbing = false;
      const t = scrubT;
      document.body.classList.remove('ended');
      ended = false;
      audio.currentTime = t;
      if (audio.paused) hardSeek(t, true);
      scheduleHide();
    });
    el.scrub.addEventListener('pointercancel', function () {
      scrubbing = false;
    });
  }

  let resumeOnVisible = false;
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      window.PREVIEW_PAUSED = true;
      post(activeFrame(), { type: 'scene-pause' });
      if (!audio.paused) {
        resumeOnVisible = true;
        audio.pause();
      }
    } else {
      window.PREVIEW_PAUSED = audio.paused;
      if (resumeOnVisible) {
        resumeOnVisible = false;
        audio.play().catch(function () {});
      }
    }
  });

  document.addEventListener('mousemove', function () {
    showUI();
  });

  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target && e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

    const key = e.key;
    if (key === ' ' || key === 'Spacebar') {
      if (tag === 'button') return;
      e.preventDefault();
      if (!started) startPlayback();
      else togglePlay();
      return;
    }
    if (key === 'ArrowLeft') { e.preventDefault(); seekBy(e.shiftKey ? -15 : -5); return; }
    if (key === 'ArrowRight') { e.preventDefault(); seekBy(e.shiftKey ? 15 : 5); return; }
    if (key === 'Home') { e.preventDefault(); audio.currentTime = 0; return; }
    if (key === 'End') { e.preventDefault(); audio.currentTime = DURATION - 0.1; return; }
    if (key === 'm' || key === 'M') { setMuted(!audio.muted); return; }
    if (key === 'h' || key === 'H') {
      if (!started) return;
      uiPinned = !uiPinned;
      if (uiPinned) showUI();
      else document.body.classList.add('ui-hidden');
      return;
    }
    if (key === 'f' || key === 'F') {
      forcedLens = forcedLens === 'focus' ? null : 'focus';
      if (forcedLens) setLens('focus', true);
      else { currentLens = null; applyLensAt(audio.currentTime || 0); }
      return;
    }
    if (key === 'a' || key === 'A') {
      forcedLens = forcedLens === 'avatar' ? null : 'avatar';
      if (forcedLens) setLens('avatar', true);
      else { currentLens = null; applyLensAt(audio.currentTime || 0); }
      return;
    }
    if (key === 'Escape') {
      if (forcedLens) {
        forcedLens = null;
        currentLens = null;
        applyLensAt(audio.currentTime || 0);
      } else if (document.fullscreenElement) {
        document.exitFullscreen && document.exitFullscreen().catch(function () {});
      }
      return;
    }
    if (key === 'r' || key === 'R') {
      audio.currentTime = 0;
      hardSeek(0, true);
      if (started) audio.play().catch(function () {});
      return;
    }
    if (key === 'ArrowDown') { e.preventDefault(); seekBy(-1); return; }
    if (key === 'ArrowUp') { e.preventDefault(); seekBy(1); return; }
  });

  document.addEventListener('fullscreenchange', function () {
    if (el.fs) el.fs.textContent = document.fullscreenElement ? 'EXIT FS' : 'FULLSCREEN';
  });

  window.addEventListener('resize', function () { applyCamera(); });

  /* --------------------------------------------------------------- boot */
  function boot() {
    buildTicks();
    window.PREVIEW_PAUSED = true;
    window.RENDER_MODE = renderMode;
    if (params.get('res') === '4k') document.body.classList.add('render-4k');
    window.__setBlinkAt = function (t) {
      const svg = document.getElementById('alienSvg');
      if (!svg) return;
      const c = t % 4.8;
      svg.dataset.blink = c > 4.62 ? 'closed' : c > 4.50 ? 'half' : 'open';
    };
    setMuted(false);
    updatePP();
    document.body.classList.toggle('no-hud', !uiPinned);

    // Stubs used by the room's projector toggle. We own the camera now.
    window.focusMode = false;
    window.setFocus = function () {};
    window.updateHudButtons = function () {};

    // Cold open: exactly the exported mockup camera, projector retracted.
    retractProjector();
    setLens('avatar', true);
    document.body.classList.remove('projector-focus', 'focus-complete');
    frames[0].classList.add('active');

    const t0 = clamp(parseFloat(params.get('t') || '0') || 0, 0, DURATION - 0.01);

    if (!stillMode) {
      activeBeat = beatIndexAt(t0);
      loadScene(frames[0], BEATS[activeBeat],
        Math.max(0, t0 - BEATS[activeBeat].start), true, function () {});
    }

    if (stillMode) {
      started = true;
      document.body.classList.add('started');
      const applyStill = function () {
        activeBeat = beatIndexAt(t0);
        try { audio.currentTime = t0; } catch (err) { /* not seekable yet */ }
        hardSeek(t0, true);
      };
      if (audio.readyState >= 1) applyStill();
      else audio.addEventListener('loadedmetadata', applyStill, { once: true });
      if (params.get('hud') === '0') document.body.classList.add('no-hud');
      audio.pause();
    } else if (params.get('autoplay') === '1') {
      const go = function () {
        if (t0 > 0) { try { audio.currentTime = t0; } catch (err) { /* ignore */ } }
        startPlayback();
      };
      if (audio.readyState >= 1) go();
      else audio.addEventListener('loadedmetadata', go, { once: true });
    }

    if (!renderMode) requestAnimationFrame(loop);
    setTimeout(updateBuffer, 300);
    setTimeout(updateBuffer, 1200);
  }

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    setTimeout(boot, 0);
  } else {
    window.addEventListener('DOMContentLoaded', boot);
  }

  // Deterministic frame API for the 4K renderer.
  function renderFrame(t) {
    return new Promise(function (resolve) {
      t = clamp(t, 0, DURATION - 0.001);
      const i = beatIndexAt(t);
      const beat = BEATS[i];
      const offset = Math.max(0, t - beat.start);

      if (t < INTRO_DEPLOY_AT) {
        retractProjector();
        finish();
      } else if (!projectorDeployed) {
        deployProjector(true);
        setTimeout(finish, 340);
      } else {
        const layer = document.getElementById('projector-layer');
        if (layer) layer.classList.add('visible');
        finish();
      }

      function finish() {
        const ev = lastLensEvent(beat, t);
        setLens(forcedLens || (ev && ev.kind) || 'focus', true);
        if (window.AlienVoice && window.AlienVoice.setMouthAt) window.AlienVoice.setMouthAt(t);
        if (window.__setBlinkAt) window.__setBlinkAt(t);
        updateUI(t, i);
        requestAnimationFrame(function () {
          requestAnimationFrame(function () { resolve(); });
        });
      }

      if (i !== activeBeat || activeFrame().dataset.beat !== beat.id) {
        activeBeat = i;
        preloadedFor = -1;
        currentLens = null;
        const f = activeFrame();
        const sp = spareFrame();
        sp.classList.remove('active');
        f.classList.add('active');
        loadScene(f, beat, offset, true, function () {
          post(f, { type: 'scene-seek', t: offset });
          finish();
        });
      } else {
        post(activeFrame(), { type: 'scene-seek', t: offset });
        finish();
      }
    });
  }

  // Small QA hook: window.__preview.seek(123); window.__preview.info()
  window.__preview = {
    seek: function (t) {
      audio.currentTime = clamp(t, 0, DURATION - 0.05);
      if (audio.paused) hardSeek(audio.currentTime, true);
    },
    play: function () {
      if (!started) { startPlayback(); return; }
      if (audio.paused) {
        document.body.classList.remove('ended');
        ended = false;
        audio.play().catch(function () {});
      }
    },
    pause: function () { audio.pause(); },
    renderFrame: renderFrame,
    info: function () {
      return {
        time: audio.currentTime,
        paused: audio.paused,
        beat: BEATS[beatIndexAt(audio.currentTime)].id,
        lens: currentLens,
        started: started
      };
    }
  };
}());
