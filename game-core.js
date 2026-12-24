export const WORDS = ["BRAIN","SPARK","FOCUS","REACT","SMART","FLASH","POWER","LOGIC","SKILL","SWIFT","QUEST","SHARP","PULSE","PIXEL","SCORE","LEVEL","BOOST","PRIME","GHOST"];
export function dayIndex(date = new Date()) {
  return Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 86400000);
}
export function dailyWord(day) { return WORDS[((day % WORDS.length) + WORDS.length) % WORDS.length]; }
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
export const PUZZLE = [
  [1,0,0,4,0,6],[0,5,6,0,2,0],[2,0,4,5,0,1],
  [0,6,0,2,3,0],[3,0,5,0,1,2],[0,1,0,3,0,5]
];
export function dailyPuzzle(day) {
  const shift = ((day % 6) + 6) % 6;
  return PUZZLE.map(row => row.map(v => v ? ((v - 1 + shift) % 6) + 1 : 0));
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
