(() => {
  const WIDGET = document.body.dataset.widget || 'bundle';
  const IS_BUNDLE = WIDGET === 'bundle';
  const numberFormatter = new Intl.NumberFormat('en-US');

  const elements = {
    stage: document.getElementById('stage'),
    timer: document.getElementById('widget-timer'),
    timerLabel: document.getElementById('timer-label'),
    timerClock: document.getElementById('timer-clock'),
    goal: document.getElementById('widget-goal'),
    goalLabel: document.getElementById('goal-label'),
    goalCurrent: document.getElementById('goal-current'),
    goalTarget: document.getElementById('goal-target'),
    goalFill: document.getElementById('goal-fill'),
    goalPercent: document.getElementById('goal-percent'),
    goalRemaining: document.getElementById('goal-remaining'),
    now: document.getElementById('widget-now'),
    nowTitle: document.getElementById('now-title'),
    nowArtist: document.getElementById('now-artist'),
    alert: document.getElementById('widget-alert'),
    alertCard: document.querySelector('.alert-card'),
    alertEyebrow: document.getElementById('alert-eyebrow'),
    alertMessage: document.getElementById('alert-message'),
    alertSparks: document.getElementById('alert-sparks'),
  };

  let studio = null;
  let clockOffset = 0;
  let alertTimer = null;
  let sparkCleanupTimer = null;
  let alertQueueTimer = null;
  let alertShowing = false;
  const alertQueue = [];

  function formatNumber(value) {
    const numeric = Number(value);
    return numberFormatter.format(Number.isFinite(numeric) ? Math.round(numeric) : 0);
  }

  function setHidden(element, hidden) {
    if (element) element.classList.toggle('pixel-hidden', hidden);
  }

  function formatTime(milliseconds) {
    const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return [hours, minutes, seconds].map((part) => String(part).padStart(2, '0')).join(':');
  }

  function renderTimer() {
    if (!studio || !elements.timerClock) return;
    const live = studio.live || {};
    const now = Date.now() + clockOffset;
    const running = Boolean(live.running && live.startedAt);
    const elapsed =
      (Number(live.accumulatedMs) || 0) +
      (running ? Math.max(0, now - Number(live.startedAt)) : 0);
    elements.timerClock.textContent = formatTime(elapsed);
    elements.timer.classList.toggle('is-offline', !running);
  }

  function renderGoal() {
    if (!studio) return;
    const goal = studio.goal || {};
    const target = Math.max(1, Number(goal.target) || 1);
    const current = Math.max(0, Number(goal.current) || 0);
    const percent = Math.min(100, Math.max(0, (current / target) * 100));
    elements.goalLabel.textContent = goal.label || 'Goal';
    elements.goalCurrent.textContent = formatNumber(current);
    elements.goalTarget.textContent = formatNumber(target);
    elements.goalFill.style.width = `${percent}%`;
    elements.goalPercent.textContent = `${Math.round(percent)}% complete`;
    elements.goalRemaining.textContent =
      current >= target
        ? 'Goal reached'
        : `${formatNumber(target - current)} to go`;
    setHidden(elements.goal, goal.visible === false);
  }

  function renderNowPlaying() {
    if (!studio) return;
    const nowPlaying = studio.nowPlaying || {};
    const title = String(nowPlaying.title || '').trim();
    const artist = String(nowPlaying.artist || '').trim();
    const visible = nowPlaying.visible !== false && title.length > 0;
    if (visible) {
      elements.nowTitle.textContent = title;
      elements.nowArtist.textContent = artist;
      elements.nowArtist.style.display = artist ? '' : 'none';
    }
    setHidden(elements.now, !visible);
  }

  function renderStudio() {
    if (!studio) return;
    const live = studio.live || {};
    const timer = studio.timer || {};

    elements.timerLabel.textContent = timer.label || 'LIVE';
    setHidden(elements.timer, timer.visible === false);
    renderTimer();
    renderGoal();
    renderNowPlaying();
  }

  function fitBundle() {
    if (!IS_BUNDLE || !elements.stage) return;
    const scale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080) || 1;
    elements.stage.style.transform = `scale(${scale})`;
  }

  let alertAudioContext = null;

  function getAlertAudioContext() {
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      if (!alertAudioContext || alertAudioContext.state === 'closed') {
        alertAudioContext = new Ctor();
      }
      return alertAudioContext;
    } catch {
      return null;
    }
  }

  function alertTone(context, { frequency, start, duration, type = 'sine', gain = 0.06, endFrequency }) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (endFrequency) {
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + duration);
    }
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(gain, start + 0.025);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(envelope);
    envelope.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.04);
  }

  function playAlertSound(kind) {
    if (!kind || kind === 'none') return;
    const context = getAlertAudioContext();
    if (!context) return;
    const play = () => {
      const now = context.currentTime + 0.02;
      if (kind === 'chime') {
        alertTone(context, { frequency: 659.25, start: now, duration: 0.55, gain: 0.045 });
        alertTone(context, { frequency: 783.99, start: now + 0.13, duration: 0.6, gain: 0.042 });
        alertTone(context, { frequency: 1046.5, start: now + 0.26, duration: 0.8, gain: 0.04 });
      } else if (kind === 'pop') {
        alertTone(context, {
          frequency: 320,
          endFrequency: 760,
          start: now,
          duration: 0.16,
          type: 'triangle',
          gain: 0.085,
        });
        alertTone(context, {
          frequency: 820,
          start: now + 0.09,
          duration: 0.12,
          gain: 0.045,
        });
      } else if (kind === 'riser') {
        alertTone(context, {
          frequency: 180,
          endFrequency: 880,
          start: now,
          duration: 0.7,
          type: 'triangle',
          gain: 0.055,
        });
        alertTone(context, {
          frequency: 360,
          endFrequency: 1320,
          start: now + 0.1,
          duration: 0.55,
          gain: 0.025,
        });
      }
    };
    try {
      if (context.state === 'suspended') {
        context.resume().then(play).catch(() => {});
      } else {
        play();
      }
    } catch {
      // Audio is optional; OBS audio routing may also control sound output.
    }
  }

  function renderAlertNow(payload) {
    if (!elements.alert) return;
    const duration = Math.min(15000, Math.max(1200, Number(payload.duration) || 5000));
    const eyebrow = String(payload.eyebrow || 'ALERT').slice(0, 40);
    const message = String(payload.message || '').slice(0, 160);

    window.clearTimeout(alertTimer);
    window.clearTimeout(sparkCleanupTimer);
    elements.alert.classList.remove('is-showing');
    playAlertSound(payload.sound);
    elements.alertEyebrow.textContent = eyebrow;
    elements.alertMessage.textContent = message;
    elements.alertSparks.replaceChildren();

    const colors = ['#c4b5fd', '#22d3ee', '#f472b6', '#ffffff', '#8b5cf6'];
    for (let index = 0; index < 26; index += 1) {
      const angle = (Math.PI * 2 * index) / 26 + Math.random() * 0.55;
      const distance = 220 + Math.random() * 380;
      const spark = document.createElement('span');
      spark.className = 'alert-spark';
      spark.style.setProperty('--spark-x', `${Math.cos(angle) * distance}px`);
      spark.style.setProperty('--spark-y', `${Math.sin(angle) * distance}px`);
      spark.style.setProperty('--spark-size', `${4 + Math.random() * 8}px`);
      spark.style.setProperty('--spark-delay', `${Math.round(Math.random() * 160)}ms`);
      spark.style.setProperty('--spark-rotate', `${Math.round(Math.random() * 180)}deg`);
      spark.style.setProperty('--spark-color', colors[index % colors.length]);
      elements.alertSparks.appendChild(spark);
    }

    // Restart the entrance animation even when a second alert arrives while one is showing.
    void elements.alert.offsetWidth;
    window.requestAnimationFrame(() => {
      elements.alert.classList.add('is-showing');
    });

    alertTimer = window.setTimeout(() => {
      elements.alert.classList.remove('is-showing');
      sparkCleanupTimer = window.setTimeout(() => {
        elements.alertSparks.replaceChildren();
      }, 500);
    }, duration);
  }

  function drainAlertQueue() {
    if (alertShowing || alertQueue.length === 0) return;
    const payload = alertQueue.shift();
    if (!payload) return;
    alertShowing = true;
    renderAlertNow(payload);
    const duration = Math.min(15000, Math.max(1200, Number(payload.duration) || 5000));
    window.clearTimeout(alertQueueTimer);
    alertQueueTimer = window.setTimeout(() => {
      alertShowing = false;
      drainAlertQueue();
    }, duration + 260);
  }

  function showAlert(payload) {
    // Alerts arrive all at once from the local API. Queue them here so a raid
    // or subscription burst cannot cut off the alert that is already showing.
    if (alertQueue.length >= 24) return;
    alertQueue.push(payload);
    drainAlertQueue();
  }

  function connect() {
    const source = new EventSource('/api/events');

    source.addEventListener('studio', (event) => {
      try {
        const payload = JSON.parse(event.data);
        studio = payload.studio;
        clockOffset = (Number(payload.serverTime) || Date.now()) - Date.now();
        document.body.classList.add('is-ready');
        renderStudio();
      } catch (error) {
        console.error('[pixel-overlay] Invalid studio payload', error);
      }
    });

    source.addEventListener('alert', (event) => {
      try {
        showAlert(JSON.parse(event.data));
      } catch (error) {
        console.error('[pixel-overlay] Invalid alert payload', error);
      }
    });

    source.onerror = () => {
      // The browser reconnects automatically. Hide stale widgets until the state arrives again.
      document.body.classList.remove('is-ready');
    };
  }

  window.addEventListener('resize', fitBundle);
  window.setInterval(renderTimer, 250);
  fitBundle();
  connect();
})();
