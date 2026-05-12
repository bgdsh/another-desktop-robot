const scene = document.getElementById('scene');
const robotHead = document.getElementById('robotHead');
const fsBtn = document.getElementById('fsBtn');
const controls = document.getElementById('controls');
const talkBtn = document.getElementById('talkBtn');
const particlesContainer = document.getElementById('particles');

const EMOTIONS = ['neutral', 'happy', 'angry', 'sad', 'joyful'];
let currentEmotion = 'neutral';
let isTalking = false;

(function initParticles() {
  for (let i = 0; i < 30; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    p.style.left = Math.random() * 100 + '%';
    p.style.top = Math.random() * 100 + '%';
    p.style.animationDelay = (Math.random() * 3) + 's';
    p.style.animationDuration = (2 + Math.random() * 3) + 's';
    p.style.width = p.style.height = (0.3 + Math.random() * 0.5) + 'vh';
    particlesContainer.appendChild(p);
  }
})();

function applyState() {
  EMOTIONS.forEach(e => scene.classList.remove('emotion-' + e));
  scene.classList.add('emotion-' + currentEmotion);
  scene.classList.toggle('is-talking', isTalking);

  document.querySelectorAll('.btn[data-emotion]').forEach(b => {
    b.classList.toggle('active', b.dataset.emotion === currentEmotion);
  });
  talkBtn.classList.toggle('talk-active', isTalking);

  if (isFullscreen()) applyFullscreenLayout();
}

function setEmotion(emo) {
  currentEmotion = (currentEmotion === emo) ? 'neutral' : emo;
  applyState();
}

function toggleTalking() {
  isTalking = !isTalking;
  applyState();
}

applyState();

controls.addEventListener('click', (e) => {
  const emotionBtn = e.target.closest('.btn[data-emotion]');
  if (emotionBtn) {
    setEmotion(emotionBtn.dataset.emotion);
    return;
  }
  if (e.target.closest('#talkBtn')) {
    toggleTalking();
  }
});

// Pupil tracking
document.addEventListener('mousemove', trackPupils);
document.addEventListener('touchmove', (e) => {
  if (e.touches.length > 0)
    trackPupils({ clientX: e.touches[0].clientX, clientY: e.touches[0].clientY });
}, { passive: true });

function trackPupils(e) {
  if (currentEmotion === 'joyful') return;
  document.querySelectorAll('.eye').forEach(eye => {
    const rect = eye.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const angle = Math.atan2(e.clientY - cy, e.clientX - cx);
    const dist = Math.min(Math.hypot(e.clientX - cx, e.clientY - cy) * 0.08, rect.width * 0.18);
    const pupil = eye.querySelector('.pupil');
    if (pupil) {
      pupil.style.transform = `translate(calc(-50% + ${Math.cos(angle) * dist}px), calc(-50% + ${Math.sin(angle) * dist}px))`;
    }
  });
}

// Blink
function blink() {
  if (currentEmotion === 'joyful') return;
  const eyes = document.querySelectorAll('.eye');
  eyes.forEach(eye => { eye.style.transition = 'height 0.08s'; eye.style.height = '0.5vh'; });
  setTimeout(() => {
    eyes.forEach(eye => { eye.style.height = ''; setTimeout(() => { eye.style.transition = ''; }, 350); });
  }, 120);
}
(function scheduleBlink() {
  setTimeout(() => { blink(); scheduleBlink(); }, 2000 + Math.random() * 4000);
})();

// ===== Fullscreen =====
function isFullscreen() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}

function applyFullscreenLayout() {
  if (!isFullscreen()) {
    robotHead.style.transform = '';
    return;
  }
  robotHead.style.transform = '';
}

let fsHideTimer = null;
function showFsExit() {
  if (!isFullscreen()) return;
  fsBtn.classList.add('show');
  clearTimeout(fsHideTimer);
  fsHideTimer = setTimeout(() => fsBtn.classList.remove('show'), 3000);
}

function toggleFullscreen() {
  if (!isFullscreen()) {
    const el = document.documentElement;
    (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
  } else {
    (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  }
}

fsBtn.addEventListener('click', toggleFullscreen);

function onFsChange() {
  const fs = isFullscreen();
  fsBtn.textContent = fs ? '✕' : '⛶';
  scene.classList.toggle('is-fullscreen', fs);
  document.body.classList.toggle('is-fullscreen', fs);
  if (fs) {
    applyFullscreenLayout();
    showFsExit();
  } else {
    clearTimeout(fsHideTimer);
    fsBtn.classList.remove('show');
    robotHead.style.transform = '';
  }
}
document.addEventListener('fullscreenchange', onFsChange);
document.addEventListener('webkitfullscreenchange', onFsChange);

scene.addEventListener('click', (e) => {
  if (isFullscreen() && !e.target.closest('.fullscreen-btn')) showFsExit();
});
scene.addEventListener('touchstart', (e) => {
  if (isFullscreen() && !e.target.closest('.fullscreen-btn')) showFsExit();
}, { passive: true });

window.addEventListener('resize', () => { if (isFullscreen()) applyFullscreenLayout(); });

if (screen.orientation && screen.orientation.lock) {
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) screen.orientation.lock('landscape').catch(() => {});
  });
}

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  const emotionMap = { '1': 'happy', '2': 'angry', '3': 'sad', '4': 'joyful' };
  if (emotionMap[e.key]) setEmotion(emotionMap[e.key]);
  if (e.key === '5' || e.key === ' ') { e.preventDefault(); toggleTalking(); }
  if (e.key === 'f' || e.key === 'F') toggleFullscreen();
  if (e.key === 'Escape') {
    if (currentEmotion !== 'neutral') { e.preventDefault(); currentEmotion = 'neutral'; applyState(); }
  }
});
