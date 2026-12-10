import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { Verifier } from "@pact-foundation/pact";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startInventory } from "../helpers/service-runner.js";

const PACT_FILE = path.resolve(__dirname, "..", "..", "pacts", "booking-api-inventory-api.json");

describe("Provider Contract Verification: Inventory API (Proveedor)", () => {
  let inventory;

  beforeAll(async () => {
    inventory = await startInventory();
  });

  afterAll(async () => {
    if (inventory) await inventory.stop();
  });

  it("PROV-01 (REQ-CON-01..05): Inventory API real cumple el 100% de los contratos publicados por Booking API", async () => {
    expect(fs.existsSync(PACT_FILE)).toBe(true);

    const pactJson = JSON.parse(fs.readFileSync(PACT_FILE, "utf8"));
    expect(pactJson.interactions.length).toBeGreaterThanOrEqual(5);

    const verifier = new Verifier({
      provider: "inventory-api",
      providerBaseUrl: inventory.baseUrl,
      pactUrls: [PACT_FILE],
      logLevel: "warn",
      stateHandlers: {
        "la habitación R101 existe y está disponible": async () => {},
        "la habitación R999 no existe en el catálogo": async () => {},
        "la habitación R103 existe pero no está disponible": async () => {},
        "la habitación R102 existe y está disponible para reservar": async () => {},
        "se intenta reservar una habitación inexistente R999": async () => {},
        "la habitación R103 está ocupada al consultar disponibilidad": async () => {}
      }
    });

    const output = await verifier.verifyProvider();
    expect(output).toBeDefined();
  });

  it("PROV-02 (REQ-CON-05 Detección de Ruptura): el Verifier falla y bloquea cambios incompatibles (breaking changes) del proveedor", async () => {
    // Simulamos una versión rota del proveedor que renombra 'available' -> 'isAvailable',
    // cambia 'HELD' -> 'BOOKED' y aplana el objeto de error eliminando 'error.code'.
    const incompatibleProvider = http.createServer((req, res) => {
      res.setHeader("content-type", "application/json; charset=utf-8");
      if (req.method === "GET" && req.url === "/rooms/R101/availability") {
        res.writeHead(200);
        res.end(JSON.stringify({ roomId: "R101", isAvailable: true }));
        return;
      }
      if (req.method === "POST" && req.url === "/rooms/R102/reserve") {
        res.writeHead(200);
        res.end(JSON.stringify({ roomId: "R102", reserved: true, status: "BOOKED" }));
        return;
      }
      res.writeHead(404);
      res.end(JSON.stringify({ message: "Not found sin estructura error.code" }));
    });

    await new Promise(resolve => incompatibleProvider.listen(0, "127.0.0.1", resolve));
    const brokenPort = incompatibleProvider.address().port;

    try {
      const verifier = new Verifier({
        provider: "inventory-api",
        providerBaseUrl: `http://127.0.0.1:${brokenPort}`,
        pactUrls: [PACT_FILE],
        logLevel: "error"
      });

      await expect(verifier.verifyProvider()).rejects.toThrow();
    } finally {
      await new Promise(resolve => incompatibleProvider.close(() => resolve()));
    }
  });
});
