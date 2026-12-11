'use strict';

const http = require('node:http');
const { createReadStream } = require('node:fs');
const { basename, extname, join } = require('node:path');
const { randomBytes } = require('node:crypto');
const { WebSocket, WebSocketServer } = require('ws');
const { OnlineDuel, FIGHTER_IDS, ACTIONS } = require('./online-duel');
const { DUEL_ARENAS, normalizePlayerName } = require('./rules');

const COUNTDOWN = 3000;
const REJOIN_WINDOW = 20000;
const ROOM_IDLE_LIMIT = 30 * 60 * 1000;
const MAX_ROOMS = 200;
const WEB_FILES = new Set(['index.html', 'style.css', 'game.js', 'rules.js', 'combat-effects.js', 'online.html', 'online-client.js']);
const MEDIA_TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png' };

function send(socket, message) {
  if (socket?.readyState === WebSocket.OPEN && socket.bufferedAmount < 64 * 1024) socket.send(JSON.stringify(message));
}

function staticFiles(request, response) {
  const pathname = request.url.split('?')[0];
  const path = pathname === '/' ? 'index.html' : pathname.slice(1);
  const asset = /^assets\/[a-z]+\.png$/.test(path);
  if (!['GET', 'HEAD'].includes(request.method) || (!asset && !WEB_FILES.has(path))) {
    response.writeHead(404).end('Not found');
    return;
  }
  const file = createReadStream(join(__dirname, path));
  file.once('error', () => {
    if (!response.headersSent) response.writeHead(404);
    response.end();
  });
  file.once('open', () => {
    response.writeHead(200, { 'Content-Type': MEDIA_TYPES[extname(basename(path))], 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-cache' });
    if (request.method === 'HEAD') {
      file.destroy();
      response.end();
    } else {
      file.pipe(response);
    }
  });
}

function createServer({ publicOrigin } = {}) {
  const rooms = new Map();
  const server = http.createServer(staticFiles);
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 2048 });

  server.on('upgrade', (request, socket, head) => {
    const allowedOrigin = publicOrigin ?? `http://${request.headers.host}`;
    if (request.url !== '/duel' || request.headers.origin !== allowedOrigin ||
        sockets.clients.size >= MAX_ROOMS * 2 + 24) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      return;
    }
    sockets.handleUpgrade(request, socket, head, connection => sockets.emit('connection', connection));
  });

  function publish(room, now = Date.now()) {
    room.publishedAt = now;
    const players = room.seats.map(seat => seat && {
      connected: Boolean(seat.socket), ready: seat.ready, character: seat.character,
    });
    const disconnected = room.seats.filter(seat => seat && !seat.socket && seat.rejoinBy !== null);
    const reconnectIn = disconnected.length
      ? Math.max(0, Math.min(...disconnected.map(seat => seat.rejoinBy)) - now)
      : 0;
    for (const [index, seat] of room.seats.entries()) {
      if (!seat?.socket) continue;
      const snapshot = room.duel?.snapshot(index) ?? null;
      send(seat.socket, {
        type: 'state', phase: room.phase, players, ownCharacter: seat.character, inputAck: seat.inputAck,
        countdown: room.phase === 'countdown' ? Math.max(0, room.startsAt - now) : 0,
        reconnectIn, snapshot, result: room.result, round: room.round,
        arena: room.arena, matchArena: room.matchArena, score: room.score,
        arenaHost: index === room.host, names: room.names,
      });
    }
  }

  function beginCountdown(room, now) {
    room.duel = new OnlineDuel(room.seats.map(seat => seat.character));
    room.phase = 'countdown';
    room.matchArena = room.arena;
    room.round++;
    room.startsAt = now + COUNTDOWN;
    room.result = null;
    room.seats.forEach(seat => { seat.ready = false; seat.inputAck = 0; });
  }

  function finish(room, result) {
    if (room.phase !== 'playing') return;
    room.phase = 'finished';
    room.result = result;
    if (result.winner !== null) room.score[result.winner]++;
  }

  function attach(socket, message) {
    let room;
    let seatIndex;
    const name = normalizePlayerName(message.name);
    if (message.type === 'create') {
      if (!name) {
        send(socket, { type: 'error', message: 'Enter a username with 1 to 24 characters.' });
        return;
      }
      if (rooms.size >= MAX_ROOMS) {
        send(socket, { type: 'error', message: 'Rooms are full right now. Try again shortly.' });
        return;
      }
      const code = randomBytes(9).toString('base64url');
      room = {
        code, seats: [null, null], phase: 'lobby', result: null, duel: null, activityAt: Date.now(),
        arena: 'robot', matchArena: 'robot', host: 0, names: [null, null], round: 0,
        score: [0, 0],
      };
      rooms.set(code, room);
      seatIndex = 0;
    } else {
      room = rooms.get(message.code);
      if (!room) {
        send(socket, { type: 'error', message: 'This room could not be found.' });
        return;
      }
      seatIndex = typeof message.token === 'string' ? room.seats.findIndex(seat => seat?.token === message.token) : -1;
      if (seatIndex === -1 && room.phase === 'lobby') seatIndex = room.seats.indexOf(null);
      if (seatIndex === -1) {
        send(socket, { type: 'error', message: 'Both seats are taken or the duel already started.' });
        return;
      }
    }

    if (!room.seats[seatIndex] && !name) {
      send(socket, { type: 'error', message: 'Enter a username with 1 to 24 characters.' });
      return;
    }
    const seat = room.seats[seatIndex] ?? {
      name, token: randomBytes(24).toString('base64url'), socket: null, ready: false, character: 'storm-knight', inputAck: 0,
    };
    if (seat.socket) seat.socket.close(4001, 'Player reconnected');
    room.seats[seatIndex] = seat;
    room.names[seatIndex] = seat.name;
    if (room.host < 0) room.host = seatIndex;
    socket.room = room;
    socket.seatIndex = seatIndex;
    seat.socket = socket;
    seat.rejoinBy = null;
    room.activityAt = Date.now();
    send(socket, { type: 'joined', code: room.code, token: seat.token, seat: seatIndex });
    publish(room);
  }

  function removeSeat(room, index) {
    room.seats[index] = null;
    if (room.phase === 'lobby') room.names[index] = null;
    if (room.host === index) room.host = room.seats.findIndex(Boolean);
  }

  function detach(socket, leave) {
    const room = socket.room;
    const seat = room?.seats[socket.seatIndex];
    if (!seat || seat.socket !== socket) return;
    socket.room = null;
    seat.socket = null;
    const now = Date.now();
    room.activityAt = now;
    // An intentional leave keeps the seat reserved until the room expires.
    seat.rejoinBy = leave ? null : now + REJOIN_WINDOW;
    if (room.phase === 'countdown') {
      room.phase = 'lobby';
      room.duel = null;
      room.seats.forEach(entry => { if (entry) entry.ready = false; });
    }
    if (leave) {
      room.seats.forEach(entry => { if (entry) entry.ready = false; });
      if (room.phase === 'playing') {
        finish(room, { winner: room.seats[1 - socket.seatIndex]?.socket ? 1 - socket.seatIndex : null, reason: 'left' });
      }
    }
    if (room.seats.every(entry => !entry)) rooms.delete(room.code);
    else publish(room, now);
  }

  function expireSeats(room, now) {
    let changed = false;
    for (const [index, seat] of room.seats.entries()) {
      if (!seat || seat.socket || seat.rejoinBy === null || seat.rejoinBy > now) continue;
      if (room.phase === 'playing') {
        const other = room.seats[1 - index];
        finish(room, { winner: other?.socket ? 1 - index : null, reason: 'left' });
      }
      removeSeat(room, index);
      changed = true;
    }
    if (room.seats.every(seat => !seat)) rooms.delete(room.code);
    return changed;
  }

  sockets.on('connection', socket => {
    socket.on('error', () => socket.terminate());
    socket.on('close', () => detach(socket, false));
    socket.alive = true;
    socket.on('pong', () => { socket.alive = true; });
    socket.on('message', data => {
      let message;
      try {
        message = JSON.parse(data.toString());
      } catch {
        return;
      }
      if (!message || typeof message.type !== 'string') return;
      if (!socket.room) {
        if (message.type === 'create' || (message.type === 'join' && typeof message.code === 'string')) attach(socket, message);
        return;
      }

      const room = socket.room;
      const index = socket.seatIndex;
      const seat = room.seats[index];
      if (!seat || seat.socket !== socket) return;
      const now = Date.now();
      room.activityAt = now;
      if (message.type === 'leave') {
        detach(socket, true);
        return;
      }
      if (message.type === 'input' && room.phase === 'playing' && room.seats.every(entry => entry?.socket)) {
        if (!ACTIONS.has(message.action) || !Number.isSafeInteger(message.seq) || message.seq <= seat.inputAck) return;
        seat.inputAck = message.seq;
        if (room.duel.input(index, message.action)) {
          if (room.duel.result) finish(room, room.duel.result);
          publish(room, now);
        }
        return;
      }
      if (!['lobby', 'finished'].includes(room.phase)) return;
      if (message.type === 'arena' && typeof message.arena === 'string' &&
          Object.hasOwn(DUEL_ARENAS, message.arena) && index === room.host) {
        if (room.arena === message.arena) return;
        room.arena = message.arena;
        room.seats.forEach(player => { if (player) player.ready = false; });
      } else if (message.type === 'select' && FIGHTER_IDS.has(message.character)) {
        seat.character = message.character;
        seat.ready = false;
      } else if (message.type === 'ready') {
        seat.ready = !seat.ready;
        if (room.seats.every(entry => entry?.socket && entry.ready)) beginCountdown(room, now);
      } else {
        return;
      }
      publish(room, now);
    });
  });

  let lastTick = performance.now();
  const tick = setInterval(() => {
    const clock = performance.now();
    const delta = Math.min(100, clock - lastTick);
    lastTick = clock;
    const now = Date.now();
    for (const room of rooms.values()) {
      if (now - room.activityAt >= ROOM_IDLE_LIMIT) {
        rooms.delete(room.code);
        room.seats.forEach(seat => {
          send(seat?.socket, { type: 'expired' });
          seat?.socket?.close(4000, 'Room expired');
        });
        continue;
      }
      const expired = expireSeats(room, now);
      if (!rooms.has(room.code)) continue;
      const previousPhase = room.phase;
      const connected = room.seats.every(seat => seat?.socket);
      if (room.phase === 'countdown' && connected && now >= room.startsAt) room.phase = 'playing';
      if (room.phase === 'playing' && connected) {
        room.duel.advance(delta);
        if (room.duel.result) finish(room, room.duel.result);
      }
      if (expired || room.phase !== previousPhase || (now - (room.publishedAt ?? 0) >= 100 && (['countdown', 'playing'].includes(room.phase) || room.seats.some(seat => seat && !seat.socket && seat.rejoinBy !== null)))) {
        publish(room, now);
      }
    }
  }, 33);
  const heartbeat = setInterval(() => {
    for (const socket of sockets.clients) {
      if (!socket.alive) {
        socket.terminate();
        continue;
      }
      socket.alive = false;
      socket.ping();
    }
  }, 10000);
  server.on('close', () => {
    clearInterval(tick);
    clearInterval(heartbeat);
    sockets.close();
  });
  return server;
}

if (require.main === module) {
  const host = process.env.HOST || '127.0.0.1';
  const port = Number(process.env.PORT || 8080);
  createServer({ publicOrigin: process.env.PUBLIC_ORIGIN }).listen(port, host, () => {
    console.log(`Potion & Blade is listening on http://${host}:${port}`);
  });
}

module.exports = { createServer };
