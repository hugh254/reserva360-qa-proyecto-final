const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const { startFullStack } = require("../tests/helpers/service-runner");

const ALLOWED = ["smoke", "load", "stress", "spike"];

async function runScenario(scenario) {
  const resultsDir = path.join(__dirname, "results");
  fs.mkdirSync(resultsDir, { recursive: true });

  let stack = null;
  let baseUrl = process.env.BASE_URL;

  if (!baseUrl) {
    stack = await startFullStack();
    baseUrl = stack.gateway.baseUrl;
    console.log(`[run-k6] Stack aislado iniciado para '${scenario}' en ${baseUrl}`);
  } else {
    console.log(`[run-k6] Usando BASE_URL externa para '${scenario}': ${baseUrl}`);
  }

  try {
    const args = [
      "run",
      "-e",
      `SCENARIO=${scenario}`,
      "-e",
      `BASE_URL=${baseUrl}`
    ];

    if (process.env.MAX_QUERY_P95_MS) {
      args.push("-e", `MAX_QUERY_P95_MS=${process.env.MAX_QUERY_P95_MS}`);
    }
    if (process.env.MAX_BOOKING_P95_MS) {
      args.push("-e", `MAX_BOOKING_P95_MS=${process.env.MAX_BOOKING_P95_MS}`);
    }

    args.push(path.join("performance", "reserva360.k6.js"));

    const exitCode = await new Promise((resolve, reject) => {
      const child = spawn("k6", args, {
        cwd: path.join(__dirname, ".."),
        stdio: "inherit",
        env: process.env
      });
      child.on("error", reject);
      child.on("exit", code => resolve(code ?? 1));
    });

    if (exitCode !== 0) {
      throw new Error(`Escenario k6 '${scenario}' finalizó con código ${exitCode} (Quality Gate incumplido)`);
    }
  } finally {
    if (stack) {
      await stack.stopAll();
      console.log(`[run-k6] Stack aislado detenido para '${scenario}'.`);
    }
  }
}

async function main() {
  const requested = (process.argv[2] || "smoke").toLowerCase();
  const scenarios = requested === "all" ? ALLOWED : [requested];

  for (const sc of scenarios) {
    if (!ALLOWED.includes(sc)) {
      console.error(`Escenario inválido: ${sc}. Usa: ${ALLOWED.join(" | ")} | all`);
      process.exit(1);
    }
    await runScenario(sc);
  }
}

main().catch(err => {
  console.error(`[run-k6] ERROR: ${err.message}`);
  process.exit(1);
});
