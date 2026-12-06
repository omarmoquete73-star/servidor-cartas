const http = require("http");

const PORT = process.env.PORT || 8080;
const salas = new Map();

function generarCodigo() {
  const letras = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let c = "";
  do {
    c = "";
    for (let i = 0; i < 4; i++) c += letras[Math.floor(Math.random() * letras.length)];
  } while (salas.has(c));
  return c;
}

const server = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  if (req.method !== "POST") {
    res.writeHead(200, { "Content-Type": "text/plain" });
    return res.end("Servidor HTTP de Cartas activo.");
  }
  let body = "";
  req.on("data", chunk => body += chunk.toString());
  req.on("end", () => {
    let data = {};
    try { data = JSON.parse(body); } catch (e) {}
    const responder = (obj) => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(obj));
    };

    if (data.tipo === "CREAR_SALA") {
      const codigo = generarCodigo();
      salas.set(codigo, { cola1: [], cola2: [], lleno: false, t: Date.now() });
      return responder({ tipo: "SALA_CREADA", codigo, rol: 1 });
    }
    if (data.tipo === "UNIRSE_SALA") {
      const codigo = (data.codigo || "").toUpperCase().trim();
      const s = salas.get(codigo);
      if (!s) return responder({ tipo: "ERROR", mensaje: "Sala no existe" });
      if (s.lleno) return responder({ tipo: "ERROR", mensaje: "Sala llena" });
      s.lleno = true;
      s.cola1.push({ tipo: "PARTIDA_LISTA", rol: 1, codigo });
      return responder({ tipo: "PARTIDA_LISTA", rol: 2, codigo });
    }
    if (data.tipo === "POLL") {
      const s = salas.get(data.codigo);
      if (!s) return responder({ tipo: "ERROR", mensaje: "Sala cerrada" });
      s.t = Date.now();
      const cola = data.rol === 1 ? s.cola1 : s.cola2;
      const msgs = cola.splice(0, cola.length);
      return responder({ tipo: "POLL_OK", msgs });
    }
    if (data.tipo === "ENVIAR") {
      const s = salas.get(data.codigo);
      if (!s) return responder({ tipo: "ERROR", mensaje: "Sala cerrada" });
      const destino = data.rol === 1 ? s.cola2 : s.cola1;
      destino.push(data.payload);
      return responder({ tipo: "ENVIADO_OK" });
    }
    responder({ tipo: "OK" });
  });
});

server.listen(PORT, () => console.log("HTTP Cartas en puerto", PORT));
