const LEGACY_WORDS = ["BRAIN","SPARK","FOCUS","REACT","SMART","FLASH","POWER","LOGIC","SKILL","SWIFT","QUEST","SHARP","PULSE","PIXEL","SCORE","LEVEL","BOOST","PRIME","GHOST"];
export const WORDS = [...LEGACY_WORDS, ...`ACORN ADAPT ADORE ALBUM ALERT ALIVE APPLE ARROW BEACH BERRY BLOOM BOARD BREAD BRICK BRISK BROOK BROWN BRUSH CHAIR CHARM CHESS CHIME CIVIC CLOUD COAST CORAL CRANE CREST DANCE DELTA DREAM DRIFT EARTH EMBER FIELD FLAME FLEET FLOUR FROST FRUIT GAMES GLASS GRACE GRAPE GRASS GREEN HAPPY HEART HONEY HOUSE IMAGE IVORY JELLY JUICE KNIFE LEMON LIGHT LILAC LUNCH MAGIC MAPLE MELON MERRY METAL MIGHT MISTY MOTOR MUSIC NOBLE OCEAN OLIVE OPERA ORBIT ORGAN PAINT PAPER PEACH PEARL PILOT PLANT PLATE PLUME POINT QUIET RANGE RAVEN RIVER ROBOT ROUND SCALE SCENE SHELL SHINE SHORE SILKY SMILE SOLAR SOUND SPACE SPEAR STONE STORM STORY SUGAR SUNNY TABLE TIGER TOWER TRACE TRAIN TREND TRUST VALOR VIVID WATER WHALE WHEAT WHITE WINDY WORLD YOUNG ZEBRA`.split(" ")];
// Keep the existing daily puzzles unchanged until the new rotation begins.
export const ROTATION_START = Math.floor(Date.UTC(2027, 0, 1) / 86400000);
function shuffled(values, seed) {
  const result = values.slice();
  let state = (seed >>> 0) || 0x9e3779b9;
  for (let i = result.length - 1; i > 0; i--) {
    state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
    const j = (state >>> 0) % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export function dayIndex(date = new Date()) {
  return Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 86400000);
}
export function dailyWord(day) {
  if (day < ROTATION_START) return LEGACY_WORDS[((day % LEGACY_WORDS.length) + LEGACY_WORDS.length) % LEGACY_WORDS.length];
  const offset = day - ROTATION_START, cycle = Math.floor(offset / WORDS.length);
  return shuffled(WORDS, ROTATION_START + cycle)[offset % WORDS.length];
}
export function evaluateWord(guess, target) {
  if (guess.length !== target.length) throw new Error("Words must have equal lengths");
  const result = Array(guess.length).fill("absent"), counts = {};
  for (let i = 0; i < target.length; i++) {
    if (guess[i] === target[i]) result[i] = "correct";
    else counts[target[i]] = (counts[target[i]] || 0) + 1;
  }
  for (let i = 0; i < guess.length; i++) {
    if (result[i] === "correct") continue;
    if (counts[guess[i]] > 0) { result[i] = "present"; counts[guess[i]]--; }
  }
  return result;
}
export function restoreWordGuesses(value, target) {
  if (!Array.isArray(value) || value.length > 6) return [];
  const guesses = [];
  for (const word of value) {
    if (typeof word !== "string" || !/^[A-Z]{5}$/.test(word)) return [];
    guesses.push(word);
    if (word === target) break;
  }
  return guesses;
}
export function keyboardMarks(guesses, target) {
  const rank = { absent: 1, present: 2, correct: 3 }, marks = {};
  for (const word of guesses) evaluateWord(word, target).forEach((mark, i) => {
    if (!marks[word[i]] || rank[mark] > rank[marks[word[i]]]) marks[word[i]] = mark;
  });
  return marks;
}
export function slideLine(line) {
  const values = line.filter(Boolean), output = [];
  let score = 0;
  for (let i = 0; i < values.length; i++) {
    if (values[i] === values[i + 1]) {
      const merged = values[i] * 2; output.push(merged); score += merged; i++;
    } else output.push(values[i]);
  }
  while (output.length < line.length) output.push(0);
  return {line: output, score};
}
export function moveBoard(board, direction) {
  if (!["left","right","up","down"].includes(direction)) throw new Error("Invalid direction");
  const next = board.map(row => row.slice()); let score = 0;
  for (let i = 0; i < 4; i++) {
    const vertical = direction === "up" || direction === "down";
    const reverse = direction === "right" || direction === "down";
    const coords = Array.from({length: 4}, (_, j) => vertical ? [j,i] : [i,j]);
    if (reverse) coords.reverse();
    const result = slideLine(coords.map(([r,c]) => board[r][c]));
    score += result.score;
    coords.forEach(([r,c], j) => { next[r][c] = result.line[j]; });
  }
  return {board: next, score, changed: next.some((row,r) => row.some((v,c) => v !== board[r][c]))};
}
export function canMove(board) {
  return board.some((row,r) => row.some((v,c) => !v || (c < 3 && v === row[c+1]) || (r < 3 && v === board[r+1][c])));
}
export function valid2048Snapshot(value) {
  if (!value || !Number.isSafeInteger(value.score) || value.score < 0 || value.score > 1e12) return false;
  return Array.isArray(value.board) && value.board.length === 4 && value.board.every(row =>
    Array.isArray(row) && row.length === 4 && row.every(n => Number.isSafeInteger(n) &&
      (n === 0 || (n >= 2 && n <= 2 ** 30 && Number.isInteger(Math.log2(n))))));
}
export const PUZZLE = [
  [1,0,0,4,0,6],[0,5,6,0,2,0],[2,0,4,5,0,1],
  [0,6,0,2,3,0],[3,0,5,0,1,2],[0,1,0,3,0,5]
];
export function dailyPuzzle(day) {
  const shift = ((day % 6) + 6) % 6;
  if (day < ROTATION_START) return PUZZLE.map(row => row.map(v => v ? ((v - 1 + shift) % 6) + 1 : 0));
  const digits = shuffled([1,2,3,4,5,6], day + 101);
  const bands = shuffled([0,1,2], day + 211), stacks = shuffled([0,1], day + 307);
  const rows = bands.flatMap(b => shuffled([b*2,b*2+1], day + 401 + b));
  const cols = stacks.flatMap(s => shuffled([s*3,s*3+1,s*3+2], day + 503 + s));
  return rows.map(r => cols.map(c => PUZZLE[r][c] ? digits[PUZZLE[r][c]-1] : 0));
}
export function restoreSudoku(values, puzzle) {
  if (!Array.isArray(values) || values.length !== 36) return puzzle.map(row => row.slice());
  return puzzle.map((row, r) => row.map((given, c) => {
    const value = values[r*6+c];
    return given || (Number.isInteger(value) && value >= 1 && value <= 6 ? value : 0);
  }));
}
export function sudokuConflicts(grid) {
  const conflicts = new Set();
  const check = positions => {
    const seen = new Map();
    for (const [r,c] of positions) {
      const value = grid[r][c];
      if (!value) continue;
      const index = r*6+c;
      if (seen.has(value)) { conflicts.add(seen.get(value)); conflicts.add(index); }
      else seen.set(value, index);
    }
  };
  for (let i=0; i<6; i++) {
    check(Array.from({length:6}, (_, j) => [i,j]));
    check(Array.from({length:6}, (_, j) => [j,i]));
  }
  for (let r=0; r<6; r+=2) for (let c=0; c<6; c+=3) {
    check(Array.from({length:6}, (_, i) => [r+Math.floor(i/3), c+i%3]));
  }
  return [...conflicts];
}
export function validSudoku(grid) {
  if (!Array.isArray(grid) || grid.length !== 6 || grid.some(r => !Array.isArray(r) || r.length !== 6)) return false;
  const valid = values => values.every(v => Number.isInteger(v) && v >= 1 && v <= 6) && new Set(values).size === 6;
  for (let i = 0; i < 6; i++) {
    if (!valid(grid[i]) || !valid(grid.map(row => row[i]))) return false;
  }
  for (let r = 0; r < 6; r += 2) for (let c = 0; c < 6; c += 3) {
    if (!valid([...grid[r].slice(c,c+3), ...grid[r+1].slice(c,c+3)])) return false;
  }
  return true;
}
