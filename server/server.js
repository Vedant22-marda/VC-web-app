const WebSocket = require('ws');
const wss = new WebSocket.Server({ port: 8080 });

const rooms = {};

wss.on('connection', ws => {
  ws.on('message', msg => {
    const data = JSON.parse(msg);
    const { type, roomId } = data;

    if (type === 'join') {
      if (!rooms[roomId]) rooms[roomId] = [];
      rooms[roomId].push(ws);

      ws.roomId = roomId;

      if (rooms[roomId].length === 2) {
        rooms[roomId].forEach(client => {
          if (client !== ws) {
            client.send(JSON.stringify({ type: 'ready' }));
          }
        });
      }
    }

    if (['offer','answer','ice','chat'].includes(type)) {
      rooms[roomId].forEach(client => {
        if (client !== ws) client.send(msg.toString());
      });
    }
  });

  ws.on('close', () => {
    const roomId = ws.roomId;
    if (roomId && rooms[roomId]) {
      rooms[roomId] = rooms[roomId].filter(c => c !== ws);
    }
  });
});

console.log("Signaling server running on ws://localhost:8080");
