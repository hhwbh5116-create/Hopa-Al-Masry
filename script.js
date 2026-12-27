const $ = (id) => document.getElementById(id);
const nav = $('nav');
$('menuToggle').addEventListener('click', () => nav.classList.toggle('open'));
nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => nav.classList.remove('open')));

const observer = new IntersectionObserver(entries => entries.forEach(entry => {
  if (entry.isIntersecting) { entry.target.classList.add('visible'); observer.unobserve(entry.target); }
}), { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
$('year').textContent = new Date().getFullYear();

let language = 'ar';
$('langToggle').addEventListener('click', () => {
  language = language === 'ar' ? 'en' : 'ar';
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  document.body.dir = language === 'ar' ? 'rtl' : 'ltr';
  $('langToggle').textContent = language === 'ar' ? 'EN' : 'عربي';
  document.querySelectorAll('[data-ar][data-en]').forEach(el => el.textContent = el.dataset[language]);
  updateMusicUI(!audio.paused);
});

const audio = $('siteMusic'), musicButton = $('musicToggle'), musicLabel = $('musicLabel');
function updateMusicUI(on) {
  musicButton.textContent = on ? 'Ⅱ' : '♫';
  musicButton.setAttribute('aria-label', on ? 'إيقاف الموسيقى' : 'تشغيل الموسيقى');
  musicLabel.textContent = language === 'ar' ? (on ? 'الموسيقى تعمل' : 'الموسيقى متوقفة') : (on ? 'MUSIC ON' : 'MUSIC OFF');
}
async function startMusicFromUserAction() {
  try { await audio.play(); updateMusicUI(true); }
  catch { updateMusicUI(false); musicLabel.textContent = language === 'ar' ? 'اضغط زر الموسيقى للتشغيل' : 'TAP MUSIC TO PLAY'; }
}
musicButton.addEventListener('click', async () => {
  if (audio.paused) await startMusicFromUserAction(); else { audio.pause(); updateMusicUI(false); }
});

// Cinematic visitor gate. The visitor chooses the displayed nickname; nothing is collected from the device.
document.body.classList.add('gated');
const gate = $('gateScreen'), visitorForm = $('visitorForm'), visitorInput = $('visitorName');
const terminalIntro = $('terminalIntro'), scanStage = $('scanStage'), gameStage = $('gameStage');
const terminalLog = $('terminalLog'), canvas = $('gameCanvas'), ctx = canvas.getContext('2d');
const cols = 15, rows = 10, cell = 36;
const levels = [
  { target: 3, time: 75, hazards: 1, speed: 1900, reward: 100, title: 'BOOT SEQUENCE' },
  { target: 4, time: 85, hazards: 2, speed: 1650, reward: 200, title: 'FIREWALL RUN' },
  { target: 5, time: 95, hazards: 2, speed: 1450, reward: 350, title: 'CORE OVERRIDE' }
];
let visitorName = 'GUEST', game = null, levelIndex = 0, totalXP = 0;
let animationFrame = 0, timerInterval = 0, hazardInterval = 0, touchHold = 0, isPaused = false;
const recordKey = 'hopa-v5-record';
function readRecord() {
  try { return JSON.parse(localStorage.getItem(recordKey)) || { best: 0, runs: 0 }; }
  catch { return { best: 0, runs: 0 }; }
}
function renderRecord() {
  const record = readRecord();
  $('bestXp').textContent = `${record.best} XP`;
  $('gamesPlayed').textContent = `${record.runs} RUNS COMPLETED`;
}
renderRecord();
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
function safeName(value) { return value.trim().replace(/[<>]/g, '').slice(0, 22) || 'GUEST'; }
function randomCell(exclude = []) {
  let pos, attempts = 0;
  do { pos = { x: Math.floor(Math.random() * cols), y: Math.floor(Math.random() * rows) }; attempts++; }
  while (exclude.some(p => p.x === pos.x && p.y === pos.y) && attempts < 200);
  return pos;
}
function stopGame() {
  clearInterval(timerInterval); clearInterval(hazardInterval); cancelAnimationFrame(animationFrame);
  clearInterval(touchHold); timerInterval = hazardInterval = animationFrame = touchHold = 0;
  if (game) game.active = false;
}
visitorForm.addEventListener('submit', async event => {
  event.preventDefault(); visitorName = safeName(visitorInput.value);
  $('recognizedName').textContent = visitorName; $('gameVisitorName').textContent = visitorName;
  await startMusicFromUserAction(); terminalIntro.hidden = true; scanStage.hidden = false;
  const lines = [`> VISITOR LABEL: ${visitorName}`, '> DEVICE FINGERPRINT: LOCAL DEMO ONLY', '> FIREWALL STATUS: SIMULATED', '> ACCESS TOKEN: READY'];
  terminalLog.replaceChildren();
  for (const line of lines) {
    await new Promise(resolve => setTimeout(resolve, 430));
    const p = document.createElement('p'); p.className = 'done'; p.textContent = line; terminalLog.appendChild(p);
  }
  await new Promise(resolve => setTimeout(resolve, 500)); scanStage.hidden = true; gameStage.hidden = false;
  levelIndex = 0; totalXP = 0; startLevel();
});
function startLevel() {
  stopGame(); isPaused = false; gameStage.classList.remove('is-paused');
  $('pauseGame').textContent = 'إيقاف مؤقت';
  const cfg = levels[levelIndex];
  game = { player: { x: 1, y: 1 }, shard: randomCell([{ x: 1, y: 1 }]), hazards: [], score: 0, lives: 3, time: cfg.time, active: true };
  for (let i = 0; i < cfg.hazards; i++) game.hazards.push(randomCell([game.player, game.shard, ...game.hazards]));
  $('gameLevel').textContent = `${String(levelIndex + 1).padStart(2, '0')} / 03`;
  $('gameScore').textContent = `00 / ${String(cfg.target).padStart(2, '0')}`;
  $('gameTime').textContent = String(cfg.time).padStart(2, '0');
  $('gameReward').textContent = `${totalXP} XP`;
  $('gameInstructions').textContent = `${cfg.title}: اجمع ${cfg.target} شحنات وتجنب نقاط الفيروس. المرحلة دي أصعب من السابقة.`;
  $('gameResult').hidden = true; drawGame();
  timerInterval = setInterval(() => {
    if (!game?.active) return; game.time--; $('gameTime').textContent = String(game.time).padStart(2, '0');
    if (game.time <= 0) finishLevel(false, 'الوقت خلص قبل اكتمال جمع الشحنات.');
  }, 1000);
  hazardInterval = setInterval(moveHazards, cfg.speed); animationFrame = requestAnimationFrame(gameLoop);
}
function gameLoop() { if (!game?.active) return; drawGame(); animationFrame = requestAnimationFrame(gameLoop); }
function drawGame() {
  if (!game) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.fillStyle = '#07111b'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = 'rgba(53,242,208,.075)'; ctx.lineWidth = 1;
  for (let x = 0; x <= cols; x++) { ctx.beginPath(); ctx.moveTo(x * cell, 0); ctx.lineTo(x * cell, canvas.height); ctx.stroke(); }
  for (let y = 0; y <= rows; y++) { ctx.beginPath(); ctx.moveTo(0, y * cell); ctx.lineTo(canvas.width, y * cell); ctx.stroke(); }
  const pulse = 8 + Math.sin(Date.now() / 150) * 2;
  ctx.shadowBlur = 22; ctx.shadowColor = '#35f2d0'; ctx.fillStyle = '#35f2d0'; ctx.beginPath(); ctx.arc(game.shard.x * cell + 18, game.shard.y * cell + 18, pulse, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
  game.hazards.forEach(h => { ctx.shadowBlur = 15; ctx.shadowColor = '#ff4d78'; ctx.fillStyle = '#ff4d78'; ctx.beginPath(); ctx.arc(h.x * cell + 18, h.y * cell + 18, 11, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0; });
  const px = game.player.x * cell + 18, py = game.player.y * cell + 18;
  ctx.shadowBlur = 22; ctx.shadowColor = '#42aaff'; ctx.fillStyle = '#42aaff'; ctx.beginPath(); ctx.arc(px, py, 12, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
  ctx.fillStyle = '#eafcff'; ctx.font = 'bold 12px Orbitron'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('H', px, py + 1);
  ctx.fillStyle = '#ff7a99'; ctx.font = '10px Orbitron'; ctx.textAlign = 'left'; ctx.fillText('♥ '.repeat(game.lives), 10, 15);
}
function movePlayer(dx, dy) {
  if (!game?.active) return;
  const nx = Math.max(0, Math.min(cols - 1, game.player.x + dx)), ny = Math.max(0, Math.min(rows - 1, game.player.y + dy));
  if (nx === game.player.x && ny === game.player.y) return;
  game.player = { x: nx, y: ny };
  if (navigator.vibrate && 'ontouchstart' in window) navigator.vibrate(8);
  if (nx === game.shard.x && ny === game.shard.y) {
    game.score++; const cfg = levels[levelIndex]; $('gameScore').textContent = `${String(game.score).padStart(2, '0')} / ${String(cfg.target).padStart(2, '0')}`;
    game.shard = randomCell([game.player, ...game.hazards]);
    if (game.score >= cfg.target) { finishLevel(true); return; }
  }
  if (game.hazards.some(h => h.x === nx && h.y === ny)) loseLife();
  drawGame();
}
function loseLife() {
  if (!game?.active) return; game.lives--;
  if (game.lives <= 0) { finishLevel(false, 'نقاط الفيروس استهلكت كل المحاولات.'); return; }
  game.player = randomCell([game.shard, ...game.hazards]);
}
function moveHazards() {
  if (!game?.active) return;
  game.hazards = game.hazards.map(h => {
    const m = [{ x: 0, y: 1 }, { x: 0, y: -1 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 0 }][Math.floor(Math.random() * 5)];
    return { x: Math.max(0, Math.min(cols - 1, h.x + m.x)), y: Math.max(0, Math.min(rows - 1, h.y + m.y)) };
  });
  if (game.hazards.some(h => h.x === game.player.x && h.y === game.player.y)) loseLife(); drawGame();
}
function finishLevel(won, reason = '') {
  if (!game?.active) return; game.active = false; clearInterval(timerInterval); clearInterval(hazardInterval);
  const result = $('gameResult'); result.hidden = false;
  if (!won) {
    result.innerHTML = `<h3>RUN INTERRUPTED</h3><p>${escapeHTML(reason)} جمعت ${game.score} من ${levels[levelIndex].target}. نقاط الخبرة الحالية: ${totalXP} XP.</p><button id="retryGame" type="button">إعادة المرحلة ↻</button>`;
    $('retryGame').addEventListener('click', startLevel); return;
  }
  totalXP += levels[levelIndex].reward; $('gameReward').textContent = `${totalXP} XP`;
  if (levelIndex < levels.length - 1) {
    result.innerHTML = `<h3>LEVEL ${levelIndex + 1} CLEARED // +${levels[levelIndex].reward} XP</h3><p>ممتاز يا ${escapeHTML(visitorName)}. فتحت المرحلة التالية، ودي أصعب شوية.</p><button id="nextLevel" type="button">المرحلة التالية ↗</button>`;
    $('nextLevel').addEventListener('click', () => { levelIndex++; startLevel(); });
  } else {
    const record = readRecord();
    try { localStorage.setItem(recordKey, JSON.stringify({ best: Math.max(record.best, totalXP), runs: record.runs + 1 })); } catch {}
    renderRecord();
    result.innerHTML = `<h3>ALL SYSTEMS OVERRIDDEN</h3><p>أنهيت كل المراحل يا ${escapeHTML(visitorName)}. مكافأتك ${totalXP} XP ولقب <b>HOPA RUNNER</b>. البوابة اتفتحت.</p><div class="reward-stamp">✦ HOPA RUNNER ✦</div><button id="enterSite" type="button">ادخل الموقع ↙</button>`;
    $('enterSite').addEventListener('click', enterSite);
  }
}
$('pauseGame').addEventListener('click', () => {
  if (!game || (!game.active && !isPaused)) return;
  if (!isPaused) {
    isPaused = true; game.active = false;
    clearInterval(timerInterval); clearInterval(hazardInterval); cancelAnimationFrame(animationFrame);
    timerInterval = hazardInterval = animationFrame = 0;
    gameStage.classList.add('is-paused'); $('pauseGame').textContent = 'استكمال اللعب';
  } else {
    isPaused = false; game.active = true; gameStage.classList.remove('is-paused');
    $('pauseGame').textContent = 'إيقاف مؤقت';
    timerInterval = setInterval(() => {
      if (!game?.active) return; game.time--; $('gameTime').textContent = String(game.time).padStart(2, '0');
      if (game.time <= 0) finishLevel(false, 'الوقت خلص قبل اكتمال جمع الشحنات.');
    }, 1000);
    hazardInterval = setInterval(moveHazards, levels[levelIndex].speed);
    animationFrame = requestAnimationFrame(gameLoop);
  }
});
function enterSite() { stopGame(); gate.classList.add('gate-exit'); document.body.classList.remove('gated'); setTimeout(() => gate.remove(), 480); }
const keyMoves = { ArrowUp: [0, -1], w: [0, -1], W: [0, -1], ArrowDown: [0, 1], s: [0, 1], S: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0], ArrowRight: [1, 0], d: [1, 0], D: [1, 0] };
document.addEventListener('keydown', event => { if (keyMoves[event.key] && !gameStage.hidden) { event.preventDefault(); movePlayer(...keyMoves[event.key]); } });
const touchMoves = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
let swipeStart = null;
canvas.addEventListener('touchstart', event => {
  const t = event.changedTouches[0]; swipeStart = { x: t.clientX, y: t.clientY };
}, { passive: true });
canvas.addEventListener('touchend', event => {
  if (!swipeStart) return;
  const t = event.changedTouches[0], dx = t.clientX - swipeStart.x, dy = t.clientY - swipeStart.y;
  swipeStart = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
  if (Math.abs(dx) > Math.abs(dy)) movePlayer(dx > 0 ? 1 : -1, 0);
  else movePlayer(0, dy > 0 ? 1 : -1);
}, { passive: true });
document.querySelectorAll('.game-controls button').forEach(button => {
  const move = () => movePlayer(...touchMoves[button.dataset.dir]);
  button.addEventListener('pointerdown', event => { event.preventDefault(); move(); clearInterval(touchHold); touchHold = setInterval(move, 145); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(type => button.addEventListener(type, () => clearInterval(touchHold)));
  button.addEventListener('click', event => { if (event.detail === 0) move(); });
});

// Interactive project case files
const projectDetails = {
  birthday: { code: 'PROJECT / 01', title: 'موقع مفاجأة تفاعلي', description: 'مشروع ويب شخصي بفكرة سردية، رسائل ومحتوى مرئي وانتقالات مصممة لخلق تجربة مختلفة عن صفحات التهنئة التقليدية.', meta: 'HTML • CSS • JavaScript • Responsive UI' },
  hopa: { code: 'PROJECT / 02', title: 'HOPA Digital Experience', description: 'الموقع الحالي: بوابة دخول سينمائية، لعبة بثلاث مراحل، نظام مكافآت، أكواد سرية، ومعرض أعمال تفاعلي.', meta: 'Frontend • Canvas Game • Touch Controls' },
  python: { code: 'PROJECT / 03', title: 'Python Lab', description: 'مساحة مخصصة لعرض أدوات وأتمتة ومشروعات Python القادمة. سيتم إضافة تفاصيل وروابط فعلية عند اكتمال كل مشروع.', meta: 'Python • Automation • Tools' }
};
const projectDialog = $('projectDialog');
document.querySelectorAll('.project-open').forEach(card => card.addEventListener('click', () => {
  const data = projectDetails[card.dataset.project]; $('dialogCode').textContent = data.code; $('dialogTitle').textContent = data.title;
  $('dialogDescription').textContent = data.description; $('dialogMeta').textContent = data.meta;
  projectDialog.showModal();
}));
$('dialogClose').addEventListener('click', () => projectDialog.close());
projectDialog.addEventListener('click', event => { if (event.target === projectDialog) projectDialog.close(); });

// Fast project filtering and keyboard-friendly command navigation.
const projectSearch = $('projectSearch'), projectCards = [...document.querySelectorAll('.project-card')];
projectSearch.addEventListener('input', () => {
  const query = projectSearch.value.trim().toLocaleLowerCase();
  let visible = 0;
  projectCards.forEach(card => {
    const match = card.textContent.toLocaleLowerCase().includes(query);
    card.hidden = !match; if (match) visible++;
  });
  $('projectCount').textContent = `${visible} من ${projectCards.length} مشاريع`;
});
const commandDialog = $('commandDialog'), commandSearch = $('commandSearch'), commandResults = $('commandResults');
function openCommand() { if (!commandDialog.open) commandDialog.showModal(); commandSearch.value = ''; filterCommands(); commandSearch.focus(); }
function filterCommands() {
  const q = commandSearch.value.trim().toLocaleLowerCase();
  commandResults.querySelectorAll('button').forEach(item => item.hidden = !item.textContent.toLocaleLowerCase().includes(q));
}
$('commandOpen').addEventListener('click', openCommand);
$('commandClose').addEventListener('click', () => commandDialog.close());
commandSearch.addEventListener('input', filterCommands);
commandResults.addEventListener('click', event => {
  const button = event.target.closest('button[data-target]');
  if (!button) return;
  commandDialog.close(); document.querySelector(button.dataset.target)?.scrollIntoView({ behavior: 'smooth' });
});
document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); openCommand(); }
});
commandDialog.addEventListener('click', event => { if (event.target === commandDialog) commandDialog.close(); });

// Secret codes are harmless local Easter eggs, not authentication.
const secretMessages = {
  HOPA404: 'SYSTEM MESSAGE: مش كل حاجة ضاعت معناها النهاية. أحيانًا 404 مجرد بداية لطريق جديد. ✦',
  NEON: 'NEON MODE: خليك واضح، وسيب أثرك من غير ما تحتاج تقلد حد.',
  ELMASRY: 'IDENTITY CONFIRMED: ورا كل اسم حكاية، ودي لسه أول صفحة من حكاية HOPA.'
};
$('secretForm').addEventListener('submit', event => {
  event.preventDefault(); const code = $('secretCode').value.trim().toUpperCase();
  $('secretFeedback').textContent = secretMessages[code] || 'ACCESS DENIED // الكود مش صحيح. جرّب تاني وابحث في الموقع عن تلميحات.';
  $('secretFeedback').classList.toggle('secret-success', Boolean(secretMessages[code]));
  if (secretMessages[code]) { $('secretCode').value = ''; if (navigator.vibrate) navigator.vibrate([25, 40, 25]); }
});

// Cinematic gratitude overlay
const gratitudeCinema = $('gratitudeCinema');
$('gratitudeReveal').addEventListener('click', () => { gratitudeCinema.classList.add('show'); gratitudeCinema.setAttribute('aria-hidden', 'false'); document.body.classList.add('cinema-open'); });
function closeGratitude() { gratitudeCinema.classList.remove('show'); gratitudeCinema.setAttribute('aria-hidden', 'true'); document.body.classList.remove('cinema-open'); }
$('gratitudeClose').addEventListener('click', closeGratitude);
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeGratitude(); });

// V6: harmless visual prank only. No device scanning, file access, or system changes.
(() => {
  const launch = document.getElementById('prankLaunch');
  const overlay = document.getElementById('prankOverlay');
  if (!launch || !overlay) return;
  const close = document.getElementById('prankClose');
  const done = document.getElementById('prankDone');
  const progress = document.getElementById('prankProgress');
  const status = document.getElementById('prankStatus');
  const log = document.getElementById('prankLog');
  const terminal = document.getElementById('prankTerminal');
  const reveal = document.getElementById('prankReveal');
  let timers = [];
  function clearTimers(){ timers.forEach(clearTimeout); timers = []; }
  function endPrank(){ clearTimers(); overlay.hidden = true; document.body.style.overflow = ''; }
  function runPrank(){
    clearTimers(); terminal.hidden = false; reveal.hidden = true; log.replaceChildren();
    progress.style.width = '0%'; status.textContent = 'Initializing cinematic simulation...';
    overlay.hidden = false; document.body.style.overflow = 'hidden';
    const lines = [
      '[SIMULATION] Establishing cinematic connection...',
      '[SIMULATION] Mapping imaginary firewall...',
      '[SIMULATION] Searching for absolutely nothing...',
      '[SIMULATION] Encrypting 0 files (yes, zero)...',
      '[SIMULATION] Preparing the big reveal...'
    ];
    lines.forEach((line, index) => timers.push(setTimeout(() => {
      const p = document.createElement('p'); p.textContent = line; log.appendChild(p);
      progress.style.width = `${(index + 1) * 20}%`;
      status.textContent = ['Analyzing visual effects...','Running fake security sequence...','Still just a simulation...','No files are being touched...','Almost time for the reveal...'][index];
    }, 650 * (index + 1))));
    timers.push(setTimeout(() => { terminal.hidden = true; reveal.hidden = false; }, 3900));
  }
  launch.addEventListener('click', runPrank);
  close.addEventListener('click', endPrank);
  done.addEventListener('click', endPrank);
  overlay.addEventListener('click', event => { if (event.target === overlay && !reveal.hidden) endPrank(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !overlay.hidden) endPrank(); });
})();

// HOPA V7 puzzle: a simple, solvable riddle with progressive hints.
(() => {
  const form = document.getElementById('hopaPuzzleForm');
  if (!form) return;
  const input = document.getElementById('hopaPuzzleInput');
  const feedback = document.getElementById('puzzleFeedback');
  const hint = document.getElementById('puzzleHint');
  let hintLevel = 0;
  const hints = [
    'التلميح الأول: أنا مش برنامج واحد، أنا طبقة حماية.',
    'التلميح الثاني: اسمي بالإنجليزي 8 حروف، وببدأ بحرف F.',
    'التلميح الأخير: اسمي Firewall.'
  ];
  hint.addEventListener('click', () => {
    hintLevel = Math.min(hintLevel + 1, hints.length - 1);
    feedback.textContent = hints[hintLevel];
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const answer = input.value.trim().toLowerCase().replace(/[\s_-]/g, '');
    if (answer === 'firewall') {
      feedback.textContent = 'ACCESS GRANTED ✦ صح عليك! السر اتفتح: الحماية القوية بتبدأ من فهم المخاطر قبل ما تحصل. HOPA شايفك!';
      feedback.classList.add('puzzle-solved');
      input.disabled = true;
      form.querySelector('button').disabled = true;
      hint.hidden = true;
      if (navigator.vibrate) navigator.vibrate([30, 50, 30]);
    } else {
      feedback.textContent = 'لسه مش دي الإجابة. فكّر في الجدار اللي بيحمي الشبكة، وجرب تاني.';
      feedback.classList.remove('puzzle-solved');
    }
  });
})();
