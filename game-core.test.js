import test from "node:test";
import assert from "node:assert/strict";
import {WORDS,dayIndex,dailyWord,evaluateWord,slideLine,moveBoard,canMove,dailyPuzzle,validSudoku} from "./game-core.js";
test("daily words are five letters and UTC dates are stable",()=>{
  assert.ok(WORDS.every(w=>/^[A-Z]{5}$/.test(w)));
  assert.equal(dayIndex(new Date("2026-12-24T00:00:00Z")),dayIndex(new Date("2026-12-24T23:59:59Z")));
  assert.equal(dailyWord(3),dailyWord(3));
});
test("duplicate letters do not create extra matches",()=>{
  assert.deepEqual(evaluateWord("LEVEL","BELLE"),["present","correct","absent","present","present"]);
  assert.deepEqual(evaluateWord("AAAAA","BRAIN"),["absent","absent","correct","absent","absent"]);
});
test("2048 merges each tile at most once",()=>{
  assert.deepEqual(slideLine([2,2,2,2]),{line:[4,4,0,0],score:8});
  const b=[[2,0,0,2],[0,0,0,0],[0,0,0,0],[0,0,0,0]];
  assert.deepEqual(moveBoard(b,"right").board[0],[0,0,0,4]);
  assert.equal(moveBoard(b,"up").changed,false);
  assert.equal(canMove([[2,4,2,4],[4,2,4,2],[2,4,2,4],[4,2,4,2]]),false);
});
function countSolutions(grid, limit=2) {
  let count=0;
  function visit() {
    if(count>=limit)return;
    let best=null, choices=null;
    for(let r=0;r<6;r++)for(let c=0;c<6;c++)if(!grid[r][c]){
      const used=new Set([...grid[r],...grid.map(row=>row[c])]);
      for(let y=r-r%2;y<r-r%2+2;y++)for(let x=c-c%3;x<c-c%3+3;x++)used.add(grid[y][x]);
      const possible=[1,2,3,4,5,6].filter(v=>!used.has(v));
      if(!choices||possible.length<choices.length){best=[r,c];choices=possible;}
    }
    if(!best){if(validSudoku(grid))count++;return;}
    for(const v of choices){grid[best[0]][best[1]]=v;visit();grid[best[0]][best[1]]=0;if(count>=limit)break;}
  }
  visit();return count;
}
test("daily sudoku has exactly one solution",()=>{
  for(let day=0;day<6;day++)assert.equal(countSolutions(dailyPuzzle(day)),1);
});
