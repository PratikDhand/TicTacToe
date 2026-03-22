// ── State ────────────────────────────────────────────────
let board         = Array(9).fill(null);
let currentPlayer = 'X';
let gameOver      = false;
let mode          = 'ai';
let difficulty    = 'hard';
let firstMove     = 'X';
let scores        = { X: 0, O: 0 };
let streaks       = { X: 0, O: 0 };
let bestStreak    = 0;
let moveHistory   = [];
let totalGames    = 0;
let totalDraws    = 0;
let gameStarted   = false;

// Start Screen State
let startMode = 'ai';
let startDiff = 'hard';

const TIMER_MAX   = 15;
let timerValue    = TIMER_MAX;
let timerInterval = null;

const WINS = [
  [0,1,2],[3,4,5],[6,7,8],
  [0,3,6],[1,4,7],[2,5,8],
  [0,4,8],[2,4,6]
];

// ── Animated Background ──────────────────────────────────
const canvas = document.getElementById('bgCanvas');
const ctx2d  = canvas.getContext('2d');
let stars = [], animating = false;

function resizeCanvas() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
function initStars() {
  stars = [];
  for (let i = 0; i < 120; i++) {
    stars.push({
      x: Math.random()*canvas.width, y: Math.random()*canvas.height,
      r: Math.random()*1.8+0.3, speed: Math.random()*0.4+0.1,
      opacity: Math.random(), pulse: Math.random()*Math.PI*2
    });
  }
}
function drawStars() {
  ctx2d.clearRect(0,0,canvas.width,canvas.height);
  if (document.body.classList.contains('light')) { animating=false; return; }
  animating = true;
  stars.forEach(s => {
    s.pulse += 0.02; s.opacity = 0.4+0.4*Math.sin(s.pulse);
    s.y -= s.speed;
    if (s.y < 0) { s.y = canvas.height; s.x = Math.random()*canvas.width; }
    ctx2d.beginPath(); ctx2d.arc(s.x,s.y,s.r,0,Math.PI*2);
    ctx2d.fillStyle = `rgba(180,160,255,${s.opacity})`; ctx2d.fill();
  });
  requestAnimationFrame(drawStars);
}
resizeCanvas(); initStars(); drawStars();
window.addEventListener('resize', () => { resizeCanvas(); initStars(); });

// ── Sound Effects ────────────────────────────────────────
function playSound(type) {
  const actx = new (window.AudioContext || window.webkitAudioContext)();
  const osc  = actx.createOscillator();
  const gain = actx.createGain();
  osc.connect(gain); gain.connect(actx.destination);
  const t = actx.currentTime;
  if      (type==='place')   { osc.frequency.setValueAtTime(520,t); osc.frequency.exponentialRampToValueAtTime(260,t+0.1); gain.gain.setValueAtTime(0.3,t); gain.gain.exponentialRampToValueAtTime(0.01,t+0.1); osc.start(); osc.stop(t+0.1); }
  else if (type==='win')     { osc.frequency.setValueAtTime(400,t); osc.frequency.exponentialRampToValueAtTime(800,t+0.3); gain.gain.setValueAtTime(0.3,t); gain.gain.exponentialRampToValueAtTime(0.01,t+0.3); osc.start(); osc.stop(t+0.3); }
  else if (type==='draw')    { osc.frequency.setValueAtTime(300,t); gain.gain.setValueAtTime(0.2,t); gain.gain.exponentialRampToValueAtTime(0.01,t+0.2); osc.start(); osc.stop(t+0.2); }
  else if (type==='lose')    { osc.frequency.setValueAtTime(300,t); osc.frequency.exponentialRampToValueAtTime(150,t+0.3); gain.gain.setValueAtTime(0.3,t); gain.gain.exponentialRampToValueAtTime(0.01,t+0.3); osc.start(); osc.stop(t+0.3); }
  else if (type==='timeout') { osc.frequency.setValueAtTime(200,t); gain.gain.setValueAtTime(0.3,t); gain.gain.exponentialRampToValueAtTime(0.01,t+0.4); osc.start(); osc.stop(t+0.4); }
}

// ── Confetti ─────────────────────────────────────────────
function launchConfetti() {
  confetti({ particleCount:80, angle:60,  spread:70, origin:{x:0,  y:0.7}, colors:['#ff4d6d','#4dffb4','#7c3aed','#ffd700'] });
  confetti({ particleCount:80, angle:120, spread:70, origin:{x:1,  y:0.7}, colors:['#ff4d6d','#4dffb4','#7c3aed','#ffd700'] });
  setTimeout(()=>confetti({ particleCount:50, spread:100, origin:{x:0.5,y:0.5}, colors:['#ff4d6d','#4dffb4','#7c3aed','#ffd700'] }),300);
}

// ── Start Screen ─────────────────────────────────────────
function selectStartMode(m) {
  startMode = m;
  document.getElementById('smAI').classList.toggle('active', m==='ai');
  document.getElementById('smPVP').classList.toggle('active', m==='pvp');
  document.getElementById('startDiff').style.display = m==='ai' ? 'flex' : 'none';
}

function selectStartDiff(d) {
  startDiff = d;
  ['Easy','Med','Hard'].forEach(x => document.getElementById('sd'+x).classList.remove('active'));
  document.getElementById('sd'+d.charAt(0).toUpperCase()+d.slice(1)).classList.add('active');
}

function startGame() {
  // Transfer name
  const name = document.getElementById('startNameX').value.trim();
  if (name) document.getElementById('nameX').value = name;

  // Set mode and difficulty from start screen
  mode       = startMode;
  difficulty = startDiff;

  // Hide start screen
  document.getElementById('startScreen').classList.add('hide');

  // Sync UI buttons
  document.getElementById('modeAI').classList.toggle('active', mode==='ai');
  document.getElementById('modePVP').classList.toggle('active', mode==='pvp');
  document.getElementById('diffRow').style.display = mode==='ai' ? 'flex' : 'none';

  // Sync difficulty buttons
  ['Easy','Med','Hard'].forEach(x => document.getElementById('diff'+x).classList.remove('active'));
  document.getElementById('diff'+difficulty.charAt(0).toUpperCase()+difficulty.slice(1)).classList.add('active');

  // Update names in scoreboard
  updateNames();

  // Mark game as started
  gameStarted = true;

  // Start the game
  resetGame();
}

// ── Victory Overlay ──────────────────────────────────────
function showVictory(winner) {
  const emoji = document.getElementById('victoryEmoji');
  const title = document.getElementById('victoryTitle');
  const sub   = document.getElementById('victorySub');
  if (winner==='draw') {
    emoji.textContent='🤝'; title.textContent="It's a Draw!"; sub.textContent='Well played by both sides!';
  } else if (winner==='X') {
    emoji.textContent='🏆'; title.textContent=`${getPlayerName('X')} Wins!`;
    sub.textContent = streaks.X>=3 ? `🔥 ${streaks.X} game win streak!` : 'Incredible play!';
  } else {
    emoji.textContent = mode==='ai' ? '🤖' : '🏆';
    title.textContent = `${getPlayerName('O')} Wins!`;
    sub.textContent   = mode==='ai' ? 'The AI outplayed you!' : 'Incredible play!';
  }
  document.getElementById('victoryOverlay').classList.add('show');
}
function closeVictory() {
  document.getElementById('victoryOverlay').classList.remove('show');
  resetGame();
}

// ── Theme ────────────────────────────────────────────────
function toggleTheme() {
  const body = document.body;
  const btn  = document.getElementById('themeBtn');
  if (body.classList.contains('light')) {
    body.classList.remove('light'); btn.textContent='☀️ Light Mode';
    if (!animating) drawStars();
  } else {
    body.classList.add('light'); btn.textContent='🌙 Dark Mode';
  }
}

// ── Names ────────────────────────────────────────────────
function getPlayerName(p) {
  if (p==='X') return document.getElementById('nameX').value || 'Player';
  return document.getElementById('nameO').value || (mode==='ai' ? 'AI' : 'Player 2');
}
function updateNames() {
  document.getElementById('labelX').textContent = getPlayerName('X');
  document.getElementById('labelO').textContent = getPlayerName('O');
  updateStatus();
}

// ── First Move ───────────────────────────────────────────
function setFirstMove(choice) {
  firstMove = choice;
  ['X','O','Random'].forEach(x => document.getElementById('fm'+x).classList.remove('active'));
  document.getElementById('fm'+choice.charAt(0).toUpperCase()+choice.slice(1)).classList.add('active');
  if (gameStarted) resetGame();
}
function resolveFirstMove() {
  if (firstMove==='random') return Math.random()<0.5?'X':'O';
  return firstMove;
}

// ── Timer ────────────────────────────────────────────────
function startTimer() {
  stopTimer(); timerValue=TIMER_MAX; updateTimerUI();
  timerInterval = setInterval(() => {
    timerValue--; updateTimerUI();
    if (timerValue<=0) { stopTimer(); handleTimeout(); }
  }, 1000);
}
function stopTimer() { clearInterval(timerInterval); timerInterval=null; }
function updateTimerUI() {
  const c = document.getElementById('timerCount');
  const b = document.getElementById('timerBar');
  c.textContent = timerValue;
  b.style.width = (timerValue/TIMER_MAX*100)+'%';
  if (timerValue<=5) { c.classList.add('danger'); b.classList.add('danger'); }
  else               { c.classList.remove('danger'); b.classList.remove('danger'); }
}
function handleTimeout() {
  if (gameOver) return; playSound('timeout');
  const empty = board.map((v,i)=>v===null?i:null).filter(v=>v!==null);
  if (empty.length>0) makeMove(empty[Math.floor(Math.random()*empty.length)], currentPlayer);
}

// ── Streaks & Stats ──────────────────────────────────────
function updateStreak(winner) {
  const loser = winner==='X'?'O':'X';
  streaks[loser]=0; streaks[winner]++;
  if (streaks[winner]>bestStreak) bestStreak=streaks[winner];
  document.getElementById('streak'+winner).textContent = streaks[winner]>=2?`🔥 ${streaks[winner]} streak!`:'';
  document.getElementById('streak'+loser).textContent  = '';
  updateStats();
}
function updateStats() {
  const winRate = totalGames>0 ? Math.round((scores.X/totalGames)*100) : 0;
  document.getElementById('statTotal').textContent      = totalGames;
  document.getElementById('statWinRate').textContent    = winRate+'%';
  document.getElementById('statBestStreak').textContent = bestStreak;
  document.getElementById('statDraws').textContent      = totalDraws;
}
function addGameLog(result) {
  totalGames++;
  const logList = document.getElementById('logList');
  const empty   = logList.querySelector('.log-empty');
  if (empty) empty.remove();
  let resultText, cssClass;
  if      (result==='draw') { resultText='🤝 Draw'; cssClass='draw'; totalDraws++; }
  else if (result==='X')    { resultText=`🏆 ${getPlayerName('X')} Won`; cssClass='x-win'; }
  else                      { resultText=`🤖 ${getPlayerName('O')} Won`; cssClass='o-win'; }
  const item = document.createElement('div');
  item.className = `log-item ${cssClass}`;
  item.innerHTML = `<span class="log-num">#${totalGames}</span><span class="log-result">${resultText}</span><span class="log-moves">${moveHistory.length} moves</span>`;
  logList.insertBefore(item, logList.firstChild);
  updateStats();
}

// ── Board Init ───────────────────────────────────────────
function init() {
  const boardEl = document.getElementById('board');
  const winLine = document.getElementById('win-line');
  boardEl.innerHTML=''; boardEl.appendChild(winLine);
  for (let i=0; i<9; i++) {
    const cell = document.createElement('div');
    cell.className='cell'; cell.dataset.index=i;
    cell.innerHTML=`<span class="cell-inner" id="cell-${i}"></span>`;
    cell.addEventListener('click',()=>handleClick(i));
    boardEl.appendChild(cell);
  }
}

// ── Click ────────────────────────────────────────────────
function handleClick(i) {
  if (!gameStarted || gameOver || board[i]) return;
  if (mode==='ai' && currentPlayer==='O') return;
  makeMove(i, currentPlayer);
  if (!gameOver && mode==='ai' && currentPlayer==='O') {
    document.getElementById('thinking').classList.add('show');
    setTimeout(aiMove, 400);
  }
}

// ── Move ─────────────────────────────────────────────────
function makeMove(i, player) {
  stopTimer(); board[i]=player; renderCell(i,player); logMove(i,player);
  const result = checkWin();
  if (result)                 { endGame(result); }
  else if (board.every(c=>c)) { endGame('draw'); }
  else {
    currentPlayer = currentPlayer==='X'?'O':'X';
    updateStatus(); updateScoreHighlight();
    if (mode==='pvp' || currentPlayer==='X') startTimer();
  }
}

function renderCell(i, player) {
  const span = document.getElementById(`cell-${i}`);
  span.textContent=player; span.className=`cell-inner ${player.toLowerCase()}`;
  requestAnimationFrame(()=>requestAnimationFrame(()=>span.classList.add('visible')));
  document.querySelectorAll('.cell')[i].classList.add('taken');
  playSound('place');
}

function checkWin() {
  for (const [a,b,c] of WINS)
    if (board[a]&&board[a]===board[b]&&board[a]===board[c]) return {winner:board[a],line:[a,b,c]};
  return null;
}

// ── End Game ─────────────────────────────────────────────
function endGame(result) {
  gameOver=true; stopTimer();
  document.getElementById('thinking').classList.remove('show');
  if (result==='draw') {
    setStatus("It's a draw! 🤝",'draw'); playSound('draw'); addGameLog('draw');
    setTimeout(()=>showVictory('draw'),800);
  } else {
    const {winner,line} = result;
    scores[winner]++; updateScores(); updateStreak(winner);
    highlightWin(line); launchConfetti(); addGameLog(winner);
    if (mode==='ai') {
      if (winner==='X') { setStatus(`🎉 ${getPlayerName('X')} wins!`,'win'); playSound('win'); }
      else              { setStatus(`🤖 ${getPlayerName('O')} wins!`,'win'); playSound('lose'); }
    } else { setStatus(`🎉 ${getPlayerName(winner)} wins!`,'win'); playSound('win'); }
    setTimeout(()=>showVictory(winner),800);
  }
}

function highlightWin(line) {
  line.forEach(i => {
    document.getElementById(`cell-${i}`).classList.add('winning-mark');
    document.querySelectorAll('.cell')[i].classList.add('winning');
  });
  drawWinLine(line);
}

function drawWinLine(line) {
  const el=document.getElementById('win-line'); const size=110; const [a,,c]=line;
  el.style.transition='none'; el.classList.remove('show');
  const isRow=(c-a)===2, isCol=(c-a)===6, isDiag1=line.join()==='0,4,8', isDiag2=line.join()==='2,4,6';
  requestAnimationFrame(()=>{
    if (isRow)    { const row=Math.floor(a/3); el.style.cssText=`width:${size*3-30}px;height:4px;left:15px;top:${row*size+size/2-2}px;transform-origin:left center;transform:scaleX(0)`; el.classList.add('show'); requestAnimationFrame(()=>{el.style.transition='transform 0.4s ease';el.style.transform='scaleX(1)';}); }
    else if (isCol)   { const col=a%3; el.style.cssText=`height:${size*3-30}px;width:4px;top:15px;left:${col*size+size/2-2}px;transform-origin:center top;transform:scaleY(0)`; el.classList.add('show'); requestAnimationFrame(()=>{el.style.transition='transform 0.4s ease';el.style.transform='scaleY(1)';}); }
    else if (isDiag1) { el.style.cssText=`width:${Math.sqrt(2)*size*3}px;height:4px;left:${size*1.5-Math.sqrt(2)*size*1.5}px;top:${size*1.5-2}px;transform-origin:center center;transform:rotate(45deg) scaleX(0)`; el.classList.add('show'); requestAnimationFrame(()=>{el.style.transition='transform 0.4s ease';el.style.transform='rotate(45deg) scaleX(1)';}); }
    else if (isDiag2) { el.style.cssText=`width:${Math.sqrt(2)*size*3}px;height:4px;left:${size*1.5-Math.sqrt(2)*size*1.5}px;top:${size*1.5-2}px;transform-origin:center center;transform:rotate(-45deg) scaleX(0)`; el.classList.add('show'); requestAnimationFrame(()=>{el.style.transition='transform 0.4s ease';el.style.transform='rotate(-45deg) scaleX(1)';}); }
  });
}

// ── AI ───────────────────────────────────────────────────
function aiMove() {
  document.getElementById('thinking').classList.remove('show'); if (gameOver) return;
  let move = difficulty==='easy' ? easyMove() : difficulty==='medium' ? (Math.random()<0.5?bestMove():easyMove()) : bestMove();
  if (move!==null) makeMove(move,'O');
}
function easyMove() { const e=board.map((v,i)=>v===null?i:null).filter(v=>v!==null); return e[Math.floor(Math.random()*e.length)]; }
function bestMove() {
  let best=-Infinity, move=null;
  for (let i=0;i<9;i++) { if (!board[i]) { board[i]='O'; const s=minimax(board,0,false,-Infinity,Infinity); board[i]=null; if(s>best){best=s;move=i;} } }
  return move;
}
function minimax(b,depth,isMax,alpha,beta) {
  const r=checkWinBoard(b);
  if (r==='O') return 10-depth; if (r==='X') return depth-10; if (b.every(c=>c)) return 0;
  if (isMax) {
    let best=-Infinity;
    for (let i=0;i<9;i++) { if (!b[i]) { b[i]='O'; best=Math.max(best,minimax(b,depth+1,false,alpha,beta)); b[i]=null; alpha=Math.max(alpha,best); if(beta<=alpha)break; } }
    return best;
  } else {
    let best=Infinity;
    for (let i=0;i<9;i++) { if (!b[i]) { b[i]='X'; best=Math.min(best,minimax(b,depth+1,true,alpha,beta)); b[i]=null; beta=Math.min(beta,best); if(beta<=alpha)break; } }
    return best;
  }
}
function checkWinBoard(b) { for (const [a,bc,c] of WINS) if (b[a]&&b[a]===b[bc]&&b[a]===b[c]) return b[a]; return null; }

// ── Log Move ─────────────────────────────────────────────
function logMove(i, player) {
  const label=`${'ABC'[i%3]}${Math.floor(i/3)+1}`; moveHistory.push({player,label});
  const tag=document.createElement('span');
  tag.className=`history-item ${player.toLowerCase()}-move`; tag.textContent=`${player}:${label}`;
  document.getElementById('historyList').appendChild(tag);
}

// ── UI Helpers ───────────────────────────────────────────
function setStatus(msg,type='') { const el=document.getElementById('status'); el.textContent=msg; el.className='status-bar '+type; }
function updateStatus() {
  if (!gameStarted) { setStatus('Press Start Game to begin!'); return; }
  setStatus(mode==='ai'
    ? (currentPlayer==='X' ? `${getPlayerName('X')}'s turn — place X` : 'AI is thinking…')
    : `${getPlayerName(currentPlayer)}'s turn`);
}
function updateScores() { document.getElementById('xScore').textContent=scores.X; document.getElementById('oScore').textContent=scores.O; }
function updateScoreHighlight() {
  document.getElementById('scoreX').className=`score-box x-box${currentPlayer==='X'?' active-x':''}`;
  document.getElementById('scoreO').className=`score-box o-box${currentPlayer==='O'?' active-o':''}`;
}
function setMode(m) {
  mode=m;
  document.getElementById('modeAI').classList.toggle('active',m==='ai');
  document.getElementById('modePVP').classList.toggle('active',m==='pvp');
  document.getElementById('diffRow').style.display=m==='ai'?'flex':'none';
  if (gameStarted) resetGame();
}
function setDiff(d) {
  difficulty=d;
  ['Easy','Med','Hard'].forEach(x=>document.getElementById('diff'+x).classList.remove('active'));
  document.getElementById('diff'+d.charAt(0).toUpperCase()+d.slice(1)).classList.add('active');
}

// ── Reset ────────────────────────────────────────────────
function resetGame() {
  board=Array(9).fill(null); currentPlayer=resolveFirstMove(); gameOver=false; moveHistory=[];
  stopTimer();
  document.getElementById('historyList').innerHTML='';
  document.getElementById('thinking').classList.remove('show');
  document.getElementById('win-line').classList.remove('show');
  document.getElementById('victoryOverlay').classList.remove('show');
  init(); updateStatus(); updateScoreHighlight();
  document.getElementById('scoreX').className=`score-box x-box${currentPlayer==='X'?' active-x':''}`;
  document.getElementById('scoreO').className=`score-box o-box${currentPlayer==='O'?' active-o':''}`;
  if (mode==='ai' && currentPlayer==='O') { document.getElementById('thinking').classList.add('show'); setTimeout(aiMove,600); }
  else startTimer();
}
function resetScores() {
  scores={X:0,O:0}; streaks={X:0,O:0}; bestStreak=0; totalGames=0; totalDraws=0;
  document.getElementById('streakX').textContent='';
  document.getElementById('streakO').textContent='';
  document.getElementById('logList').innerHTML='<div class="log-empty">No games played yet</div>';
  updateScores(); updateStats(); resetGame();
}

// ── Start ────────────────────────────────────────────────
init();
stopTimer();
updateTimerUI();