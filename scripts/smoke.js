'use strict';
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { readdirSync } = require('node:fs');
const WebSocket = require('ws');
const { createServer } = require('../server');

async function check() {
  const target = process.argv[2];
  const origin = target ? new URL(target).origin : 'https://potion-and-blade.hailq.space';
  const server = target ? null : createServer({ publicOrigin: origin });
  if (server) await once(server.listen(0, '127.0.0.1'), 'listening');
  const base = target ? origin : 'http://127.0.0.1:' + server.address().port;
  const clients = [];
  const timeout = AbortSignal.timeout(30000);
  async function enter(message) {
    const client = new WebSocket(base.replace(/^http/, 'ws') + '/duel', { origin });
    clients.push(client);
    await once(client, 'open', { signal: timeout });
    const joined = once(client, 'message', { signal: timeout });
    client.send(JSON.stringify(message));
    const reply = JSON.parse((await joined)[0]);
    assert.equal(reply.type, 'joined', reply.message);
    return reply;
  }
  try {
    const files = ['', 'online.html', 'style.css', 'game.js', 'rules.js', 'online-client.js',
      'combat-effects.js', ...readdirSync(__dirname + '/../assets').filter(f => f.endsWith('.png')).map(f => 'assets/' + f)];
    for (const file of files) {
      const response = await fetch(base + '/' + file, { signal: timeout, redirect: 'error' });
      assert.equal(response.status, 200, file);
      assert.ok((await response.arrayBuffer()).byteLength, file);
    }
    const host = await enter({ type: 'create', name: 'Launch A' });
    const guest = await enter({ type: 'join', name: 'Launch B', code: host.code });
    assert.equal(guest.seat, 1);
    await Promise.all(clients.map(async client => {
      client.send(JSON.stringify({ type: 'ready' }));
      while (true) {
        const state = JSON.parse((await once(client, 'message', { signal: timeout }))[0]);
        if (state.phase === 'playing' && state.snapshot) break;
      }
    }));
    console.log(base, files.length, 'files served and both players received live game state');
  } finally {
    clients.forEach(client => client.terminate());
    server?.close();
  }
}
check().catch(error => { console.error(error); process.exit(1); });
