// STREAK SYSTEM
const todayKey = new Date().toISOString().slice(0, 10);
const dayNumber = Math.floor((new Date() - new Date('2026-12-20')) / 86400000) + 1;

function updateStreakDisplay() {
  const streak = parseInt(localStorage.getItem('dbl_streak') || '0');
  document.getElementById('streak-display').innerText = `🔥 ${streak}-Day Streak`;
}

function markDailyWin() {
  const last = localStorage.getItem('dbl_last_win');
  let streak = parseInt(localStorage.getItem('dbl_streak') || '0');
  if (last!== todayKey) {
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    streak = (last === yesterday)? streak + 1 : 1;
    localStorage.setItem('dbl_streak', streak);
    localStorage.setItem('dbl_last_win', todayKey);
  }
  updateStreakDisplay();
}

updateStreakDisplay();

function switchTab(id, btn) {
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  btn.classList.add('active');
}

// 1. DAILY WORD
const WORDS = [
  "BRAIN",
  "SPARK",
  "FOCUS",
  "REACT",
  "SMART",
  "FLASH",
  "POWER",
  "LOGIC",
  "SKILL",
  "SWIFT",
  "QUEST",
  "SHARP",
  "PULSE",
  "PIXEL",
  "SCORE",
  "LEVEL",
  "BOOST",
  "PRIME",
  "CLUTCH",
  "GHOST"
];
const secretWord = WORDS[Math.abs(dayNumber) % WORDS.length];
document.getElementById('word-title').innerText = `Daily Word #${Math.max(1, dayNumber)}`;
let guesses = [];
let currentGuess = "";
let wordOver = false;

const wordGrid = document.getElementById('word-grid');
for (let r = 0; r < 6; r++) {
  const row = document.createElement('div');
  row.className = 'word-row';
  for (let c = 0; c < 5; c++) {
    const tile = document.createElement('div');
    tile.className = 'tile';
    tile.id = `t-${r}-${c}`;
    row.appendChild(tile);
  }
  wordGrid.appendChild(row);
}

const KB = [
  "QWERTYUIOP",
  "ASDFGHJKL",
  "ZXCVBNM"
];
const kbEl = document.getElementById('keyboard');
KB.forEach((rowStr, idx) => {
  const r = document.createElement('div');
  r.className = 'kb-row';
  if (idx === 2) {
    const ent = document.createElement('button');
    ent.className = 'key wide';
    ent.innerText = 'ENTER';
    ent.onclick = submitWordGuess;
    r.appendChild(ent);
  }
  rowStr.split('').forEach(ch => {
    const k = document.createElement('button');
    k.className = 'key';
    k.innerText = ch;
    k.onclick = () => addLetter(ch);
    r.appendChild(k);
  });
  if (idx === 2) {
    const del = document.createElement('button');
    del.className = 'key wide';
    del.innerText = '⌫';
    del.onclick = delLetter;
    r.appendChild(del);
  }
  kbEl.appendChild(r);
});

function addLetter(ch) {
  if (wordOver || currentGuess.length >= 5) return;
  currentGuess += ch;
  renderCurrentGuess();
}

function delLetter() {
  if (wordOver || currentGuess.length === 0) return;
  currentGuess = currentGuess.slice(0, -1);
  renderCurrentGuess();
}

function renderCurrentGuess() {
  const r = guesses.length;
  for (let c = 0; c < 5; c++) {
    document.getElementById(`t-${r}-${c}`).innerText = currentGuess[c] || '';
  }
}

function submitWordGuess() {
  if (wordOver || currentGuess.length < 5) return;
  const r = guesses.length;
  const evalRow = [];
  for (let c = 0; c < 5; c++) {
    const tile = document.getElementById(`t-${r}-${c}`);
    const ch = currentGuess[c];
    if (ch === secretWord[c]) {
      tile.classList.add('correct');
      evalRow.push('🟩');
    } else if (secretWord.includes(ch)) {
      tile.classList.add('present');
      evalRow.push('🟨');
    } else {
      tile.classList.add('absent');
      evalRow.push('⬛');
    }
  }
  guesses.push(evalRow.join(''));
  if (currentGuess === secretWord) {
    wordOver = true;
    document.getElementById('word-msg').innerText = `Solved in ${guesses.length}/6!`;
    document.getElementById('share-word-btn').style.display = 'inline-block';
    markDailyWin();
  } else if (guesses.length === 6) {
    wordOver = true;
    document.getElementById('word-msg').innerText = `Word was: ${secretWord}`;
    document.getElementById('share-word-btn').style.display = 'inline-block';
  }
  currentGuess = "";
}

document.addEventListener('keydown', e => {
  if (!document.getElementById('word').classList.contains('active')) return;
  if (e.key === 'Enter') submitWordGuess();
  else if (e.key === 'Backspace') delLetter();
  else if (/^[a-zA-Z]$/.test(e.key)) addLetter(e.key.toUpperCase());
});

function shareWordResult() {
  const txt = `Daily Brain Lab #${Math.max(1, dayNumber)} (${guesses.length}/6)\n` + guesses.join('\n') + `\nPlay free: ${window.location.href}`;
  navigator.clipboard.writeText(txt).then(() => {
    document.getElementById('word-msg').innerText = 'Copied result grid to clipboard!';
  });
}

// 2. 2048
let board2048 = [];
let score2048 = 0;
const COLORS_2048 = {
  0: '#0f172a',
  2: '#1e293b',
  4: '#334155',
  8: '#0284c7',
  16: '#0369a1',
  32: '#2563eb',
  64: '#4f46e5',
  128: '#7c3aed',
