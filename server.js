const http = require('http');
const { WebSocketServer } = require('ws');

const server = http.createServer((req, res) => {
  res.writeHead(200, {'Content-Type': 'text/plain'});
  res.end('Tank Blitz relay server running');
});

const wss = new WebSocketServer({ server });

// rooms: Map<roomCode, Set<WebSocket>>
const rooms = new Map();

wss.on('connection', (ws) => {
  let myRoom = null;

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    // First message must be {type:'join', room:'XXXX'}
    if (msg.type === 'join') {
      myRoom = String(msg.room).toUpperCase().slice(0, 8);
      if (!rooms.has(myRoom)) rooms.set(myRoom, new Set());
      rooms.get(myRoom).add(ws);
      ws.send(JSON.stringify({ type: 'joined', room: myRoom, size: rooms.get(myRoom).size }));
      return;
    }

    // Broadcast all other messages to everyone else in the room
    if (myRoom && rooms.has(myRoom)) {
      const data = raw.toString();
      rooms.get(myRoom).forEach(client => {
        if (client !== ws && client.readyState === 1) {
          client.send(data);
        }
      });
    }
  });

  ws.on('close', () => {
    if (myRoom && rooms.has(myRoom)) {
      rooms.get(myRoom).delete(ws);
      if (rooms.get(myRoom).size === 0) rooms.delete(myRoom);
    }
  });

  ws.on('error', () => ws.terminate());
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Relay listening on port ${PORT}`));
