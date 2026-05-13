const socket = io();

let myId = socket.id;
let state = null;
let pendingBuy = null;
let isHost = false;
let turnPopupShown = false;
let rollLocked = false; // блок двойного клика

// trade
let selectedTradeTarget = null;
let selectedOfferProps = new Set();
let selectedWantProps  = new Set();
let pendingTradeOffer  = null;

// animation
let tokenEls = {};
let tokenPositions = {};
let isAnimating = false;

// timer
let timerLeft = 60;

socket.on('connect', () => { myId = socket.id; });
socket.on('roomCreated', ({ roomCode }) => { isHost = true;  showWaiting(roomCode); });
socket.on('roomJoined',  ({ roomCode }) => { isHost = false; showWaiting(roomCode); });
socket.on('error', msg => { document.getElementById('lobbyError').textContent = msg; });

socket.on('timerUpdate', ({ timeLeft }) => {
  timerLeft = timeLeft;
  const fill = document.getElementById('timerFill');
  if (!fill) return;
  const pct = (timeLeft / 60) * 100;
  fill.style.width = pct + '%';
  fill.style.background = timeLeft > 20 ? '#30d158' : timeLeft > 10 ? '#ff9f0a' : '#ff453a';
});

socket.on('rollResult', ({ playerId, d1, d2, path }) => {
  isAnimating = true;
  rollLocked  = true;

  // 1. SVG кубики — оверлей поверх всего
  showDiceOverlay(d1, d2, () => {
    // 2. после анимации — двигаем фишку шаг за шагом
    const STEP = 180;
    path.forEach((pos, i) => {
      setTimeout(() => {
        moveToken(playerId, pos, i === path.length - 1);
        if (i === path.length - 1) {
          setTimeout(() => { isAnimating = false; }, 350);
        }
      }, i * STEP);
    });
  });
});

socket.on('buildAnim', ({ spaceId }) => {
  setTimeout(() => {
    const cell = document.getElementById(`cell-${spaceId}`);
    if (!cell) return;
    const hr = cell.querySelector('.houses-row');
    if (hr) { hr.classList.remove('build-anim'); void hr.offsetWidth; hr.classList.add('build-anim'); }
  }, 100);
});

socket.on('canBuy', ({ spaceId, price }) => {
  pendingBuy = spaceId;
  const sp = BOARD[spaceId];
  document.getElementById('buyIcon').textContent  = PROP_EMOJI[sp.color] || SPACE_ICON[sp.type] || '🏠';
  document.getElementById('buyName').textContent  = sp.name;
  document.getElementById('buyPrice').textContent = price + '₽';
  document.getElementById('buySub').textContent   =
    sp.type === 'railroad' ? '✈️ Аэропорт' : sp.type === 'utility' ? '⚡ Коммунальный' :
    `Рента: ${sp.rent ? sp.rent[0] : '—'}₽`;
  document.getElementById('buyPopup').style.display = 'flex';
});

socket.on('tradeOffer', ({ trade, fromName }) => {
  pendingTradeOffer = trade;
  renderIncomingTrade(trade, fromName);
  document.getElementById('tradeOfferModal').style.display = 'flex';
});

socket.on('chatMessage', ({ name, text, color }) => {
  const el = document.getElementById('logList');
  const e  = document.createElement('div');
  e.className = 'log-entry';
  e.innerHTML = `💬 <b style="color:${color}">${name}:</b> ${text}`;
  el.prepend(e);
});

socket.on('gameState', s => {
  const prevIdx = state ? state.currentPlayerIndex : -1;
  state = s;

  if (s.phase === 'lobby') { renderWaitingPlayers(s.players); return; }

  document.getElementById('waiting').style.display = 'none';
  document.getElementById('lobby').style.display   = 'none';
  document.getElementById('game').style.display    = 'grid';

  renderGame();

  const cur      = s.players[s.currentPlayerIndex];
  const isMyTurn = cur && cur.id === myId;

  // ВСЕГДА разблокируем бросок, если можно бросать (новый ход ИЛИ дубль)
  if (isMyTurn && !cur.rolled && s.phase === 'playing') {
    rollLocked = false;
    isAnimating = false;
    if (!turnPopupShown || prevIdx !== s.currentPlayerIndex) {
      turnPopupShown = true;
      document.getElementById('turnPopupSub').textContent =
        cur.jailed ? '⛓️ Вы в тюрьме — попробуйте выбросить дубль!' : 'Вперёд, к новым победам!';
      document.getElementById('turnPopup').style.display = 'flex';
    }
  } else {
    turnPopupShown = false;
    if (!isMyTurn) rollLocked = false;
  }

  if (s.phase === 'ended') {
    document.getElementById('turnPopup').style.display = 'none';
    showWinner();
  }
});

// ── SVG DICE OVERLAY ──
const diceState = { flicker: null, hide: null, cleanup: null, fxTimers: [] };

const DOT_POS = {
  1: [[45,45]],
  2: [[22,22],[68,68]],
  3: [[22,22],[45,45],[68,68]],
  4: [[22,22],[68,22],[22,68],[68,68]],
  5: [[22,22],[68,22],[45,45],[22,68],[68,68]],
  6: [[22,20],[68,20],[22,45],[68,45],[22,70],[68,70]],
};

function drawDie(svgEl, value) {
  svgEl.innerHTML = '';
  // background handled by CSS (.svg-die)
  const dots = DOT_POS[value] || DOT_POS[1];
  dots.forEach(([cx, cy]) => {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('cx', cx); c.setAttribute('cy', cy);
    c.setAttribute('r', '9');  c.setAttribute('fill', '#1c1c1e');
    svgEl.appendChild(c);
  });
}

function showDiceOverlay(d1, d2, onDone) {
  // ── СБРАСЫВАЕМ ВСЕ ТАЙМЕРЫ ОТ ПРЕДЫДУЩЕГО БРОСКА ──
  if (diceState.flicker) clearInterval(diceState.flicker);
  if (diceState.hide)    clearTimeout(diceState.hide);
  if (diceState.cleanup) clearTimeout(diceState.cleanup);
  diceState.fxTimers.forEach(clearTimeout);
  diceState.fxTimers = [];

  const overlay = document.getElementById('diceOverlay');
  const box     = document.getElementById('diceBox');
  const sumEl   = document.getElementById('diceSum');
  const die1    = document.getElementById('die1');
  const die2    = document.getElementById('die2');

  sumEl.classList.remove('show');
  box.classList.remove('hide');
  die1.classList.remove('shake','land');
  die2.classList.remove('shake','land');

  // показать overlay (force reflow для перезапуска анимации)
  overlay.classList.add('active');
  box.classList.remove('show');
  void box.offsetWidth;
  box.classList.add('show');

  // play sound
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const buf = ctx.createBuffer(1, ctx.sampleRate * 0.08, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random()*2-1) * Math.pow(1 - i/data.length, 2);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const gain = ctx.createGain(); gain.gain.value = 0.3;
    src.connect(gain); gain.connect(ctx.destination); src.start();
  } catch(_) {}

  // shake animation + flicker random faces
  die1.classList.add('shake');
  die2.classList.add('shake');

  let tick = 0;
  diceState.flicker = setInterval(() => {
    tick++;
    drawDie(die1, Math.ceil(Math.random() * 6));
    drawDie(die2, Math.ceil(Math.random() * 6));
    if (tick >= 10) {
      clearInterval(diceState.flicker);
      diceState.flicker = null;
      // settle on real values
      drawDie(die1, d1);
      drawDie(die2, d2);
      die1.classList.remove('shake'); die1.classList.add('land');
      die2.classList.remove('shake'); die2.classList.add('land');
      diceState.fxTimers.push(setTimeout(() => { die1.classList.remove('land'); die2.classList.remove('land'); }, 300));

      sumEl.textContent = `${d1+d2}${d1===d2 ? ' 🎯' : ''}`;
      sumEl.classList.add('show');

      // запускаем движение фишки
      diceState.fxTimers.push(setTimeout(() => { if (onDone) onDone(); }, 200));

      // прячем оверлей через 2.2с
      diceState.hide = setTimeout(() => {
        box.classList.add('hide');
        overlay.classList.remove('active');
        diceState.cleanup = setTimeout(() => {
          box.classList.remove('show','hide');
          sumEl.classList.remove('show');
        }, 500);
      }, 2200);
    }
  }, 75);
}

// ── TOKEN ANIMATION ──
function ensureToken(player) {
  if (tokenEls[player.id]) return tokenEls[player.id];
  const wrap = document.createElement('div');
  wrap.className = 'token arriving';
  wrap.id = `token-${player.id}`;

  const circle = document.createElement('div');
  circle.className = 'token-circle';
  circle.style.background   = player.color;
  circle.style.borderColor  = lighten(player.color, 70);
  circle.textContent = player.name[0].toUpperCase();

  const label = document.createElement('div');
  label.className = 'token-name';
  label.textContent = player.name.slice(0, 6);

  wrap.appendChild(circle);
  wrap.appendChild(label);
  wrap.title = player.name;
  document.getElementById('board').appendChild(wrap);
  tokenEls[player.id] = wrap;
  setTimeout(() => wrap.classList.remove('arriving'), 400);
  return wrap;
}

function getTokenXY(position, slot) {
  const board = document.getElementById('board');
  const cell  = document.getElementById(`cell-${position}`);
  if (!board || !cell) return null;
  const br = board.getBoundingClientRect();
  const cr = cell.getBoundingClientRect();
  return { left: cr.left - br.left + 3 + slot * 32, top: cr.top - br.top + 3 };
}

function moveToken(playerId, position, isLast) {
  const player = state && state.players.find(p => p.id === playerId);
  if (!player) return;
  tokenPositions[playerId] = position;

  const slotsHere = Object.entries(tokenPositions)
    .filter(([pid, pos]) => pos === position && !state.players.find(p => p.id === pid)?.bankrupt)
    .map(([pid]) => pid);
  const slot = Math.max(0, slotsHere.indexOf(playerId));

  const xy = getTokenXY(position, slot);
  if (!xy) return;

  const el = ensureToken(player);
  el.style.left = xy.left + 'px';
  el.style.top  = xy.top  + 'px';

  el.classList.remove('jumping');
  void el.offsetWidth;
  el.classList.add('jumping');
  if (isLast) setTimeout(() => el.classList.remove('jumping'), 300);
}

function repositionAllTokens() {
  if (!state) return;
  const slots = {};
  state.players.forEach(player => {
    if (player.bankrupt) {
      const el = tokenEls[player.id];
      if (el) { el.remove(); delete tokenEls[player.id]; delete tokenPositions[player.id]; }
      return;
    }
    const pos  = tokenPositions[player.id] !== undefined ? tokenPositions[player.id] : player.position;
    tokenPositions[player.id] = pos;
    const slot = slots[pos] || 0;
    slots[pos] = slot + 1;

    const el = ensureToken(player);
    const xy = getTokenXY(pos, slot);
    if (xy) {
      el.style.transition = 'none';
      el.style.left = xy.left + 'px';
      el.style.top  = xy.top  + 'px';
      requestAnimationFrame(() => { el.style.transition = ''; });
    }
  });
}

function lighten(hex, amt) {
  const n = parseInt(hex.replace('#',''), 16);
  const r = Math.min(255, (n>>16) + amt);
  const g = Math.min(255, ((n>>8)&0xff) + amt);
  const b = Math.min(255, (n&0xff) + amt);
  return `rgb(${r},${g},${b})`;
}

// ── LOBBY ──
function createRoom() {
  const name = document.getElementById('playerName').value.trim();
  if (!name) return alert('Введите имя');
  socket.emit('createRoom', { name });
}
function joinRoom() {
  const name = document.getElementById('playerName').value.trim();
  const code = document.getElementById('roomCodeInput').value.trim().toUpperCase();
  if (!name) return alert('Введите имя');
  if (!code)  return alert('Введите код');
  socket.emit('joinRoom', { name, roomCode: code });
}
function showWaiting(code) {
  document.getElementById('lobby').style.display   = 'none';
  document.getElementById('waiting').style.display = 'flex';
  document.getElementById('roomCodeDisplay').textContent = code;
  document.getElementById('btnStart').style.display = isHost ? 'block' : 'none';
}
function renderWaitingPlayers(players) {
  document.getElementById('playersList').innerHTML = players.map((p, i) =>
    `<div class="lobby-player">
      <div class="dot" style="background:${COLORS[i]||'#aaa'}"></div>
      <span>${p.name}</span>
    </div>`).join('');
  document.getElementById('waitMsg').textContent =
    players.length >= 2 ? `${players.length} игроков — можно начинать!` : 'Ожидание (мин. 2)...';
}
function startGame() { socket.emit('startGame'); }

// ── GAME ACTIONS ──
function closeTurnPopupAndRoll() {
  if (rollLocked) return;
  document.getElementById('turnPopup').style.display = 'none';
  rollDice();
}
function closeTurnPopup() {
  document.getElementById('turnPopup').style.display = 'none';
}

function rollDice() {
  if (rollLocked || isAnimating) return;
  rollLocked = true;
  socket.emit('rollDice');
}
function endTurn()     { socket.emit('endTurn'); pendingBuy = null; document.getElementById('buyPopup').style.display = 'none'; }
function payJail()     { socket.emit('payJail'); }
function useJailCard() { socket.emit('useJailCard'); }
function buyProperty() {
  if (pendingBuy !== null) {
    socket.emit('buyProperty', { spaceId: pendingBuy });
    pendingBuy = null;
    document.getElementById('buyPopup').style.display = 'none';
  }
}
function declineBuy()  { pendingBuy = null; document.getElementById('buyPopup').style.display = 'none'; }
function buildHouse(id)   { socket.emit('buildHouse', { spaceId: id }); }
function mortgageProp(id) { socket.emit('mortgage',   { spaceId: id }); }
function sendChat() {
  const inp = document.getElementById('chatInput');
  const txt = inp.value.trim();
  if (!txt) return;
  socket.emit('chatMessage', { text: txt });
  inp.value = '';
}

// ── TRADE ──
function openTradeModal() {
  if (!state) return;
  selectedTradeTarget = null; selectedOfferProps.clear(); selectedWantProps.clear();
  document.getElementById('tradeOfferMoney').value = '';
  document.getElementById('tradeWantMoney').value  = '';
  renderTradeTargets(); renderTradeProps();
  document.getElementById('tradeModal').style.display = 'flex';
}
function closeTradeModal() { document.getElementById('tradeModal').style.display = 'none'; }

function renderTradeTargets() {
  const others = state.players.filter(p => p.id !== myId && !p.bankrupt);
  document.getElementById('tradeTargetList').innerHTML = others.map(p =>
    `<div class="trade-target-item${selectedTradeTarget===p.id?' sel':''}" onclick="selectTradeTarget('${p.id}')">
      <div class="trade-target-dot" style="background:${p.color}"></div>
      ${p.name} <span style="color:#888;font-size:12px">(${p.money}₽)</span>
    </div>`
  ).join('') || '<span style="color:#666;font-size:13px">Нет других игроков</span>';
}
function selectTradeTarget(id) {
  selectedTradeTarget = id; selectedWantProps.clear();
  renderTradeTargets(); renderTradeProps();
}
function renderTradeProps() {
  const mine  = getPlayerProps(myId);
  const their = selectedTradeTarget ? getPlayerProps(selectedTradeTarget) : [];
  document.getElementById('tradeOfferProps').innerHTML = mine.length
    ? mine.map(({id, sp}) => tradePropItem(id, sp, selectedOfferProps, 'toggleOfferProp')).join('')
    : '<span style="color:#666;font-size:12px">Нет участков</span>';
  document.getElementById('tradeWantProps').innerHTML  = their.length
    ? their.map(({id, sp}) => tradePropItem(id, sp, selectedWantProps,  'toggleWantProp')).join('')
    : `<span style="color:#666;font-size:12px">${selectedTradeTarget?'Нет участков':'Выберите игрока'}</span>`;
}
function tradePropItem(id, sp, sel, fn) {
  const em = sp.type==='railroad'?'✈️':sp.type==='utility'?'⚡':(PROP_EMOJI[sp.color]||'🏠');
  return `<div class="trade-prop-item${sel.has(id)?' sel':''}" onclick="${fn}(${id})">
    ${sp.color?`<div style="width:8px;height:8px;border-radius:50%;background:${sp.color};flex-shrink:0"></div>`:''}
    <span>${em} ${sp.name}</span>
    <span style="color:#888;font-size:11px;margin-left:auto">${sp.price}₽</span>
  </div>`;
}
function toggleOfferProp(id) { selectedOfferProps.has(id)?selectedOfferProps.delete(id):selectedOfferProps.add(id); renderTradeProps(); }
function toggleWantProp(id)  { selectedWantProps.has(id) ?selectedWantProps.delete(id) :selectedWantProps.add(id);  renderTradeProps(); }
function getPlayerProps(pid) {
  return Object.entries(state.properties)
    .filter(([,p])=>p.owner===pid)
    .map(([id])=>({id:+id, sp:BOARD[+id]}));
}
function submitTrade() {
  if (!selectedTradeTarget) return alert('Выберите игрока');
  socket.emit('proposeTrade', {
    toId: selectedTradeTarget,
    offerMoney: parseInt(document.getElementById('tradeOfferMoney').value)||0,
    wantMoney:  parseInt(document.getElementById('tradeWantMoney').value) ||0,
    offerProps: [...selectedOfferProps], wantProps: [...selectedWantProps],
  });
  closeTradeModal();
}
function renderIncomingTrade(trade, fromName) {
  const offerProps = trade.offerProps.map(id=>BOARD[id]?.name).join(', ')||'—';
  const wantProps  = trade.wantProps.map(id =>BOARD[id]?.name).join(', ')||'—';
  document.getElementById('tradeOfferContent').innerHTML = `
    <div class="offer-detail">
      <div class="offer-section"><strong>От игрока</strong>${fromName}</div>
      <div class="offer-section"><strong>💚 Предлагает</strong>
        ${trade.offerMoney?`💰 ${trade.offerMoney}₽<br>`:''}
        ${trade.offerProps.length?`🏠 ${offerProps}`:''}
        ${!trade.offerMoney&&!trade.offerProps.length?'(ничего)':''}
      </div>
      <div class="offer-section"><strong>🔴 Хочет</strong>
        ${trade.wantMoney ?`💰 ${trade.wantMoney}₽<br>` :''}
        ${trade.wantProps.length ?`🏠 ${wantProps}` :''}
        ${!trade.wantMoney&&!trade.wantProps.length?'(ничего)':''}
      </div>
    </div>`;
}
function respondTrade(accept) {
  if (!pendingTradeOffer) return;
  socket.emit('respondTrade', { tradeId: pendingTradeOffer.id, accept });
  pendingTradeOffer = null;
  document.getElementById('tradeOfferModal').style.display = 'none';
}

// ── SEND MONEY ──
let selectedSendTarget = null;
function openSendMoney(isLoan) {
  document.getElementById('sendMoneyTitle').textContent = isLoan?'🤝 Дать в долг':'💸 Перевод денег';
  document.getElementById('sendMoneyAmount').value = '';
  document.getElementById('sendMoneyIsLoan').checked = isLoan;
  selectedSendTarget = null;
  const others = state.players.filter(p=>p.id!==myId&&!p.bankrupt);
  document.getElementById('sendMoneyTargetList').innerHTML = others.map(p=>
    `<div class="trade-target-item" id="smt_${p.id}" onclick="selectSendTarget('${p.id}')">
      <div class="trade-target-dot" style="background:${p.color}"></div>${p.name}
    </div>`
  ).join('')||'<span style="color:#666;font-size:13px">Нет игроков</span>';
  document.getElementById('sendMoneyModal').style.display = 'flex';
}
function selectSendTarget(id) {
  selectedSendTarget = id;
  document.querySelectorAll('#sendMoneyTargetList .trade-target-item').forEach(e=>e.classList.remove('sel'));
  const el = document.getElementById(`smt_${id}`); if(el) el.classList.add('sel');
}
function closeSendMoney() { document.getElementById('sendMoneyModal').style.display='none'; selectedSendTarget=null; }
function submitSendMoney() {
  if (!selectedSendTarget) return alert('Выберите игрока');
  const amount = parseInt(document.getElementById('sendMoneyAmount').value);
  if (!amount||amount<=0) return alert('Введите сумму');
  socket.emit('sendMoney', { toId: selectedSendTarget, amount, isLoan: document.getElementById('sendMoneyIsLoan').checked });
  closeSendMoney();
}

// ── LOANS ──
function openLoans() {
  if (!state) return;
  const myLoans = (state.loans||[]).map((l,i)=>({...l,i})).filter(l=>l.fromId===myId||l.toId===myId);
  const el = document.getElementById('loansContent');
  el.innerHTML = myLoans.length ? myLoans.map(loan=>{
    const lender   = state.players.find(p=>p.id===loan.fromId);
    const borrower = state.players.find(p=>p.id===loan.toId);
    const iOwe = loan.toId===myId;
    return `<div class="loan-item">
      <div>
        <div style="font-weight:700;font-size:14px">${iOwe?'🔴 Вы должны':'🟢 Вам должны'}</div>
        <div style="color:#aaa;font-size:12px">${iOwe?lender?.name:borrower?.name}</div>
      </div>
      <div style="font-size:1.2rem;font-weight:800;color:${iOwe?'#ff453a':'#30d158'}">${loan.amount}₽</div>
      ${iOwe?`<button onclick="repayLoan(${loan.i})">Вернуть</button>`:'<span style="color:#666;font-size:12px">Ожидаем</span>'}
    </div>`;
  }).join('') : '<div style="padding:20px;text-align:center;color:#666;font-size:14px">Долгов нет 🎉</div>';
  document.getElementById('loansModal').style.display='flex';
}
function repayLoan(idx) { socket.emit('repayLoan',{loanIdx:idx}); document.getElementById('loansModal').style.display='none'; }

// ── BOARD DATA ──
const COLORS = ['#e74c3c','#3498db','#2ecc71','#f39c12','#9b59b6','#1abc9c'];

const BOARD = [
  { id:0,  name:'СТАРТ',       type:'go' },
  { id:1,  name:'Ferrari',     type:'property', color:'#8B4513', price:60,  houseCost:50,  mortgage:30,  rent:[2,10,30,90,160,250] },
  { id:2,  name:'Касса',       type:'community' },
  { id:3,  name:'Lamborghini', type:'property', color:'#8B4513', price:60,  houseCost:50,  mortgage:30,  rent:[4,20,60,180,320,450] },
  { id:4,  name:'Налог 200₽',  type:'tax', amount:200 },
  { id:5,  name:'Шереметьево',type:'railroad',  price:200, mortgage:100, rent:[25,50,100,200] },
  { id:6,  name:'Zara',        type:'property', color:'#87CEEB', price:100, houseCost:50,  mortgage:50,  rent:[6,30,90,270,400,550] },
  { id:7,  name:'Шанс',        type:'chance' },
  { id:8,  name:'H&M',         type:'property', color:'#87CEEB', price:100, houseCost:50,  mortgage:50,  rent:[6,30,90,270,400,550] },
  { id:9,  name:'Uniqlo',      type:'property', color:'#87CEEB', price:120, houseCost:50,  mortgage:60,  rent:[8,40,100,300,450,600] },
  { id:10, name:'Тюрьма',      type:'jail' },
  { id:11, name:'Samsung',     type:'property', color:'#FF69B4', price:140, houseCost:100, mortgage:70,  rent:[10,50,150,450,625,750] },
  { id:12, name:'Газпром',     type:'utility',  price:150, mortgage:75 },
  { id:13, name:'Apple',       type:'property', color:'#FF69B4', price:140, houseCost:100, mortgage:70,  rent:[10,50,150,450,625,750] },
  { id:14, name:'Sony',        type:'property', color:'#FF69B4', price:160, houseCost:100, mortgage:80,  rent:[12,60,180,500,700,900] },
  { id:15, name:'Домодедово',  type:'railroad',  price:200, mortgage:100, rent:[25,50,100,200] },
  { id:16, name:'Valve',       type:'property', color:'#FFA500', price:180, houseCost:100, mortgage:90,  rent:[14,70,200,550,750,950] },
  { id:17, name:'Касса',       type:'community' },
  { id:18, name:'EA Games',    type:'property', color:'#FFA500', price:180, houseCost:100, mortgage:90,  rent:[14,70,200,550,750,950] },
  { id:19, name:'Rockstar',    type:'property', color:'#FFA500', price:200, houseCost:100, mortgage:100, rent:[16,80,220,600,800,1000] },
  { id:20, name:'Стоянка',     type:'parking' },
  { id:21, name:"McDonald's",  type:'property', color:'#e74c3c', price:220, houseCost:150, mortgage:110, rent:[18,90,250,700,875,1050] },
  { id:22, name:'Шанс',        type:'chance' },
  { id:23, name:'KFC',         type:'property', color:'#e74c3c', price:220, houseCost:150, mortgage:110, rent:[18,90,250,700,875,1050] },
  { id:24, name:'Burger King', type:'property', color:'#e74c3c', price:240, houseCost:150, mortgage:120, rent:[20,100,300,750,925,1100] },
  { id:25, name:'Внуково',     type:'railroad',  price:200, mortgage:100, rent:[25,50,100,200] },
  { id:26, name:'Google',      type:'property', color:'#c8a800', price:260, houseCost:150, mortgage:130, rent:[22,110,330,800,975,1150] },
  { id:27, name:'Meta',        type:'property', color:'#c8a800', price:260, houseCost:150, mortgage:130, rent:[22,110,330,800,975,1150] },
  { id:28, name:'РЖД',         type:'utility',  price:150, mortgage:75 },
  { id:29, name:'TikTok',      type:'property', color:'#c8a800', price:280, houseCost:150, mortgage:140, rent:[24,120,360,850,1025,1200] },
  { id:30, name:'В ТЮРЬМУ',    type:'gotojail' },
  { id:31, name:'Сбербанк',    type:'property', color:'#27ae60', price:300, houseCost:200, mortgage:150, rent:[26,130,390,900,1100,1275] },
  { id:32, name:'Тинькофф',    type:'property', color:'#27ae60', price:300, houseCost:200, mortgage:150, rent:[26,130,390,900,1100,1275] },
  { id:33, name:'Касса',       type:'community' },
  { id:34, name:'ВТБ',         type:'property', color:'#27ae60', price:320, houseCost:200, mortgage:160, rent:[28,150,450,1000,1200,1400] },
  { id:35, name:'Пулково',     type:'railroad',  price:200, mortgage:100, rent:[25,50,100,200] },
  { id:36, name:'Шанс',        type:'chance' },
  { id:37, name:'Hilton',      type:'property', color:'#0a84ff', price:350, houseCost:200, mortgage:175, rent:[35,175,500,1100,1300,1500] },
  { id:38, name:'Налог 100₽',  type:'tax', amount:100 },
  { id:39, name:'Ritz',        type:'property', color:'#0a84ff', price:400, houseCost:200, mortgage:200, rent:[50,200,600,1400,1700,2000] },
];

const COLOR_GROUPS = {
  '#8B4513':[1,3],'#87CEEB':[6,8,9],'#FF69B4':[11,13,14],
  '#FFA500':[16,18,19],'#e74c3c':[21,23,24],'#c8a800':[26,27,29],
  '#27ae60':[31,32,34],'#0a84ff':[37,39],
};

const SPACE_ICON = { go:'🚀',jail:'⛓️',parking:'🎰',gotojail:'👮',chance:'❓',community:'📦',tax:'💸',railroad:'✈️',utility:'⚡' };
const PROP_EMOJI = {
  '#8B4513':'🏎️','#87CEEB':'👗','#FF69B4':'📱',
  '#FFA500':'🎮','#e74c3c':'🍔','#c8a800':'💻',
  '#27ae60':'🏦','#0a84ff':'🏨',
};

// Иконки берутся с публичного CDN simpleicons.org (формат: /<slug>/<hex-color>)
// Если иконки нет — onerror подставляет emoji
const BRAND_ICONS = {
  'Ferrari':      { slug:'ferrari',         clr:'FF2800' },
  'Lamborghini':  { slug:'lamborghini',     clr:'FFFFFF' },
  'Zara':         { slug:'zara',            clr:'FFFFFF' },
  'H&M':          { slug:'hm',              clr:'E50010' },
  'Uniqlo':       { slug:'uniqlo',          clr:'FF0000' },
  'Samsung':      { slug:'samsung',         clr:'1428A0' },
  'Apple':        { slug:'apple',           clr:'FFFFFF' },
  'Sony':         { slug:'sony',            clr:'FFFFFF' },
  'Valve':        { slug:'valve',           clr:'FFFFFF' },
  'EA Games':     { slug:'ea',              clr:'FF4747' },
  'Rockstar':     { slug:'rockstargames',   clr:'FCAF17' },
  "McDonald's":   { slug:'mcdonalds',       clr:'FFC72C' },
  'KFC':          { slug:'kfc',             clr:'F40027' },
  'Burger King':  { slug:'burgerking',      clr:'D62300' },
  'Google':       { slug:'google',          clr:'4285F4' },
  'Meta':         { slug:'meta',            clr:'0467DF' },
  'TikTok':       { slug:'tiktok',          clr:'FFFFFF' },
  'Сбербанк':     { slug:'sberbank',        clr:'21A038' },
  'Тинькофф':     { slug:'tinkoff',         clr:'FFDD2D' },
  'ВТБ':          { slug:'vtb',             clr:'009FDF' },
  'Hilton':       { slug:'hilton',          clr:'FFFFFF' },
  'Ritz':         { slug:'ritzcarlton',     clr:'BBA67E' },
  'Газпром':      { slug:'gazprom',         clr:'0079C2' },
};

function getCellPos(id) {
  if (id<=10) return {row:11, col:id};
  if (id<=20) return {row:11-(id-10), col:10};
  if (id<=30) return {row:0, col:10-(id-20)};
  return {row:id-30, col:0};
}
function getCellSide(id) {
  if (id<=10) return 'bottom'; if (id<=20) return 'right';
  if (id<=30) return 'top';    return 'left';
}

// ── RENDER ──
function renderGame() {
  renderBoard();
  renderPlayers();
  renderLog();
  renderMyInfo();
  renderActions();
  renderMyProps();
  repositionAllTokens();
}

function renderBoard() {
  const board = document.getElementById('board');
  [...board.children].forEach(el => { if (!el.classList.contains('token')) el.remove(); });

  BOARD.forEach(sp => {
    const {row,col} = getCellPos(sp.id);
    const side = getCellSide(sp.id);
    const corner = [0,10,20,30].includes(sp.id);
    const cell = document.createElement('div');
    cell.className = `cell cell-${sp.type} side-${side}${corner?' cell-corner':''}`;
    cell.id = `cell-${sp.id}`;
    cell.style.gridRow    = row+1;
    cell.style.gridColumn = col+1;

    if (sp.type==='property' && sp.color) {
      const s = document.createElement('div');
      s.className = 'color-stripe';
      s.style.setProperty('--stripe-color', sp.color);
      cell.appendChild(s);
    }

    const icon = document.createElement('div');
    icon.className = 'cell-icon';
    const brand = BRAND_ICONS[sp.name];
    if (brand) {
      const img = document.createElement('img');
      img.src = `https://cdn.simpleicons.org/${brand.slug}/${brand.clr}`;
      img.alt = sp.name;
      img.className = 'brand-logo';
      img.onerror = () => {
        img.remove();
        icon.textContent = sp.type==='property'?(PROP_EMOJI[sp.color]||'🏠'):(SPACE_ICON[sp.type]||'');
      };
      icon.appendChild(img);
    } else {
      icon.textContent = sp.type==='property'?(PROP_EMOJI[sp.color]||'🏠'):(SPACE_ICON[sp.type]||'');
    }
    cell.appendChild(icon);

    const lbl = document.createElement('div');
    lbl.className = 'cell-label';
    lbl.textContent = sp.name;
    cell.appendChild(lbl);

    if (sp.price) {
      const tag = document.createElement('div');
      tag.className = 'price-tag';
      tag.style.background = sp.color||(sp.type==='railroad'?'#27ae60':'#555');
      tag.textContent = sp.price+'₽';
      cell.appendChild(tag);
    }

    const prop = state.properties[sp.id];
    if (prop) {
      const owner = state.players.find(p=>p.id===prop.owner);
      if (owner) {
        const dot = document.createElement('div');
        dot.className = 'cell-owner-dot';
        dot.style.background = owner.color;
        cell.appendChild(dot);
      }
      if (prop.mortgaged) {
        const ov = document.createElement('div');
        ov.className = 'mortgaged-overlay';
        ov.textContent = 'ЗАЛОГ';
        cell.appendChild(ov);
      }
      if (prop.houses>0) {
        const hr = document.createElement('div');
        hr.className = 'houses-row';
        hr.textContent = prop.houses===5?'🏨':'🏠'.repeat(prop.houses);
        cell.appendChild(hr);
      }
    }
    board.insertBefore(cell, board.firstChild);
  });

  // center
  let center = board.querySelector('#boardCenter');
  if (!center) {
    center = document.createElement('div');
    center.id = 'boardCenter';
    center.style.gridRow = '2/12';
    center.style.gridColumn = '2/11';
    center.innerHTML = `<div id="centerLogo">МОНОПОЛИЯ</div><div id="freeParkingBadge"></div>`;
    board.appendChild(center);
  }
  const fp = document.getElementById('freeParkingBadge');
  if (fp) fp.textContent = state.freeParking > 0 ? `🅿️ Стоянка: ${state.freeParking}₽` : '';
}

function renderPlayers() {
  document.getElementById('playerCards').innerHTML = state.players.map((p, i) => {
    const isActive = i === state.currentPlayerIndex;
    const timerPct = isActive ? (timerLeft/60)*100 : 0;
    const timerClr = timerLeft>20?'#30d158':timerLeft>10?'#ff9f0a':'#ff453a';
    return `<div class="player-card${p.bankrupt?' bankrupt':isActive?' active':''}">
      <div class="player-avatar" style="background:${p.color}22;color:${p.color}">${p.name[0].toUpperCase()}</div>
      <div class="player-info" style="flex:1">
        <div class="player-name">${p.name}${p.jailed?' ⛓️':''}${isActive&&!p.bankrupt?' ⭐':''}</div>
        <div class="player-money">${p.money.toLocaleString()}₽</div>
        <div class="player-tag">${p.bankrupt?'Банкрот':countProps(p.id)+' участков'}</div>
        ${isActive&&!p.bankrupt?`<div class="turn-timer-bar" style="width:${timerPct}%;background:${timerClr}"></div>`:''}
      </div>
    </div>`;
  }).join('');
}

function countProps(pid) { return Object.values(state.properties).filter(p=>p.owner===pid).length; }

function renderLog() {
  document.getElementById('logList').innerHTML = [...state.log].reverse().map(l => {
    // color-code by player name
    let color = '#ccc';
    state.players.forEach(p => { if (l.includes(p.name)) color = p.color+'cc'; });
    return `<div class="log-entry" style="border-left:2px solid ${color};padding-left:6px">${l}</div>`;
  }).join('');
}

function renderMyInfo() {
  const me = state.players.find(p=>p.id===myId); if (!me) return;
  const cur = state.players[state.currentPlayerIndex];
  const isMyTurn = cur && cur.id===myId;
  document.getElementById('myAvatar').textContent     = me.name[0].toUpperCase();
  document.getElementById('myAvatar').style.background = me.color+'33';
  document.getElementById('myAvatar').style.color      = me.color;
  document.getElementById('myName').textContent  = me.name;
  document.getElementById('myMoney').textContent = me.money.toLocaleString()+'₽';
  document.getElementById('myTag').textContent   = isMyTurn?'⭐ Ваш ход!':`Ходит: ${cur?cur.name:''}`;
  document.getElementById('myTag').style.color   = isMyTurn?'#f39c12':'#888';
}

function renderActions() {
  const me = state.players.find(p=>p.id===myId); if (!me) return;
  const cur = state.players[state.currentPlayerIndex];
  const isMyTurn = cur && cur.id===myId;
  const panel = document.getElementById('actionPanel');
  if (!isMyTurn || me.bankrupt) { panel.innerHTML=''; return; }
  let html = '';
  if (!me.rolled) {
    html += `<button onclick="rollDice()"${rollLocked?' disabled':''}>🎲 Бросить кубики</button>`;
    if (me.jailed) {
      html += `<button class="btn-jail" onclick="payJail()">💸 Выйти за 50₽</button>`;
      if (me.jailCard) html += `<button class="btn-jailcard" onclick="useJailCard()">🃏 Карта выхода</button>`;
    }
  } else {
    html += `<button class="btn-end" onclick="endTurn()">➡️ Завершить ход</button>`;
  }
  panel.innerHTML = html;
}

function renderMyProps() {
  const me = state.players.find(p=>p.id===myId); if (!me) return;
  const isMyTurn = state.players[state.currentPlayerIndex]?.id===myId;
  const el = document.getElementById('propList');
  const myProps = Object.entries(state.properties)
    .filter(([,p])=>p.owner===myId)
    .map(([id])=>({id:+id, sp:BOARD[+id], prop:state.properties[+id]}));

  if (!myProps.length) { el.innerHTML='<div style="color:#666;font-size:13px;text-align:center;padding:10px">Нет участков</div>'; return; }

  el.innerHTML = myProps.map(({id, sp, prop}) => {
    const color   = sp.color;
    const gids    = COLOR_GROUPS[color]||[];
    const ownsAll = color && gids.length>0 && gids.every(gid=>state.properties[gid]?.owner===myId);
    const em      = sp.type==='railroad'?'✈️':sp.type==='utility'?'⚡':(PROP_EMOJI[color]||'🏠');
    const h       = prop.houses||0;
    const hs      = h===5?'🏨':'🏠'.repeat(h);
    const canBuild= isMyTurn&&sp.type==='property'&&!prop.mortgaged&&h<5&&ownsAll&&me.money>=sp.houseCost;
    const canMort = isMyTurn&&!prop.mortgaged&&h===0;
    return `<div class="prop-item">
      ${color?`<div class="prop-color-pill" style="background:${color}${ownsAll?'':'66'}"></div>`:''}
      <div class="prop-icon">${em}</div>
      <div class="prop-info">
        <div class="prop-name">${sp.name} ${hs}${prop.mortgaged?' <span style="color:#ff453a;font-size:11px">ЗАЛОГ</span>':''}${ownsAll&&!prop.mortgaged?' <span style="color:#30d158;font-size:11px">★</span>':''}</div>
        <div class="prop-detail">${sp.price}₽${sp.houseCost&&ownsAll?` · дом ${sp.houseCost}₽`:!ownsAll&&color?' · нужен весь цвет':''}</div>
      </div>
      <div class="prop-actions">
        ${canBuild?`<button onclick="buildHouse(${id})">🏗️ ${sp.houseCost}₽</button>`:''}
        ${canMort ?`<button onclick="mortgageProp(${id})">📑 ${Math.floor(sp.price/2)}₽</button>`:''}
      </div>
    </div>`;
  }).join('');
}

function showWinner() {
  const last = state.log[state.log.length-1]||'';
  document.getElementById('winText').textContent = last;
  document.getElementById('winScreen').style.display = 'flex';
}
