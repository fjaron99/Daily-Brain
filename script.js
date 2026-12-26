import {
  dayIndex, dailyWord, evaluateWord, restoreWordGuesses, keyboardMarks,
  moveBoard, canMove, valid2048Snapshot, dailyPuzzle, restoreSudoku, sudokuConflicts, validSudoku
} from "./game-core.js";

const $ = id => document.getElementById(id);
const memoryStore = new Map();
function read(key) {
  try { return localStorage.getItem(key) ?? memoryStore.get(key) ?? null; }
  catch { return memoryStore.get(key) ?? null; }
}
function save(key, value) {
  memoryStore.set(key, String(value));
  try { localStorage.setItem(key, String(value)); } catch { /* Session-only fallback. */ }
}
function readJSON(key) { try { return JSON.parse(read(key)); } catch { return null; } }
function saveJSON(key, value) { save(key, JSON.stringify(value)); }
function count(value, max = 1000000) {
  const n = Number(value);
  return Number.isSafeInteger(n) && n >= 0 && n <= max ? n : 0;
}

let active = "word", day = -1, target = "", guesses = [], current = "", over = false;
let puzzle, grid, sudokuCells = [], midnightTimer;
const keys = new Map();
function wordSolved() { return guesses.at(-1) === target; }
function recordWordWin() {
  const last = count(read("dbl2_last"));
  if (last !== day) {
    save("dbl2_streak", last === day - 1 ? count(read("dbl2_streak")) + 1 : 1);
    save("dbl2_last", day);
  }
}
function updateDashboard() {
  const last = count(read("dbl2_last")), streak = count(read("dbl2_streak"));
  const days = last === day || last === day - 1 ? streak : 0;
  $("streak-display").textContent = days + "-day streak";
  const solved = Number(wordSolved()) + Number(Boolean(grid && validSudoku(grid)));
  $("today-progress").textContent = solved + " of 2 solved";
  $("daily-progress").value = solved;
}
function updateCountdown() {
  const remaining = Math.max(0, (day + 1) * 86400000 - Date.now());
  const minutes = Math.ceil(remaining / 60000);
  $("reset-countdown").textContent = "Resets in " + Math.floor(minutes / 60) + "h " + (minutes % 60) + "m · UTC";
}
function scheduleMidnight() {
  clearTimeout(midnightTimer);
  midnightTimer = setTimeout(checkDay, Math.max(50, (day + 1) * 86400000 - Date.now() + 50));
}
function checkDay() {
  const today = dayIndex();
  if (today === day) { updateCountdown(); return false; }
  const rolledOver = day !== -1;
  day = today; target = dailyWord(day); current = "";
  const savedWord = readJSON("dbl3_word");
  guesses = restoreWordGuesses(savedWord?.day === day ? savedWord.guesses : [], target);
  over = wordSolved() || guesses.length === 6;
  if (wordSolved()) recordWordWin();
  puzzle = dailyPuzzle(day);
  const savedSudoku = readJSON("dbl3_sudoku");
  grid = restoreSudoku(savedSudoku?.day === day ? savedSudoku.values : null, puzzle);
  const date = new Date(day * 86400000);
  $("daily-date").dateTime = date.toISOString().slice(0, 10);
  $("daily-date").textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "long", month: "short", day: "numeric", timeZone: "UTC"
  }).format(date);
  renderWord(); showWordResult(); buildSudoku(); updateDashboard(); updateCountdown(); scheduleMidnight();
  if (rolledOver) {
    $("word-msg").textContent = "A new daily puzzle is ready.";
    $("sudoku-msg").textContent = "A new daily puzzle is ready.";
  }
  return true;
}

function renderWord() {
  const board = $("word-grid");
  board.replaceChildren();
  for (let r = 0; r < 6; r++) {
    const row = document.createElement("div"); row.className = "word-row"; row.setAttribute("role", "row");
    const word = guesses[r] || (r === guesses.length && !over ? current : "");
    const marks = guesses[r] ? evaluateWord(guesses[r], target) : [];
    for (let c = 0; c < 5; c++) {
      const tile = document.createElement("div");
      tile.className = "tile" + (marks[c] ? " " + marks[c] : word[c] ? " filled" : "");
      tile.textContent = word[c] || ""; tile.setAttribute("role", "gridcell");
      tile.setAttribute("aria-label", "Row " + (r+1) + ", column " + (c+1) + ", " + (word[c] || "empty") + (marks[c] ? ", " + marks[c] : ""));
      row.appendChild(tile);
    }
    board.appendChild(row);
  }
  const marks = keyboardMarks(guesses, target);
  for (const [letter, button] of keys) {
    button.className = "key" + (letter.length > 1 ? " wide" : "") + (marks[letter] ? " " + marks[letter] : "");
    button.setAttribute("aria-label", letter === "⌫" ? "Backspace" : letter === "ENTER" ? "Submit guess" : letter + (marks[letter] ? ", " + marks[letter] : ""));
    button.disabled = over;
  }
}
function showWordResult() {
  $("word-msg").textContent = over ? (wordSolved() ? "Solved in " + guesses.length + "/6!" : "The word was " + target + ".") : "";
  $("share-word").hidden = !over; $("share-output").hidden = true;
}
function key(ch) {
  checkDay();
  if (over) return;
  if (ch === "ENTER") {
    if (current.length !== 5) { $("word-msg").textContent = "Enter five letters."; return; }
    guesses.push(current); current = "";
    over = wordSolved() || guesses.length === 6;
    saveJSON("dbl3_word", { day, guesses });
    if (wordSolved()) recordWordWin();
    showWordResult(); updateDashboard();
  } else if (ch === "⌫") { current = current.slice(0, -1); $("word-msg").textContent = ""; }
  else if (/^[A-Z]$/.test(ch) && current.length < 5) { current += ch; $("word-msg").textContent = ""; }
  renderWord();
}
["QWERTYUIOP", "ASDFGHJKL", "⌫ZXCVBNM"].forEach((letters, i) => {
  const row = document.createElement("div"); row.className = "kb-row";
  const chars = [...letters]; if (i === 2) chars.push("ENTER");
  for (const ch of chars) {
    const button = document.createElement("button"); button.type = "button"; button.textContent = ch;
    button.addEventListener("click", () => key(ch)); keys.set(ch, button); row.appendChild(button);
  }
  $("keyboard").appendChild(row);
});
$("share-word").addEventListener("click", async () => {
  const symbols = { correct: "🟩", present: "🟨", absent: "⬛" };
  const result = "Daily Brain Lab " + $("daily-date").textContent + "\n" +
    guesses.map(word => evaluateWord(word, target).map(mark => symbols[mark]).join("")).join("\n") +
    "\n" + location.origin + location.pathname;
  try { await navigator.clipboard.writeText(result); $("word-msg").textContent = "Result copied."; }
  catch {
    $("share-output").value = result; $("share-output").hidden = false;
    $("share-output").focus(); $("share-output").select();
    $("word-msg").textContent = "Copy the selected result manually.";
  }
});

let board, score = 0, best = count(read("dbl2_best2048"), 1e12), undo = null;
function spawn() {
  const empty = [];
  board.forEach((row, r) => row.forEach((v, c) => { if (!v) empty.push([r,c]); }));
  if (empty.length) {
    const [r,c] = empty[Math.floor(Math.random() * empty.length)];
    board[r][c] = Math.random() < 0.9 ? 2 : 4;
  }
}
function save2048() { saveJSON("dbl3_2048", { board, score, undo }); }
function draw2048(message = "") {
  $("board-2048").replaceChildren();
  for (const v of board.flat()) {
    const cell = document.createElement("div");
    cell.className = "cell-2048" + (v ? " tile-" + Math.min(12, Math.log2(v)) : "");
    cell.textContent = v || ""; cell.setAttribute("aria-label", v ? String(v) : "Empty");
    $("board-2048").appendChild(cell);
  }
  $("score-2048").textContent = score; $("best-2048").textContent = best;
  $("undo-2048").disabled = !undo;
  $("game2048-msg").textContent = !canMove(board) ? "No moves left. Undo or start a new game." :
    message || (board.some(row => row.some(v => v >= 2048)) ? "2048 reached! Keep playing." : "");
}
function reset2048() {
  board = Array.from({length:4}, () => Array(4).fill(0)); score = 0; undo = null;
  spawn(); spawn(); save2048(); draw2048("New game started.");
}
function move(dir) {
  const result = moveBoard(board, dir);
  if (!result.changed) return;
  undo = { board: board.map(row => row.slice()), score };
  board = result.board; score += result.score; best = Math.max(best, score);
  save("dbl2_best2048", best); spawn(); save2048(); draw2048();
}
const saved2048 = readJSON("dbl3_2048");
if (valid2048Snapshot(saved2048) && saved2048.board.some(row => row.some(Boolean))) {
  board = saved2048.board; score = saved2048.score;
  undo = valid2048Snapshot(saved2048.undo) ? saved2048.undo : null;
  best = Math.max(best, score); draw2048();
} else reset2048();
$("new-2048").addEventListener("click", () => {
  if (!confirm("Start a new 2048 game? Your current board will be reset.")) return;
  reset2048();
});
$("undo-2048").addEventListener("click", () => {
  if (!undo) return;
  board = undo.board; score = undo.score; undo = null; save2048(); draw2048("Move undone.");
});
document.querySelectorAll("[data-move]").forEach(button => button.addEventListener("click", () => move(button.dataset.move)));
let touch = null;
$("board-2048").addEventListener("touchstart", e => {
  touch = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null;
}, {passive:true});
$("board-2048").addEventListener("touchcancel", () => { touch = null; });
$("board-2048").addEventListener("touchend", e => {
  if (!touch || active !== "g2048" || !e.changedTouches.length) { touch = null; return; }
  const dx = e.changedTouches[0].clientX - touch[0], dy = e.changedTouches[0].clientY - touch[1]; touch = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) >= 25) move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
});

function refreshSudoku() {
  const conflicts = new Set(sudokuConflicts(grid));
  sudokuCells.forEach((cell, i) => {
    cell.classList.toggle("conflict", conflicts.has(i));
    cell.setAttribute("aria-invalid", String(conflicts.has(i)));
  });
  if (validSudoku(grid)) $("sudoku-msg").textContent = "Solved! Nice work.";
  updateDashboard();
}
function buildSudoku() {
  $("sudoku-grid").replaceChildren(); sudokuCells = []; $("sudoku-msg").textContent = "";
  grid.forEach((row, r) => row.forEach((value, c) => {
    const input = document.createElement("input");
    input.className = "s-cell" + (puzzle[r][c] ? " given" : ""); input.value = value || "";
    input.readOnly = Boolean(puzzle[r][c]); input.inputMode = "numeric"; input.maxLength = 1;
    input.setAttribute("aria-label", "Row " + (r+1) + ", column " + (c+1) + (input.readOnly ? ", given" : ""));
    input.addEventListener("input", () => {
      if (checkDay()) return;
      input.value = input.value.replace(/[^1-6]/g, "").slice(0, 1);
      grid[r][c] = Number(input.value) || 0;
      saveJSON("dbl3_sudoku", { day, values: grid.flat() });
      $("sudoku-msg").textContent = ""; refreshSudoku();
    });
    sudokuCells.push(input); $("sudoku-grid").appendChild(input);
  }));
  refreshSudoku();
}
$("check-sudoku").addEventListener("click", () => {
  checkDay();
  $("sudoku-msg").textContent = validSudoku(grid) ? "Solved! Nice work." :
    sudokuConflicts(grid).length ? "Resolve the highlighted conflicts." : "Keep going. Every cell needs a number from 1 to 6.";
});
$("reset-sudoku").addEventListener("click", () => {
  checkDay();
  if (grid.some((row,r) => row.some((v,c) => !puzzle[r][c] && v)) && !confirm("Clear your entries for today's Sudoku?")) return;
  grid = puzzle.map(row => row.slice()); saveJSON("dbl3_sudoku", { day, values: grid.flat() });
  buildSudoku(); $("sudoku-msg").textContent = "Entries reset.";
});

let level = 1, sequence = "", memoryTimer = null, finished = false;
let memBest = Math.max(1, Math.min(10, count(read("dbl2_memory_best"))));
$("mem-best").textContent = memBest;
function cancelMemory() {
  clearTimeout(memoryTimer); memoryTimer = null; sequence = "";
  $("memory-form").hidden = true; $("mem-start").hidden = false;
  $("mem-display").textContent = "Ready?";
}
function randomDigits(length) {
  let digits = "";
  while (digits.length < length) {
    const bytes = crypto.getRandomValues(new Uint8Array(length));
    for (const byte of bytes) if (byte < 250 && digits.length < length) digits += String(byte % 10);
  }
  return digits;
}
$("mem-start").addEventListener("click", () => {
  cancelMemory();
  if (finished) { level = 1; finished = false; }
  $("mem-level").textContent = level;
  sequence = randomDigits(level + 2); $("mem-display").textContent = sequence; $("mem-start").hidden = true;
  memoryTimer = setTimeout(() => {
    memoryTimer = null; $("mem-display").textContent = "Type the digits";
    $("memory-form").hidden = false; $("mem-input").value = ""; $("mem-input").focus();
  }, Math.max(1800, sequence.length * 650));
});
$("memory-form").addEventListener("submit", e => {
  e.preventDefault();
  if (!sequence) return;
  if ($("mem-input").value === sequence) {
    memBest = Math.max(memBest, level); save("dbl2_memory_best", memBest);
    if (level === 10) { finished = true; $("mem-display").textContent = "All 10 levels complete!"; }
    else { level++; $("mem-display").textContent = "Correct!"; }
  } else { level = 1; $("mem-display").textContent = "Try again"; }
  sequence = ""; $("mem-level").textContent = level; $("mem-best").textContent = memBest;
  $("memory-form").hidden = true; $("mem-start").hidden = false;
  $("mem-start").textContent = finished ? "Play again" : "Start level " + level;
});

document.querySelectorAll("[data-tab]").forEach(button => button.addEventListener("click", () => {
  active = button.dataset.tab;
  document.querySelectorAll(".panel").forEach(panel => panel.classList.toggle("active", panel.id === active));
  document.querySelectorAll("[data-tab]").forEach(b => {
    const on = b === button; b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on));
  });
  if (active !== "memory") cancelMemory();
  checkDay();
}));
document.addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.target.closest("input, textarea, select, [contenteditable=true]")) return;
  if (e.target.closest("button, a") && (e.key === "Enter" || e.key === " ")) return;
  if (active === "word") {
    const ch = e.key === "Backspace" ? "⌫" : e.key === "Enter" ? "ENTER" : e.key.toUpperCase();
    if (ch === "⌫" || ch === "ENTER" || /^[A-Z]$/.test(ch)) { e.preventDefault(); key(ch); }
  } else if (active === "g2048") {
    const dir = {ArrowLeft:"left", ArrowRight:"right", ArrowUp:"up", ArrowDown:"down"}[e.key];
    if (dir) { e.preventDefault(); move(dir); }
  }
});
checkDay();
window.addEventListener("focus", checkDay);
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkDay(); });
setInterval(checkDay, 60000);
