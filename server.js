const http = require("http");
const WebSocket = require("ws");

const PORT = process.env.PORT || 8080;
const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("Servidor de Cartas Online activo.");
});

const wss = new WebSocket.Server({ server });
const salas = new Map();

function generarCodigo() {
  const letras = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let codigo = "";
  do {
    codigo = "";
    for (let i = 0; i < 4; i++) {
      codigo += letras[Math.floor(Math.random() * letras.length)];
    }
  } while (salas.has(codigo));
  return codigo;
}

function enviar(ws, obj) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(obj));
  }
}

wss.on("connection", (ws) => {
  ws.codigoSala = null;
  ws.rol = 0;

  ws.on("message", (raw) => {
    let data;
    try { data = JSON.parse(raw.toString()); } catch (e) { return; }

    if (data.tipo === "CREAR_SALA") {
      const codigo = generarCodigo();
      salas.set(codigo, { host: ws, guest: null });
      ws.codigoSala = codigo;
      ws.rol = 1;
      enviar(ws, { tipo: "SALA_CREADA", codigo });
    } else if (data.tipo === "UNIRSE_SALA") {
      const codigo = (data.codigo || "").toUpperCase().trim();
      const sala = salas.get(codigo);
      if (!sala) return enviar(ws, { tipo: "ERROR", mensaje: "Sala no existe" });
      if (sala.guest) return enviar(ws, { tipo: "ERROR", mensaje: "Sala llena" });
      sala.guest = ws;
      ws.codigoSala = codigo;
      ws.rol = 2;
      enviar(sala.host, { tipo: "PARTIDA_LISTA", rol: 1, codigo });
      enviar(sala.guest, { tipo: "PARTIDA_LISTA", rol: 2, codigo });
    } else if (ws.codigoSala && salas.has(ws.codigoSala)) {
      const sala = salas.get(ws.codigoSala);
      const destino = ws.rol === 1 ? sala.guest : sala.host;
      enviar(destino, data);
    }
  });

  ws.on("close", () => {
    if (ws.codigoSala && salas.has(ws.codigoSala)) {
      const sala = salas.get(ws.codigoSala);
      const otro = ws.rol === 1 ? sala.guest : sala.host;
      enviar(otro, { tipo: "RIVAL_DESCONECTADO" });
      salas.delete(ws.codigoSala);
    }
  });
});

server.listen(PORT, () => console.log("Escuchando en puerto", PORT));
