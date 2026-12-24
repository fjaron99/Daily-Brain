import {dayIndex, dailyWord, evaluateWord, moveBoard, canMove, dailyPuzzle, validSudoku} from "./game-core.js";
const $ = id => document.getElementById(id);
const memoryStore = new Map();
const read = key => { try { return localStorage.getItem(key) ?? memoryStore.get(key) ?? null; } catch { return memoryStore.get(key) ?? null; } };
const save = (key, value) => { memoryStore.set(key, String(value)); try { localStorage.setItem(key, String(value)); } catch {} };
const day = dayIndex(), target = dailyWord(day);
let active = "word", guesses = [], current = "", over = false, memoryTimer = null;
$("word-title").textContent = "Daily Word #" + day;
function streak() {
  const last = Number(read("dbl2_last")), count = Number(read("dbl2_streak")) || 0;
  $("streak-display").textContent = (last === day || last === day-1 ? count : 0) + "-day streak";
}
function win() {
  const last = Number(read("dbl2_last"));
  if (last !== day) { save("dbl2_streak", last === day-1 ? (Number(read("dbl2_streak")) || 0)+1 : 1); save("dbl2_last", day); }
  streak();
}
streak();
document.querySelectorAll("[data-tab]").forEach(button => button.addEventListener("click", () => {
  active = button.dataset.tab;
  document.querySelectorAll(".panel").forEach(panel => panel.classList.toggle("active", panel.id === active));
  document.querySelectorAll("[data-tab]").forEach(b => { const on = b === button; b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on)); });
  if (active !== "memory") cancelMemory();
}));
for (let r=0;r<6;r++) {
  const row = document.createElement("div"); row.className = "word-row";
  for (let c=0;c<5;c++) { const tile=document.createElement("div"); tile.className="tile"; tile.id="t-"+r+"-"+c; row.append(tile); }
  $("word-grid").append(row);
}
function renderWord() {
  for (let c=0;c<5;c++) $("t-"+guesses.length+"-"+c).textContent = current[c] || "";
}
function key(ch) {
  if (over) return;
  if (ch === "ENTER") {
    if (current.length !== 5) { $("word-msg").textContent="Enter five letters."; return; }
    const marks = evaluateWord(current, target);
    marks.forEach((mark,c) => { const t=$("t-"+guesses.length+"-"+c); t.classList.add(mark); t.setAttribute("aria-label", current[c]+" "+mark); });
    guesses.push({word:current, marks}); current="";
    if (guesses.at(-1).word === target || guesses.length === 6) {
      over=true; const solved=guesses.at(-1).word === target;
      $("word-msg").textContent=solved ? "Solved in "+guesses.length+"/6!" : "The word was "+target+".";
      $("share-word").hidden=false; if (solved) win();
    }
  } else if (ch === "⌫") current=current.slice(0,-1);
  else if (/^[A-Z]$/.test(ch) && current.length<5) current+=ch;
  if (!over) renderWord();
}
["QWERTYUIOP","ASDFGHJKL","⌫ZXCVBNM"].forEach((letters,i) => {
  const row=document.createElement("div"); row.className="kb-row";
  const keys=[...letters]; if (i===2) keys.push("ENTER");
  keys.forEach(ch => { const b=document.createElement("button"); b.className="key"; b.textContent=ch; b.addEventListener("click",()=>key(ch)); row.append(b); });
  $("keyboard").append(row);
});
$("share-word").addEventListener("click", async () => {
  const marks={correct:"🟩",present:"🟨",absent:"⬛"};
  const result="Daily Brain Lab #"+day+"\n"+guesses.map(g=>g.marks.map(m=>marks[m]).join("")).join("\n")+"\n"+location.origin+location.pathname;
  try { await navigator.clipboard.writeText(result); $("word-msg").textContent="Result copied."; }
  catch { $("word-msg").textContent="Copy unavailable. Result: "+guesses.length+"/6."; }
});
let board, score=0, best=Number(read("dbl2_best2048"))||0;
function spawn() {
  const empty=[];
  board.forEach((row,r)=>row.forEach((v,c)=>{if (!v) empty.push([r,c]);}));
  if (empty.length) { const [r,c]=empty[Math.floor(Math.random()*empty.length)]; board[r][c]=Math.random()<0.9?2:4; }
}
function draw2048() {
  $("board-2048").replaceChildren();
  board.flat().forEach(v=>{const cell=document.createElement("div");cell.className="cell-2048";cell.textContent=v||"";if(v)cell.style.background="hsl("+Math.max(0,205-Math.log2(v)*16)+" 65% 36%)";$("board-2048").append(cell);});
  $("score-2048").textContent=score; $("best-2048").textContent=best;
  $("game2048-msg").textContent=canMove(board)?"":"No moves left. Start a new game.";
}
function reset2048() { board=Array.from({length:4},()=>Array(4).fill(0));score=0;spawn();spawn();draw2048(); }
function move(dir) {
  const result=moveBoard(board,dir); if (!result.changed) return;
  board=result.board;score+=result.score;best=Math.max(best,score);save("dbl2_best2048",best);spawn();draw2048();
}
$("new-2048").addEventListener("click",reset2048); reset2048();
let touch=null;
$("board-2048").addEventListener("touchstart",e=>{touch=[e.touches[0].clientX,e.touches[0].clientY];},{passive:true});
$("board-2048").addEventListener("touchend",e=>{
  if (!touch || active!=="g2048") return;
  const dx=e.changedTouches[0].clientX-touch[0],dy=e.changedTouches[0].clientY-touch[1];touch=null;
  if(Math.max(Math.abs(dx),Math.abs(dy))<25)return;
  move(Math.abs(dx)>Math.abs(dy)?(dx>0?"right":"left"):(dy>0?"down":"up"));
});
document.addEventListener("keydown",e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||/^(INPUT|TEXTAREA)$/.test(e.target.tagName))return;
  if(active==="word") { const ch=e.key==="Backspace"?"⌫":e.key==="Enter"?"ENTER":e.key.toUpperCase();if(ch==="⌫"||ch==="ENTER"||/^[A-Z]$/.test(ch)){e.preventDefault();key(ch);} }
  if(active==="g2048") {const dir={ArrowLeft:"left",ArrowRight:"right",ArrowUp:"up",ArrowDown:"down"}[e.key];if(dir){e.preventDefault();move(dir);} }
});
const puzzle=dailyPuzzle(day), cells=[];
puzzle.forEach((row,r)=>row.forEach((v,c)=>{
  const input=document.createElement("input");input.className="s-cell"+(v?" given":"");input.value=v||"";input.readOnly=!!v;
  input.inputMode="numeric";input.maxLength=1;input.setAttribute("aria-label","Row "+(r+1)+", column "+(c+1));
  input.addEventListener("input",()=>{input.value=input.value.replace(/[^1-6]/g,"").slice(0,1);});
  cells.push(input);$("sudoku-grid").append(input);
}));
$("check-sudoku").addEventListener("click",()=>{
  const grid=Array.from({length:6},(_,r)=>cells.slice(r*6,r*6+6).map(c=>Number(c.value)));
  $("sudoku-msg").textContent=validSudoku(grid)?"Correct!":"Check the rows, columns and boxes. Every cell needs a number from 1 to 6.";
});
let level=1, sequence="", memBest=Number(read("dbl2_memory_best"))||1;
$("mem-best").textContent=memBest;
function cancelMemory() { if(memoryTimer!==null)clearTimeout(memoryTimer);memoryTimer=null;sequence="";$("memory-form").hidden=true;$("mem-start").hidden=false;$("mem-display").textContent="Ready?"; }
$("mem-start").addEventListener("click",()=>{
  cancelMemory(); const random=new Uint8Array(Math.min(level+2,12));crypto.getRandomValues(random);
  sequence=Array.from(random,v=>String(v%10)).join("");$("mem-display").textContent=sequence;$("mem-start").hidden=true;
  memoryTimer=setTimeout(()=>{memoryTimer=null;$("mem-display").textContent="Type the digits";$("memory-form").hidden=false;$("mem-input").value="";$("mem-input").focus();},Math.max(1800,sequence.length*650));
});
$("memory-form").addEventListener("submit",e=>{
  e.preventDefault();const correct=$("mem-input").value===sequence;
  if(correct){level++;memBest=Math.max(memBest,level);save("dbl2_memory_best",memBest);$("mem-display").textContent="Correct!";}
  else {level=1;$("mem-display").textContent="Try again";}
  sequence="";$("mem-level").textContent=level;$("mem-best").textContent=memBest;
  $("memory-form").hidden=true;$("mem-start").hidden=false;$("mem-start").textContent="Start level "+level;
});
