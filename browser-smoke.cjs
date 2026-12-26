// Optional local browser check. Requires Node 22+ and Chrome or Edge.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");

async function until(check, label, timeout = 25000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try { const value = await check(); if (value) return value; } catch {}
    await delay(100);
  }
  throw new Error("Timed out: " + label);
}
async function connect(url) {
  const socket = new WebSocket(url), pending = new Map(), errors = [];
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, {once:true});
    socket.addEventListener("error", reject, {once:true});
  });
  let next = 0;
  socket.addEventListener("message", event => {
    const message = JSON.parse(event.data);
    if (message.method === "Runtime.exceptionThrown") errors.push(message.params.exceptionDetails.text);
    if (message.method === "Network.responseReceived" && message.params.response.status >= 400)
      errors.push("HTTP " + message.params.response.status + " " + message.params.response.url);
    if (!pending.has(message.id)) return;
    const {resolve, reject} = pending.get(message.id); pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
  });
  function send(method, params = {}) {
    const id = ++next;
    return new Promise((resolve, reject) => { pending.set(id, {resolve,reject}); socket.send(JSON.stringify({id,method,params})); });
  }
  async function evaluate(expression) {
    const result = await send("Runtime.evaluate", {expression,returnByValue:true,awaitPromise:true,userGesture:true});
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
    return result.result.value;
  }
  return {send,evaluate,errors,close:()=>socket.close()};
}

async function main() {
  const chrome = [process.env.CHROME_PATH,"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"].find(p => p && fs.existsSync(p));
  if (!chrome) throw new Error("Set CHROME_PATH to Chrome or Edge.");
  const core = await import("./game-core.js");
  const allowed = new Set(["index.html","styles.css","script.js","game-core.js","ads.css","ads-config.js","ads.js","favicon.svg"]);
  const types = {".html":"text/html; charset=utf-8",".css":"text/css",".js":"text/javascript",".svg":"image/svg+xml"};
  const server = http.createServer((req, res) => {
    const name = new URL(req.url,"http://127.0.0.1").pathname.slice(1) || "index.html";
    if (!allowed.has(name)) { res.writeHead(404).end(); return; }
    const file = path.join(__dirname,name);
    res.writeHead(200,{"Content-Type":types[path.extname(file)]}); fs.createReadStream(file).pipe(res);
  });
  const profile = fs.mkdtempSync(path.join(os.tmpdir(),"daily-brain-smoke-"));
  let browser, control, page;
  try {
    await new Promise(resolve => server.listen(0,"127.0.0.1",resolve));
    const url = "http://127.0.0.1:" + server.address().port + "/";
    browser = spawn(chrome,["--headless=new","--remote-debugging-port=0","--user-data-dir="+profile,
      "--disable-background-networking","--disable-component-update","--disable-sync","--disable-extensions",
      "--no-first-run","--no-default-browser-check","about:blank"],{windowsHide:true,stdio:"ignore"});
    const portFile = path.join(profile,"DevToolsActivePort");
    const port = await until(()=>fs.existsSync(portFile) && fs.readFileSync(portFile,"utf8").trim().split(/\r?\n/),"browser startup");
    control = await connect("ws://127.0.0.1:"+port[0]+port[1]);
    const {targetId} = await control.send("Target.createTarget",{url:"about:blank"});
    const target = await until(async()=>{
      const list = await (await fetch("http://127.0.0.1:"+port[0]+"/json/list")).json();
      return list.find(item=>item.id===targetId);
    },"browser tab");
    page = await connect(target.webSocketDebuggerUrl);
    await page.send("Runtime.enable"); await page.send("Page.enable"); await page.send("Network.enable");
    const ev = expression => page.evaluate(expression);
    const click = id => ev("document.getElementById("+JSON.stringify(id)+").click()");
    const tab = name => ev("document.querySelector('[data-tab="+name+" ]').click()");
    const ready = () => until(()=>ev("document.readyState === 'complete' && document.querySelectorAll('#word-grid .tile').length === 30"),"page ready");
    const reload = async()=>{
      const origin=await ev("performance.timeOrigin"); await page.send("Page.reload");
      await until(()=>ev("performance.timeOrigin !== "+origin+" && document.readyState === 'complete' && !!document.getElementById('daily-date')?.dateTime"),"reload");
    };
    await page.send("Page.navigate",{url}); await ready();
    assert.equal(await ev("document.querySelectorAll('#word-grid .tile').length"),30);
    const typeWord = word => ev("for(const k of "+JSON.stringify([...word,"Enter"])+") document.body.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true}))");
    await typeWord("ZZZZZ");
    assert.equal(await ev("document.querySelectorAll('#word-grid .tile.absent').length"),5);
    await reload();
    assert.equal(await ev("document.querySelectorAll('#word-grid .tile.absent').length"),5);
    await typeWord(core.dailyWord(core.dayIndex()));
    assert.match(await ev("document.getElementById('word-msg').textContent"),/Solved/);
    await reload();
    assert.equal(await ev("document.getElementById('today-progress').textContent"),"1 of 2 solved");
    await tab("sudoku");
    const puzzle = core.dailyPuzzle(core.dayIndex());
    const solution = puzzle.map(row=>row.slice());
    function solve() {
      const i = solution.flat().indexOf(0); if (i<0) return core.validSudoku(solution);
      const r=Math.floor(i/6), c=i%6;
      for (let v=1;v<=6;v++) {solution[r][c]=v;if (!core.sudokuConflicts(solution).length && solve()) return true;}
      solution[r][c]=0;return false;
    }
    assert.ok(solve());
    const blank=puzzle.flat().indexOf(0), row=Math.floor(blank/6);
    const duplicate=puzzle[row].find(Boolean);
    await ev("{const e=document.querySelectorAll('#sudoku-grid input')["+blank+"];e.value='"+duplicate+"';e.dispatchEvent(new Event('input',{bubbles:true}));}");
    assert.ok(await ev("document.querySelectorAll('#sudoku-grid .conflict').length >= 2"));
    await ev("{const values="+JSON.stringify(solution.flat())+";document.querySelectorAll('#sudoku-grid input').forEach((e,i)=>{if(!e.readOnly){e.value=values[i];e.dispatchEvent(new Event('input',{bubbles:true}));}});}");
    assert.equal(await ev("document.getElementById('today-progress').textContent"),"2 of 2 solved");
    await reload(); await tab("sudoku");
    assert.equal(await ev("document.getElementById('today-progress').textContent"),"2 of 2 solved");
    await ev("window.confirm=()=>true;document.getElementById('reset-sudoku').click()");
    assert.equal(await ev("document.getElementById('today-progress').textContent"),"1 of 2 solved");
    await tab("g2048");
    const before = await ev("JSON.parse(localStorage.getItem('dbl3_2048'))");
    const dir = ["left","right","up","down"].find(d=>core.moveBoard(before.board,d).changed);
    await ev("document.querySelector('[data-move="+dir+"]').click()");
    assert.equal(await ev("document.getElementById('undo-2048').disabled"),false);
    await click("undo-2048");
    assert.deepEqual((await ev("JSON.parse(localStorage.getItem('dbl3_2048'))")).board,before.board);
    await tab("memory");await click("mem-start");
    const digits=await ev("document.getElementById('mem-display').textContent");
    await until(()=>ev("!document.getElementById('memory-form').hidden"),"memory input");
    await ev("document.getElementById('mem-input').value="+JSON.stringify(digits)+";document.getElementById('memory-form').requestSubmit()");
    assert.equal(await ev("document.getElementById('mem-level').textContent"),"2");
    await page.send("Emulation.setDeviceMetricsOverride",{width:320,height:800,screenWidth:320,screenHeight:800,deviceScaleFactor:1,mobile:true});
    await page.send("Page.navigate",{url:url+"?mobile=1"});
    await until(()=>ev("location.search === '?mobile=1' && document.readyState === 'complete'"),"mobile page");await ready();
    assert.ok(await ev("document.body.scrollWidth <= document.documentElement.clientWidth"));
    assert.deepEqual(page.errors,[]);
    console.log("PASS: word and Sudoku persistence, conflicts, streaks, 2048 undo, memory, and narrow-screen layout");
  } finally {
    if(page)page.close();
    if(control){try{await Promise.race([control.send("Browser.close"),delay(1500)]);}catch{}control.close();}
    if(browser&&browser.exitCode===null){await Promise.race([new Promise(r=>browser.once("exit",r)),delay(1500)]);if(browser.exitCode===null)browser.kill();}
    await new Promise(resolve=>server.close(resolve));
    const root=fs.realpathSync(os.tmpdir()), resolved=fs.realpathSync(profile);
    if(path.dirname(resolved)!==root||!path.basename(resolved).startsWith("daily-brain-smoke-"))throw new Error("Unexpected temporary path");
    fs.rmSync(resolved,{recursive:true,force:true,maxRetries:10,retryDelay:200});
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
