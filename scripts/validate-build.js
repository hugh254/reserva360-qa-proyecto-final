const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { startFullStack } = require("../tests/helpers/service-runner");

const ROOT = path.join(__dirname, "..");

const JS_FILES_TO_CHECK = [
  "src/dev.js",
  "src/gateway.js",
  "src/inventory.js",
  "src/booking.js",
  "public/app.js"
];

const STATIC_ASSETS_REQUIRED = [
  "public/index.html",
  "public/styles.css",
  "public/app.js"
];

async function main() {
  const majorNode = Number(process.versions.node.split(".")[0]);
  if (majorNode < 20) {
    throw new Error(`Node.js >= 20 es obligatorio. Versión actual: ${process.version}`);
  }
  console.log(`[build] Runtime verificado: Node.js ${process.version}`);

  for (const relPath of JS_FILES_TO_CHECK) {
    const absPath = path.join(ROOT, relPath);
    if (!fs.existsSync(absPath)) {
      throw new Error(`Archivo fuente faltante: ${relPath}`);
    }
    execFileSync(process.execPath, ["--check", absPath], { stdio: "inherit" });
    console.log(`[build] Sintaxis OK: ${relPath}`);
  }

  for (const asset of STATIC_ASSETS_REQUIRED) {
    const absPath = path.join(ROOT, asset);
    const stat = fs.existsSync(absPath) ? fs.statSync(absPath) : null;
    if (!stat || stat.size === 0) {
      throw new Error(`Recurso estático inválido o vacío: ${asset}`);
    }
  }
  console.log("[build] Activos estáticos UI verificados.");

  const stack = await startFullStack();
  try {
    const gwRes = await fetch(`${stack.gateway.baseUrl}/api/health`);
    const invRes = await fetch(`${stack.inventory.baseUrl}/health`);
    const bkRes = await fetch(`${stack.booking.baseUrl}/health`);
    if (!gwRes.ok || !invRes.ok || !bkRes.ok) {
      throw new Error("Fallo en healthcheck inicial durante validación de build");
    }
    console.log("[build] Arranque y healthchecks de los 3 servicios verificados (UP).");
  } finally {
    await stack.stopAll();
  }
}

main().catch(err => {
  console.error(`[build] FAILED: ${err.message}`);
  process.exit(1);
});
