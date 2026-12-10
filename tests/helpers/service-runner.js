const { spawn } = require("child_process");
const net = require("net");
const path = require("path");

const SRC_DIR = path.join(__dirname, "..", "..", "src");

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, () => {
      const { port } = server.address();
      server.close(err => (err ? reject(err) : resolve(port)));
    });
  });
}

async function waitForHealth(url, { timeoutMs = 10000, intervalMs = 80 } = {}) {
  const deadline = Date.now() + timeoutMs;
  let lastError = null;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        const body = await res.json();
        if (body && body.status === "UP") return body;
      }
    } catch (err) {
      lastError = err;
    }
    await new Promise(resolve => setTimeout(resolve, intervalMs));
  }
  throw new Error(`Healthcheck timeout en ${url}: ${lastError ? lastError.message : "sin respuesta UP"}`);
}

function stopChildProcess(child) {
  return new Promise(resolve => {
    if (!child || child.exitCode !== null || child.killed) {
      return resolve();
    }
    const timer = setTimeout(() => {
      try {
        child.kill("SIGKILL");
      } catch (_err) {}
      resolve();
    }, 1500);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
    try {
      child.kill("SIGTERM");
    } catch (_err) {
      clearTimeout(timer);
      resolve();
    }
  });
}

async function startNodeService({ scriptFile, port, healthPath = "/health", env = {} }) {
  const logs = [];
  const child = spawn(process.execPath, [path.join(SRC_DIR, scriptFile)], {
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"]
  });

  child.stdout.on("data", chunk => logs.push(chunk.toString()));
  child.stderr.on("data", chunk => logs.push(chunk.toString()));

  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await waitForHealth(`${baseUrl}${healthPath}`);
  } catch (error) {
    await stopChildProcess(child);
    throw new Error(`Fallo al iniciar ${scriptFile} en puerto ${port}. Logs:\n${logs.join("")}\n${error.message}`);
  }

  return {
    port,
    baseUrl,
    process: child,
    getLogs: () => logs.join(""),
    stop: () => stopChildProcess(child)
  };
}

async function startInventory({ port } = {}) {
  const resolvedPort = port || (await getFreePort());
  return startNodeService({
    scriptFile: "inventory.js",
    port: resolvedPort,
    healthPath: "/health",
    env: { INVENTORY_PORT: String(resolvedPort) }
  });
}

async function startBooking({ port, inventoryUrl } = {}) {
  if (!inventoryUrl) throw new Error("startBooking requiere inventoryUrl");
  const resolvedPort = port || (await getFreePort());
  const svc = await startNodeService({
    scriptFile: "booking.js",
    port: resolvedPort,
    healthPath: "/health",
    env: {
      BOOKING_PORT: String(resolvedPort),
      INVENTORY_URL: inventoryUrl
    }
  });
  return { ...svc, inventoryUrl };
}

async function startGateway({ port, inventoryUrl, bookingUrl } = {}) {
  if (!inventoryUrl || !bookingUrl) {
    throw new Error("startGateway requiere inventoryUrl y bookingUrl");
  }
  const resolvedPort = port || (await getFreePort());
  const svc = await startNodeService({
    scriptFile: "gateway.js",
    port: resolvedPort,
    healthPath: "/api/health",
    env: {
      PORT: String(resolvedPort),
      INVENTORY_URL: inventoryUrl,
      BOOKING_URL: bookingUrl
    }
  });
  return { ...svc, inventoryUrl, bookingUrl };
}

async function startFullStack() {
  const inventory = await startInventory();
  const booking = await startBooking({ inventoryUrl: inventory.baseUrl });
  const gateway = await startGateway({
    inventoryUrl: inventory.baseUrl,
    bookingUrl: booking.baseUrl
  });

  return {
    inventory,
    booking,
    gateway,
    async stopAll() {
      await gateway.stop();
      await booking.stop();
      await inventory.stop();
    }
  };
}

module.exports = {
  getFreePort,
  waitForHealth,
  startInventory,
  startBooking,
  startGateway,
  startFullStack
};
