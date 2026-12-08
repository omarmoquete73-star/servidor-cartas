
const http = require("http");
const url = require("url");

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
  const parsed = url.parse(req.url, true);

  const responder = (obj) => {
    const bodyStr = JSON.stringify(obj);
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Content-Length": Buffer.byteLength(bodyStr)
    });
    res.end(bodyStr);
  };

  const procesarData = (data) => {
    if (!data || !data.tipo) {
      const txt = "Servidor HTTP de Cartas activo.";
      res.writeHead(200, { "Content-Type": "text/plain", "Content-Length": Buffer.byteLength(txt) });
      return res.end(txt);
    }

    if (data.tipo === "CREAR_SALA") {
      const codigo = generarCodigo();
      salas.set(codigo, { cola1: [], cola2: [], lleno: false, t: Date.now() });
      console.log("SALA_CREADA:", codigo);
      return responder({ tipo: "SALA_CREADA", codigo, rol: 1 });
    }

    if (data.tipo === "UNIRSE_SALA") {
      const codigo = (data.codigo || "").toUpperCase().trim();
      const s = salas.get(codigo);
      if (!s) return responder({ tipo: "ERROR", mensaje: "Sala no existe" });
      if (s.lleno) return responder({ tipo: "ERROR", mensaje: "Sala llena" });
      s.lleno = true;
      s.cola1.push({ tipo: "PARTIDA_LISTA", rol: 1, codigo });
      console.log("PARTIDA_LISTA:", codigo);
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

    return responder({ tipo: "OK" });
  };

  if (req.method === "GET") {
    let data = {};
    if (parsed.query && parsed.query.d) {
      try { data = JSON.parse(parsed.query.d); } catch (e) {}
    }
    return procesarData(data);
  }

  let body = "";
  req.on("data", chunk => body += chunk.toString());
  req.on("end", () => {
    let data = {};
    try { data = JSON.parse(body); } catch (e) {}
    return procesarData(data);
  });
});

server.listen(PORT, () => console.log("HTTP Cartas en puerto", PORT));
