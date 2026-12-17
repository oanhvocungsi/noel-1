import './style.css';
import { ease } from './art.js';
import { Effects } from './effects.js';
import { GpuScene } from './gpuScene.js';
import { Music } from './music.js';
import { greeting, readName, scenes } from './rules.js';
import { tracker } from './tracking.js';
import { createTree, postcard } from './tree.js';

const $ = (id) => document.getElementById(id);
const gpu = new GpuScene($('gl'));
const fx = new Effects($('fx'), gpu);
const music = new Music();
const movie = $('movie');
const camera = tracker($('camera'), advance, () =>
  useTouch('Đã chuyển sang chơi bằng chạm.')
);

const appleOrEmbedded = /iPhone|iPad|iPod|FBAN|FBAV|Zalo|TikTok|Instagram/i.test(
  navigator.userAgent
);
const inApp = /FBAN|FBAV|Zalo|TikTok|Instagram|Bytedance|musical_ly/i.test(
  navigator.userAgent
);
const fonts = Promise.all([
  document.fonts.load('40px Coiny', 'MINH HIẾU PHƯƠNG'),
  document.fonts.load('52px Script', greeting),
]).catch(() => {});

let scene = 'home';
let step = 0;
let since = 0;
let guideAt = 0;
let tree = null;
let name = 'MINH HIẾU';
let card = null;
let pictureURL = null;
let attempts = 0;
let burstAt = null;
let toastTimer = null;
let movieTimeout = null;
let readyAt = undefined;

let lastFrameMs = performance.now();
let fpsFrames = 0;
let fpsAccum = 0;
let currentFps = 60;

function show(next) {
  scene = next;
  $('stage').dataset.scene = next;
  for (const id of ['home', 'entry', 'permission', 'play', 'end']) {
    $(id).hidden = id !== scene;
  }
  movie.hidden = scene !== 'movie';
  $('skip').hidden = movie.hidden;
  $('notice').hidden = true;
}

function toast(message) {
  clearTimeout(toastTimer);
  $('notice').textContent = message;
  $('notice').hidden = false;
  toastTimer = setTimeout(() => {
    $('notice').hidden = true;
  }, 3300);
}

function volume() {
  music.setMuted(!music.muted);
  movie.muted = music.muted;
  const label = music.muted ? 'Bật tiếng' : 'Tắt tiếng';
  $('volume').setAttribute('aria-label', label);
  $('volume').title = label;
  $('volume')
    .querySelector('use')
    .setAttribute('href', music.muted ? '#quiet' : '#sound');
  if (!music.muted && scene === 'home') {
    music.unlock();
    music.chime();
  }
}
$('volume').onclick = volume;

function finishIntro(skip = false) {
  if (scene !== 'movie') return;
  clearTimeout(movieTimeout);
  if (skip) {
    movie.pause();
    burstAt = null;
  }
  show('entry');
  if (matchMedia('(pointer:fine)').matches) $('name').focus({ preventScroll: true });
}

$('light').onclick = () => {
  music.unlock();
  show('movie');
  burstAt = null;
  fx.scatter = [];
  movie.currentTime = 0;
  movie.style.opacity = 1;
  movie.play().catch(() => finishIntro(true));
  movieTimeout = setTimeout(() => finishIntro(true), 10000);
  $('skip').focus({ preventScroll: true });
};
$('skip').onclick = () => finishIntro(true);
movie.addEventListener('error', () => finishIntro(true));
movie.addEventListener('ended', () => finishIntro());
movie.addEventListener('timeupdate', () => {
  if (movie.currentTime >= 5.2) finishIntro();
});

function begin() {
  if (scene === 'play') return;
  show('play');
  $('stopCam').hidden = !camera.active;
  $('wish').textContent = name + ' · ' + greeting;
  setStep(0);
}

function useTouch(message) {
  camera.stop();
  $('stopCam').hidden = true;
  if (scene === 'permission') begin();
  if (scene === 'play') {
    guideAt = Math.min(guideAt, performance.now() + 500);
    if (message) toast(message);
  }
}

function cameraIssue(title, description, again, copy = false) {
  $('askTitle').textContent = title;
  $('reason').textContent = description;
  $('retry').hidden = !again;
  $('copy').hidden = !copy;
}

async function ask() {
  show('permission');
  if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
    cameraIssue('Chơi bằng chạm', 'Mở bằng Safari/Chrome để đội vương miện.', false, true);
    return;
  }
  cameraIssue('Đội vương miện', 'Hãy cho phép dùng camera để vương miện đi theo bạn nhé.', false);
  attempts++;
  try {
    if ((await camera.start()) && scene === 'permission') begin();
  } catch (error) {
    if (scene !== 'permission') return;
    camera.stop();
    if (inApp) {
      cameraIssue('Mở bằng trình duyệt', 'Mở bằng Safari/Chrome để đội vương miện.', false, true);
    } else if (error.message === 'tracking' || error.name === 'NotFoundError') {
      useTouch('Máy chưa dùng được camera. Mình chơi bằng chạm nhé!');
    } else if (attempts === 1) {
      cameraIssue(
        'Thử lại nhé?',
        'Cho phép camera trong cài đặt trình duyệt rồi thử lại, hoặc chơi bằng chạm ngay.',
        true
      );
    } else {
      useTouch('Mình cùng chơi bằng chạm nhé!');
    }
  }
}

async function start(touch) {
  const data = readName($('name').value);
  $('error').textContent = data.error || '';
  $('name').setAttribute('aria-invalid', String(!!data.error));
  if (data.error) {
    $('name').focus();
    return;
  }
  name = data.name;
  movie.pause();
  music.start();
  attempts = 0;
  fx.prepare();
  await fonts;
  if (scene !== 'entry') return;
  if (touch) begin();
  else ask();
}

$('name').oninput = () => {
  $('error').textContent = '';
  $('name').removeAttribute('aria-invalid');
};
$('form').onsubmit = (e) => {
  e.preventDefault();
  start(false);
};
$('touch').onclick = () => start(true);
$('retry').onclick = ask;
$('noCam').onclick = () => useTouch();
$('stopCam').onclick = () => useTouch('Đã tắt camera.');
$('next').onclick = advance;

function setStep(value) {
  step = value;
  since = performance.now();
  readyAt = undefined;
  guideAt = since + (camera.active ? 3000 : 1450);
  fx.onEnterStep(step);
  $('guide').hidden = true;
  $('next').hidden = true;
  $('status').textContent = scenes[step].name;
  $('motion').textContent = scenes[step].hint || '';
  $('imitate').hidden = !camera.active;
  Array.from($('steps').children).forEach((dotEl, i) => {
    dotEl.className = i < step ? 'done' : i === step ? 'active' : '';
  });
  music.chime([74, 78, 81, 83, 85, 86][step]);
}

function advance() {
  if (scene !== 'play' || step >= 5 || $('guide').hidden) return;
  setStep(step + 1);
}

function reveal() {
  show('tree');
  tree = createTree(name, gpu);
  $('camera').style.opacity = 0;
  since = performance.now();
  music.chime(86);
  $('status').textContent = 'Cây thông của ' + name;
}

function finish() {
  show('end');
  $('status').textContent = greeting;
  if (!card) card = postcard(tree).catch(() => null);
}

// Optional ?debug=1 quick-jump bar (hidden in normal production view)
const debugEnabled = new URLSearchParams(location.search).get('debug') === '1';
if (debugEnabled) {
  const bar = $('debugBar');
  bar.hidden = false;
  const sceneTargets = [
    ['Home', () => show('home')],
    ['Entry', () => show('entry')],
    ['1 Vòng hoa', () => jumpPlay(0)],
    ['2 Sao', () => jumpPlay(1)],
    ['3 Tuyết', () => jumpPlay(2)],
    ['4 Cầu', () => jumpPlay(3)],
    ['5 Tim', () => jumpPlay(4)],
    ['6 Quà', () => jumpPlay(5)],
    ['7 Cây hạt', () => jumpTree(false)],
    ['8 Cuối', () => jumpTree(true)],
  ];
  for (const [label, fn] of sceneTargets) {
    const b = document.createElement('button');
    b.className = 'debug-btn';
    b.textContent = label;
    b.onclick = fn;
    $('debugScenes').appendChild(b);
  }
  for (const sampleName of ['Y', 'AN', 'HIẾU', 'PHƯƠNG', 'BẢO TRÂN', 'MINH HIẾU']) {
    const b = document.createElement('button');
    b.className = 'debug-btn';
    b.textContent = sampleName;
    b.onclick = async () => {
      name = sampleName;
      await fonts;
      jumpTree(true);
    };
    $('debugNames').appendChild(b);
  }
}

async function jumpPlay(targetStep) {
  fx.prepare();
  await fonts;
  show('play');
  $('stopCam').hidden = !camera.active;
  setStep(targetStep);
  if (targetStep < 5) {
    guideAt = performance.now() - 400;
  }
}

async function jumpTree(immediateEnd) {
  fx.prepare();
  await fonts;
  card = null;
  if (pictureURL) {
    URL.revokeObjectURL(pictureURL);
    pictureURL = null;
  }
  tree = createTree(name, gpu);
  $('wish').textContent = name + ' · ' + greeting;
  if (immediateEnd) {
    show('end');
    since = performance.now() - 9500;
    card = postcard(tree).catch(() => null);
  } else {
    reveal();
  }
}

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameMs) / 1000));
  lastFrameMs = now;

  const { w, h, c } = fx;
  const t = (now - since) / 1000;

  gpu.beginFrame();
  fx.snow(now / 1000, scene);

  if (scene === 'movie') {
    const stamp = movie.currentTime;
    if (stamp >= 4 && burstAt == null && movie.readyState >= 2) {
      burstAt = now;
      fx.capture(movie);
      music.chime(88);
    }
    movie.style.opacity = 1 - ease((stamp - 4) / 0.3);
    if (stamp >= 5.2) finishIntro();
  }

  if (burstAt != null) {
    fx.disintegrate((now - burstAt) / 1000);
    if (now - burstAt > 2350) burstAt = null;
  }

  if (scene === 'play') {
    const loading = camera.active && !camera.ready;
    if (loading && t > 12) {
      useTouch('Nhận diện chưa sẵn sàng. Mình chơi bằng chạm nhé!');
    }
    if (!loading && readyAt == null) {
      readyAt = now;
      if (camera.active) guideAt = now + 3000;
    }
    const showGuide = !loading && step < 5 && now >= guideAt;
    const guided = (now - guideAt) / 1000;
    const { face, handAnchor } = camera.update(
      now,
      w,
      h,
      showGuide ? step : -1,
      step
    );

    fx.particles(
      step,
      (now - (readyAt ?? since)) / 1000,
      dt,
      face,
      handAnchor,
      showGuide ? guided : -1,
      loading,
      camera.palms,
      camera.holdProgress
    );

    if (showGuide) {
      if ($('guide').hidden) {
        $('guide').hidden = false;
        $('status').textContent = scenes[step].hint;
      }
      $('imitate').hidden = !camera.active;
      if (!camera.active || guided >= 8) $('next').hidden = false;
    }
    if (step === 5 && t > 3.1 && !debugEnabled) reveal();
  } else if (scene === 'tree' || scene === 'end') {
    if (t >= 1.45 && camera.active) camera.stop();
    fx.unwrap(t);
    tree?.paintLive(c, w, h, t, fx.topper);
    if (scene === 'tree' && t > 5.8 && !card) card = postcard(tree).catch(() => null);
    if (scene === 'tree' && t > 6.92) finish();
  }

  gpu.flushSparks();

  if (debugEnabled) {
    fpsFrames++;
    fpsAccum += dt;
    if (fpsAccum >= 0.45) {
      currentFps = Math.round(fpsFrames / fpsAccum);
      fpsFrames = 0;
      fpsAccum = 0;
      $('debugStats').textContent = `FPS: ${currentFps} | GPU: ${gpu.activeParticleCount} pts | Scene: ${scene} (${step}) | Name: ${name}`;
    }
  }

  requestAnimationFrame(frame);
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(location.href);
    toast('Đã sao chép đường dẫn.');
  } catch {
    prompt('Sao chép đường dẫn này', location.href);
  }
}
$('copy').onclick = copyLink;

$('shareLink').onclick = async () => {
  if (['localhost', '127.0.0.1'].includes(location.hostname)) {
    await savePhoto(true);
    return;
  }
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Merry Christmas', url: location.href });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  copyLink();
};

function downloadFile() {
  const link = document.createElement('a');
  link.href = pictureURL;
  link.download = 'Noel.png';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

async function savePhoto(sharing) {
  const blob = await card;
  if (!blob) {
    card = postcard(tree).catch(() => null);
    return toast('Chưa tạo được ảnh. Hãy thử lại nhé.');
  }
  if (!pictureURL) pictureURL = URL.createObjectURL(blob);
  const mobile = appleOrEmbedded || matchMedia('(pointer:coarse)').matches;
  if (!sharing && !mobile) {
    downloadFile();
    return;
  }
  const file = new File([blob], 'Noel.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (sharing && error.name === 'AbortError') return;
    }
  }
  $('saveHint').textContent = mobile
    ? 'Nhấn giữ ảnh để lưu'
    : 'Lưu thiệp về máy để gửi cho bạn bè nhé!';
  $('print').src = pictureURL;
  $('photo').showModal();
}

$('download').onclick = () => savePhoto(false);
$('direct').onclick = downloadFile;
$('close').onclick = () => $('photo').close();
$('replay').onclick = () => {
  if (pictureURL) URL.revokeObjectURL(pictureURL);
  $('print').removeAttribute('src');
  tree = card = pictureURL = fx.topper = fx.anchorPos = null;
  $('form').reset();
  music.stop();
  show('home');
  $('light').focus({ preventScroll: true });
};

window.addEventListener('pagehide', () => {
  if (camera.active || scene === 'permission') useTouch();
  music.ctx?.suspend();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) music.ctx?.suspend();
  else music.ctx?.resume().catch(() => {});
});

requestAnimationFrame(frame);

function preload() {
  camera.preload();
  fx.prepare();
}
if ('requestIdleCallback' in window) requestIdleCallback(preload, { timeout: 900 });
else setTimeout(preload, 200);
