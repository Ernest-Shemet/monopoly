const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static(path.join(__dirname, 'public')));

// ─── BOARD (бренды по категориям) ───
const BOARD = [
  { id:0,  name:'СТАРТ',        type:'go' },
  { id:1,  name:'Ferrari',      type:'property', color:'#8B4513', price:60,   rent:[2,10,30,90,160,250],    houseCost:50,  mortgage:30  },
  { id:2,  name:'Касса',        type:'community' },
  { id:3,  name:'Lamborghini',  type:'property', color:'#8B4513', price:60,   rent:[4,20,60,180,320,450],   houseCost:50,  mortgage:30  },
  { id:4,  name:'Налог 200₽',   type:'tax', amount:200 },
  { id:5,  name:'Шереметьево',  type:'railroad', price:200, rent:[25,50,100,200], mortgage:100 },
  { id:6,  name:'Zara',         type:'property', color:'#87CEEB', price:100,  rent:[6,30,90,270,400,550],   houseCost:50,  mortgage:50  },
  { id:7,  name:'Шанс',         type:'chance' },
  { id:8,  name:'H&M',          type:'property', color:'#87CEEB', price:100,  rent:[6,30,90,270,400,550],   houseCost:50,  mortgage:50  },
  { id:9,  name:'Uniqlo',       type:'property', color:'#87CEEB', price:120,  rent:[8,40,100,300,450,600],  houseCost:50,  mortgage:60  },
  { id:10, name:'Тюрьма',       type:'jail' },
  { id:11, name:'Samsung',      type:'property', color:'#FF69B4', price:140,  rent:[10,50,150,450,625,750], houseCost:100, mortgage:70  },
  { id:12, name:'Газпром',      type:'utility',  price:150, mortgage:75 },
  { id:13, name:'Apple',        type:'property', color:'#FF69B4', price:140,  rent:[10,50,150,450,625,750], houseCost:100, mortgage:70  },
  { id:14, name:'Sony',         type:'property', color:'#FF69B4', price:160,  rent:[12,60,180,500,700,900], houseCost:100, mortgage:80  },
  { id:15, name:'Домодедово',   type:'railroad', price:200, rent:[25,50,100,200], mortgage:100 },
  { id:16, name:'Valve',        type:'property', color:'#FFA500', price:180,  rent:[14,70,200,550,750,950], houseCost:100, mortgage:90  },
  { id:17, name:'Касса',        type:'community' },
  { id:18, name:'EA Games',     type:'property', color:'#FFA500', price:180,  rent:[14,70,200,550,750,950], houseCost:100, mortgage:90  },
  { id:19, name:'Rockstar',     type:'property', color:'#FFA500', price:200,  rent:[16,80,220,600,800,1000],houseCost:100, mortgage:100 },
  { id:20, name:'Стоянка',      type:'parking' },
  { id:21, name:"McDonald's",   type:'property', color:'#e74c3c', price:220,  rent:[18,90,250,700,875,1050],houseCost:150, mortgage:110 },
  { id:22, name:'Шанс',         type:'chance' },
  { id:23, name:'KFC',          type:'property', color:'#e74c3c', price:220,  rent:[18,90,250,700,875,1050],houseCost:150, mortgage:110 },
  { id:24, name:'Burger King',  type:'property', color:'#e74c3c', price:240,  rent:[20,100,300,750,925,1100],houseCost:150,mortgage:120 },
  { id:25, name:'Внуково',      type:'railroad', price:200, rent:[25,50,100,200], mortgage:100 },
  { id:26, name:'Google',       type:'property', color:'#c8a800', price:260,  rent:[22,110,330,800,975,1150],houseCost:150,mortgage:130 },
  { id:27, name:'Meta',         type:'property', color:'#c8a800', price:260,  rent:[22,110,330,800,975,1150],houseCost:150,mortgage:130 },
  { id:28, name:'РЖД',          type:'utility',  price:150, mortgage:75 },
  { id:29, name:'TikTok',       type:'property', color:'#c8a800', price:280,  rent:[24,120,360,850,1025,1200],houseCost:150,mortgage:140},
  { id:30, name:'В ТЮРЬМУ',     type:'gotojail' },
  { id:31, name:'Сбербанк',     type:'property', color:'#27ae60', price:300,  rent:[26,130,390,900,1100,1275],houseCost:200,mortgage:150},
  { id:32, name:'Тинькофф',     type:'property', color:'#27ae60', price:300,  rent:[26,130,390,900,1100,1275],houseCost:200,mortgage:150},
  { id:33, name:'Касса',        type:'community' },
  { id:34, name:'ВТБ',          type:'property', color:'#27ae60', price:320,  rent:[28,150,450,1000,1200,1400],houseCost:200,mortgage:160},
  { id:35, name:'Пулково',      type:'railroad', price:200, rent:[25,50,100,200], mortgage:100 },
  { id:36, name:'Шанс',         type:'chance' },
  { id:37, name:'Hilton',       type:'property', color:'#0a84ff', price:350,  rent:[35,175,500,1100,1300,1500],houseCost:200,mortgage:175},
  { id:38, name:'Налог 100₽',   type:'tax', amount:100 },
  { id:39, name:'Ritz',         type:'property', color:'#0a84ff', price:400,  rent:[50,200,600,1400,1700,2000],houseCost:200,mortgage:200},
];

const COLOR_GROUPS = {
  '#8B4513':[1,3], '#87CEEB':[6,8,9], '#FF69B4':[11,13,14],
  '#FFA500':[16,18,19], '#e74c3c':[21,23,24], '#c8a800':[26,27,29],
  '#27ae60':[31,32,34], '#0a84ff':[37,39],
};

const CHANCE_CARDS = [
  { text:'Идите на СТАРТ! Получите 200₽',               action:'goto',    target:0, collect:200 },
  { text:'Штраф за превышение скорости — 15₽',          action:'pay',     amount:15 },
  { text:'Победа в конкурсе! Получите 10₽',             action:'collect', amount:10 },
  { text:'Банк выплачивает дивиденды — получите 50₽',   action:'collect', amount:50 },
  { text:'Идите в тюрьму! Не проходите СТАРТ',          action:'jail' },
  { text:'Ремонт: 40₽ за дом, 115₽ за отель',           action:'repairs', house:40, hotel:115 },
  { text:'Получите карту выхода из тюрьмы',             action:'jailcard' },
  { text:'Штраф — заплатите 50₽',                       action:'pay',     amount:50 },
  { text:'Ваши акции выросли — получите 100₽',          action:'collect', amount:100 },
  { text:'Медицинские расходы — заплатите 150₽',        action:'pay',     amount:150 },
];
const COMMUNITY_CARDS = [
  { text:'Идите на СТАРТ! Получите 200₽',               action:'goto',    target:0, collect:200 },
  { text:'Банк исправил ошибку — получите 200₽',        action:'collect', amount:200 },
  { text:'Продали акции — получите 50₽',                action:'collect', amount:50 },
  { text:'Услуги врача — заплатите 50₽',                action:'pay',     amount:50 },
  { text:'Страховка пришла — получите 100₽',            action:'collect', amount:100 },
  { text:'Налог на имущество — заплатите 100₽',         action:'pay',     amount:100 },
  { text:'День рождения! Каждый платит вам 10₽',        action:'birthday',amount:10 },
  { text:'Идите в тюрьму!',                             action:'jail' },
  { text:'Получите карту выхода из тюрьмы',             action:'jailcard' },
  { text:'2-й приз в конкурсе красоты — 10₽',          action:'collect', amount:10 },
  { text:'Наследство — получите 100₽',                  action:'collect', amount:100 },
  { text:'Ремонт школы: 150₽/дом, 450₽/отель',         action:'repairs', house:150, hotel:450 },
];

const TURN_SECONDS = 60;
const games = {};
const timers = {}; // roomCode -> intervalId

function createGame(roomCode) {
  return {
    roomCode, players: [], properties: {},
    currentPlayerIndex: 0, phase: 'lobby',
    chanceIndex: 0, communityIndex: 0,
    freeParking: 0, log: [],
    pendingTrades: [], loans: [], tradeIdCounter: 0,
    turnTimeLeft: TURN_SECONDS,
  };
}

function addLog(game, msg) {
  game.log.push(msg);
  if (game.log.length > 50) game.log.shift();
}

function rndDice() { return [Math.ceil(Math.random()*6), Math.ceil(Math.random()*6)]; }

function getGroupOwner(game, color) {
  const ids = COLOR_GROUPS[color];
  if (!ids) return null;
  const owners = ids.map(id => game.properties[id]?.owner).filter(Boolean);
  if (owners.length !== ids.length) return null;
  const first = owners[0];
  return owners.every(o => o === first) ? first : null;
}

function calcRent(game, space, dice) {
  const prop = game.properties[space.id];
  if (!prop) return 0;
  if (space.type === 'utility') {
    const n = [12,28].filter(id => game.properties[id]?.owner === prop.owner).length;
    return dice * (n === 2 ? 10 : 4);
  }
  if (space.type === 'railroad') {
    const n = [5,15,25,35].filter(id => game.properties[id]?.owner === prop.owner).length;
    return space.rent[n-1] || 25;
  }
  const h = prop.houses || 0;
  if (h === 0) return getGroupOwner(game, space.color) === prop.owner ? space.rent[0]*2 : space.rent[0];
  return space.rent[Math.min(h, 5)];
}

function broadcastGame(room, game) {
  io.to(room).emit('gameState', {
    roomCode: game.roomCode, players: game.players, properties: game.properties,
    currentPlayerIndex: game.currentPlayerIndex, phase: game.phase,
    freeParking: game.freeParking, log: game.log,
    pendingTrades: game.pendingTrades || [], loans: game.loans || [],
    turnTimeLeft: game.turnTimeLeft,
  });
}

// ─── TURN TIMER ───
function startTurnTimer(room, game) {
  clearTurnTimer(room);
  game.turnTimeLeft = TURN_SECONDS;
  io.to(room).emit('timerUpdate', { timeLeft: game.turnTimeLeft });

  timers[room] = setInterval(() => {
    game.turnTimeLeft = Math.max(0, game.turnTimeLeft - 1);
    io.to(room).emit('timerUpdate', { timeLeft: game.turnTimeLeft });

    if (game.turnTimeLeft <= 0) {
      clearTurnTimer(room);
      const player = game.players[game.currentPlayerIndex];
      if (player && !player.bankrupt && game.phase === 'playing') {
        if (!player.rolled) addLog(game, `⏰ ${player.name} не успел — ход пропущен!`);
        else                addLog(game, `⏰ ${player.name} превысил время — ход переходит`);
        advanceTurn(game, room);
      }
    }
  }, 1000);
}

function clearTurnTimer(room) {
  if (timers[room]) { clearInterval(timers[room]); delete timers[room]; }
}

function advanceTurn(game, room) {
  const cur = game.players[game.currentPlayerIndex];
  if (cur) { cur.rolled = false; cur.doubles = 0; }
  let next = (game.currentPlayerIndex + 1) % game.players.length;
  let tries = 0;
  while (game.players[next].bankrupt && tries++ < game.players.length) {
    next = (next + 1) % game.players.length;
  }
  game.currentPlayerIndex = next;
  addLog(game, `➡️ Ход: ${game.players[next].name}`);
  broadcastGame(room, game);
  if (game.phase === 'playing') startTurnTimer(room, game);
}

// ─── BANKRUPTCY ───
function checkBankrupt(game, player, creditorId) {
  if (player.money > 0) return;
  player.bankrupt = true;
  player.money = 0;
  addLog(game, `💀 ${player.name} обанкротился!`);

  // transfer properties to creditor or bank
  Object.keys(game.properties).forEach(id => {
    const prop = game.properties[id];
    if (prop.owner !== player.id) return;
    if (creditorId) {
      prop.owner = creditorId;
      prop.houses = 0;
      prop.mortgaged = false;
    } else {
      delete game.properties[id];
    }
  });

  const active = game.players.filter(p => !p.bankrupt);
  if (active.length === 1) {
    game.phase = 'ended';
    addLog(game, `🏆 ${active[0].name} ПОБЕДИЛ!`);
  }
}

// ─── SOCKET ───
io.on('connection', socket => {
  socket.on('createRoom', ({ name }) => {
    const code = Math.random().toString(36).substr(2,5).toUpperCase();
    games[code] = createGame(code);
    socket.join(code);
    games[code].players.push(mkPlayer(socket.id, name, '#e74c3c'));
    socket.data.room = code;
    socket.emit('roomCreated', { roomCode: code });
    broadcastGame(code, games[code]);
  });

  socket.on('joinRoom', ({ name, roomCode }) => {
    const code = roomCode.toUpperCase();
    if (!games[code])                      return socket.emit('error','Комната не найдена');
    if (games[code].phase !== 'lobby')     return socket.emit('error','Игра уже началась');
    if (games[code].players.length >= 6)   return socket.emit('error','Комната заполнена');
    const COLORS = ['#e74c3c','#3498db','#2ecc71','#f39c12','#9b59b6','#1abc9c'];
    const used   = games[code].players.map(p => p.color);
    const color  = COLORS.find(c => !used.includes(c)) || COLORS[0];
    socket.join(code);
    games[code].players.push(mkPlayer(socket.id, name, color));
    socket.data.room = code;
    socket.emit('roomJoined', { roomCode: code });
    broadcastGame(code, games[code]);
  });

  socket.on('startGame', () => {
    const game = games[socket.data.room];
    if (!game || game.players[0].id !== socket.id) return;
    if (game.players.length < 2) return socket.emit('error','Нужно минимум 2 игрока');
    game.phase = 'playing';
    addLog(game, '🎲 Игра началась!');
    broadcastGame(socket.data.room, game);
    startTurnTimer(socket.data.room, game);
  });

  socket.on('rollDice', () => {
    const game = games[socket.data.room];
    if (!game || game.phase !== 'playing') return;
    const player = game.players[game.currentPlayerIndex];
    if (player.id !== socket.id || player.rolled) return;

    const [d1, d2] = rndDice();
    const total = d1 + d2;
    const isDouble = d1 === d2;
    addLog(game, `🎲 ${player.name} бросил ${d1}+${d2}=${total}`);

    if (player.jailed) {
      if (isDouble) {
        player.jailed = false; player.jailTurns = 0;
        addLog(game, `🔓 ${player.name} вышел дублем!`);
      } else {
        player.jailTurns++;
        if (player.jailTurns >= 3) {
          player.money -= 50; player.jailed = false; player.jailTurns = 0;
          addLog(game, `💸 ${player.name} заплатил 50₽, вышел из тюрьмы`);
        } else {
          addLog(game, `🔒 ${player.name} в тюрьме (${player.jailTurns}/3 ходов)`);
          player.rolled = true;
          // эмитим rollResult чтобы клиент показал кубики (но не двигаем фишку)
          io.to(socket.data.room).emit('rollResult', {
            playerId: player.id, d1, d2,
            oldPos: player.position, newPos: player.position, path: [],
          });
          setTimeout(() => broadcastGame(socket.data.room, game), 1500);
          return;
        }
      }
    } else if (isDouble) {
      player.doubles++;
      if (player.doubles >= 3) {
        player.position = 10; player.jailed = true;
        player.jailTurns = 0; player.doubles = 0; player.rolled = true;
        addLog(game, `🚔 3 дубля — ${player.name} в тюрьму!`);
        io.to(socket.data.room).emit('rollResult', { playerId: player.id, d1, d2, oldPos: player.position, newPos: 10, path: [10] });
        const delay = 900 + 180 + 200;
        setTimeout(() => broadcastGame(socket.data.room, game), delay);
        return;
      }
    } else {
      player.doubles = 0;
    }

    const oldPos = player.position;
    const newPos = (oldPos + total) % 40;
    const path   = Array.from({ length: total }, (_, i) => (oldPos + i + 1) % 40);

    io.to(socket.data.room).emit('rollResult', { playerId: player.id, d1, d2, oldPos, newPos, path });

    player.position = newPos;
    // pass GO — exactly once, only when crossing position 0 forward
    if (newPos < oldPos && oldPos !== 30) {
      player.money += 200;
      addLog(game, `✅ ${player.name} прошёл СТАРТ +200₽`);
    }

    player.rolled = true;
    const space = BOARD[player.position];
    addLog(game, `📍 ${player.name} → "${space.name}"`);
    handleLanding(game, player, space, total, socket);

    if (isDouble && !player.jailed) {
      player.rolled = false;
      addLog(game, `🎯 Дубль — ${player.name} бросает снова!`);
    }

    // pause for client animation, then broadcast
    const delay = 900 + total * 180 + 200;
    setTimeout(() => broadcastGame(socket.data.room, game), delay);
  });

  function handleLanding(game, player, space, diceTotal, sock) {
    if (space.type === 'gotojail') {
      player.position = 10; player.jailed = true;
      player.jailTurns = 0; player.doubles = 0;
      addLog(game, `🚔 ${player.name} → тюрьма!`); return;
    }
    if (space.type === 'tax') {
      const amt = Math.min(space.amount, player.money);
      player.money -= amt; game.freeParking += amt;
      addLog(game, `💸 ${player.name} заплатил налог ${space.amount}₽`);
      checkBankrupt(game, player, null); return;
    }
    if (space.type === 'parking') {
      if (game.freeParking > 0) {
        addLog(game, `🅿️ ${player.name} забрал ${game.freeParking}₽ со стоянки!`);
        player.money += game.freeParking; game.freeParking = 0;
      } return;
    }
    if (space.type === 'chance') {
      const card = CHANCE_CARDS[game.chanceIndex++ % CHANCE_CARDS.length];
      addLog(game, `🃏 ШАНС: ${card.text}`);
      applyCard(game, player, card, diceTotal); return;
    }
    if (space.type === 'community') {
      const card = COMMUNITY_CARDS[game.communityIndex++ % COMMUNITY_CARDS.length];
      addLog(game, `📦 КАССА: ${card.text}`);
      applyCard(game, player, card, diceTotal); return;
    }
    if (space.type === 'property' || space.type === 'railroad' || space.type === 'utility') {
      const prop = game.properties[space.id];
      if (!prop) { sock.emit('canBuy', { spaceId: space.id, price: space.price }); return; }
      if (prop.owner === player.id || prop.mortgaged) return;
      const owner = game.players.find(p => p.id === prop.owner);
      if (!owner || owner.bankrupt) return;
      const rent = calcRent(game, space, diceTotal);
      const paid = Math.min(rent, player.money);
      player.money -= paid; owner.money += paid;
      addLog(game, `💰 ${player.name} → рента ${rent}₽ → ${owner.name}`);
      checkBankrupt(game, player, owner.id);
    }
  }

  function applyCard(game, player, card) {
    if (card.action === 'collect') { player.money += card.amount; }
    else if (card.action === 'pay') { player.money -= card.amount; game.freeParking += card.amount; checkBankrupt(game, player, null); }
    else if (card.action === 'jail') { player.position = 10; player.jailed = true; player.jailTurns = 0; }
    else if (card.action === 'goto') {
      if (card.target < player.position) player.money += 200;
      player.position = card.target;
      if (card.collect) player.money += card.collect;
    }
    else if (card.action === 'jailcard') { player.jailCard = true; }
    else if (card.action === 'birthday') {
      game.players.forEach(p => { if (p.id !== player.id && !p.bankrupt) { const a = Math.min(card.amount, p.money); p.money -= a; player.money += a; }});
    }
    else if (card.action === 'repairs') {
      let total = 0;
      Object.values(game.properties).forEach(prop => { if (prop.owner === player.id) total += (prop.houses||0) === 5 ? card.hotel : (prop.houses||0) * card.house; });
      player.money -= Math.min(total, player.money); game.freeParking += total;
      checkBankrupt(game, player, null);
    }
  }

  socket.on('buyProperty', ({ spaceId }) => {
    const game = games[socket.data.room]; if (!game) return;
    const player = game.players[game.currentPlayerIndex];
    if (player.id !== socket.id) return;
    const space = BOARD[spaceId];
    if (!space || game.properties[spaceId]) return;
    if (player.money < space.price) return socket.emit('error','Недостаточно денег');
    player.money -= space.price;
    game.properties[spaceId] = { owner: player.id, houses: 0, mortgaged: false };
    addLog(game, `🏠 ${player.name} купил ${space.name} за ${space.price}₽`);
    io.to(socket.data.room).emit('buildAnim', { spaceId, type: 'buy' });
    broadcastGame(socket.data.room, game);
  });

  socket.on('buildHouse', ({ spaceId }) => {
    const game = games[socket.data.room]; if (!game) return;
    const player = game.players[game.currentPlayerIndex];
    if (player.id !== socket.id) return;
    const space = BOARD[spaceId];
    if (!space || space.type !== 'property') return;
    const prop = game.properties[spaceId];
    if (!prop || prop.owner !== player.id) return;
    if (prop.houses >= 5) return socket.emit('error','Уже максимум');
    if (getGroupOwner(game, space.color) !== player.id) return socket.emit('error','Нужен весь цвет');
    if (player.money < space.houseCost) return socket.emit('error','Недостаточно денег');
    player.money -= space.houseCost; prop.houses++;
    const label = prop.houses === 5 ? 'отель 🏨' : `${prop.houses} дом(а) 🏠`;
    addLog(game, `🏗️ ${player.name} построил ${label} на ${space.name}`);
    io.to(socket.data.room).emit('buildAnim', { spaceId, type: prop.houses === 5 ? 'hotel' : 'house' });
    broadcastGame(socket.data.room, game);
  });

  socket.on('mortgage', ({ spaceId }) => {
    const game = games[socket.data.room]; if (!game) return;
    const player = game.players[game.currentPlayerIndex];
    if (player.id !== socket.id) return;
    const space = BOARD[spaceId];
    const prop  = game.properties[spaceId];
    if (!prop || prop.owner !== player.id || prop.mortgaged) return;
    prop.mortgaged = true;
    const val = Math.floor(space.price / 2);
    player.money += val;
    addLog(game, `📑 ${player.name} заложил ${space.name} за ${val}₽`);
    broadcastGame(socket.data.room, game);
  });

  socket.on('payJail', () => {
    const game = games[socket.data.room]; if (!game) return;
    const player = game.players[game.currentPlayerIndex];
    if (player.id !== socket.id || !player.jailed) return;
    if (player.money < 50) return socket.emit('error','Недостаточно денег');
    player.money -= 50; player.jailed = false; player.jailTurns = 0;
    addLog(game, `🔓 ${player.name} заплатил 50₽ и вышел`);
    broadcastGame(socket.data.room, game);
  });

  socket.on('useJailCard', () => {
    const game = games[socket.data.room]; if (!game) return;
    const player = game.players[game.currentPlayerIndex];
    if (player.id !== socket.id || !player.jailed || !player.jailCard) return;
    player.jailCard = false; player.jailed = false; player.jailTurns = 0;
    addLog(game, `🃏 ${player.name} использовал карту выхода`);
    broadcastGame(socket.data.room, game);
  });

  socket.on('endTurn', () => {
    const game = games[socket.data.room];
    if (!game || game.phase !== 'playing') return;
    const player = game.players[game.currentPlayerIndex];
    if (player.id !== socket.id || !player.rolled) return;
    advanceTurn(game, socket.data.room);
  });

  // ── ТОРГОВЛЯ ──
  socket.on('proposeTrade', ({ toId, offerMoney, offerProps, wantMoney, wantProps }) => {
    const game = games[socket.data.room];
    if (!game || game.phase !== 'playing') return;
    const from = game.players.find(p => p.id === socket.id);
    const to   = game.players.find(p => p.id === toId);
    if (!from || !to || from.bankrupt || to.bankrupt) return;
    offerMoney = Math.max(0, parseInt(offerMoney)||0);
    wantMoney  = Math.max(0, parseInt(wantMoney) ||0);
    offerProps = (offerProps||[]).filter(id => game.properties[id]?.owner === socket.id);
    wantProps  = (wantProps ||[]).filter(id => game.properties[id]?.owner === toId);
    if (offerMoney > from.money) return socket.emit('error','Недостаточно денег');
    if (!offerMoney && !offerProps.length && !wantMoney && !wantProps.length) return socket.emit('error','Пустая сделка');
    const trade = { id: ++game.tradeIdCounter, fromId: socket.id, toId, offerMoney, offerProps, wantMoney, wantProps };
    game.pendingTrades.push(trade);
    addLog(game, `🤝 ${from.name} предлагает сделку ${to.name}`);
    const toSock = [...io.sockets.sockets.values()].find(s => s.id === toId);
    if (toSock) toSock.emit('tradeOffer', { trade, fromName: from.name });
    broadcastGame(socket.data.room, game);
  });

  socket.on('respondTrade', ({ tradeId, accept }) => {
    const game = games[socket.data.room]; if (!game) return;
    const idx = game.pendingTrades.findIndex(t => t.id === tradeId);
    if (idx === -1) return;
    const trade = game.pendingTrades.splice(idx, 1)[0];
    const from = game.players.find(p => p.id === trade.fromId);
    const to   = game.players.find(p => p.id === trade.toId);
    if (!accept) { addLog(game, `❌ ${to.name} отклонил сделку`); broadcastGame(socket.data.room, game); return; }
    if (trade.offerMoney > from.money) return socket.emit('error','У инициатора нет денег');
    if (trade.wantMoney  > to.money)   return socket.emit('error','У вас нет денег');
    from.money -= trade.offerMoney; to.money   += trade.offerMoney;
    to.money   -= trade.wantMoney;  from.money += trade.wantMoney;
    trade.offerProps.forEach(id => { game.properties[id].owner = trade.toId;   game.properties[id].houses = 0; });
    trade.wantProps .forEach(id => { game.properties[id].owner = trade.fromId; game.properties[id].houses = 0; });
    addLog(game, `✅ Сделка ${from.name} ↔ ${to.name} завершена`);
    broadcastGame(socket.data.room, game);
  });

  socket.on('cancelTrade', ({ tradeId }) => {
    const game = games[socket.data.room]; if (!game) return;
    const idx = game.pendingTrades.findIndex(t => t.id === tradeId && t.fromId === socket.id);
    if (idx !== -1) { game.pendingTrades.splice(idx, 1); broadcastGame(socket.data.room, game); }
  });

  // ── ДЕНЬГИ / ДОЛГИ ──
  socket.on('sendMoney', ({ toId, amount, isLoan }) => {
    const game = games[socket.data.room];
    if (!game || game.phase !== 'playing') return;
    const from = game.players.find(p => p.id === socket.id);
    const to   = game.players.find(p => p.id === toId);
    if (!from || !to || from.bankrupt || to.bankrupt) return;
    amount = Math.max(1, parseInt(amount)||0);
    if (amount > from.money) return socket.emit('error','Недостаточно денег');
    from.money -= amount; to.money += amount;
    if (isLoan) {
      game.loans.push({ fromId: toId, toId: socket.id, amount });
      addLog(game, `💸 ${from.name} дал в долг ${amount}₽ → ${to.name}`);
    } else {
      addLog(game, `💰 ${from.name} перевёл ${amount}₽ → ${to.name}`);
    }
    broadcastGame(socket.data.room, game);
  });

  socket.on('repayLoan', ({ loanIdx }) => {
    const game = games[socket.data.room]; if (!game) return;
    const loan = game.loans[loanIdx]; if (!loan) return;
    const borrower = game.players.find(p => p.id === loan.toId);
    const lender   = game.players.find(p => p.id === loan.fromId);
    if (!borrower || borrower.id !== socket.id) return;
    if (borrower.money < loan.amount) return socket.emit('error','Недостаточно денег');
    borrower.money -= loan.amount; lender.money += loan.amount;
    game.loans.splice(loanIdx, 1);
    addLog(game, `🔄 ${borrower.name} вернул ${loan.amount}₽ → ${lender.name}`);
    broadcastGame(socket.data.room, game);
  });

  // ── ЧАТ ──
  socket.on('chatMessage', ({ text }) => {
    const room = socket.data.room; if (!room || !games[room]) return;
    const player = games[room].players.find(p => p.id === socket.id); if (!player) return;
    const safe = String(text).slice(0, 100).replace(/</g, '&lt;');
    io.to(room).emit('chatMessage', { name: player.name, text: safe, color: player.color });
  });

  socket.on('disconnect', () => {
    const room = socket.data.room;
    if (!room || !games[room]) return;
    const game = games[room];
    const idx  = game.players.findIndex(p => p.id === socket.id);
    if (idx !== -1) {
      addLog(game, `👋 ${game.players[idx].name} отключился`);
      game.players[idx].bankrupt = true;
      const active = game.players.filter(p => !p.bankrupt);
      if (active.length === 1 && game.phase === 'playing') {
        game.phase = 'ended';
        clearTurnTimer(room);
        addLog(game, `🏆 ${active[0].name} ПОБЕДИЛ!`);
      }
    }
    broadcastGame(room, game);
  });
});

function mkPlayer(id, name, color) {
  return { id, name, money: 1500, position: 0, jailed: false, jailTurns: 0, jailCard: false, color, bankrupt: false, rolled: false, doubles: 0 };
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🎲 Монополия (брендовая edition)!`);
  console.log(`📍 http://localhost:${PORT}`);
  console.log(`🌐 Для друзей: http://[IP]:${PORT}\n`);
});
