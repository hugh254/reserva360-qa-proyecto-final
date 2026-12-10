import http from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import {
  startBooking,
  startFullStack,
  startInventory
} from "../helpers/service-runner.js";

describe("Resiliencia y Tolerancia a Fallos Acotada — Reserva360", () => {
  const cleanups = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop();
      await fn();
    }
  });

  it("RES-01 (REQ-RES-01): Booking API degrada a 503 cuando cae Inventory API y se recupera automáticamente (201) al restaurarse", async () => {
    let inventory = await startInventory();
    const dedicatedInventoryPort = inventory.port;
    cleanups.push(() => inventory.stop());

    const booking = await startBooking({ inventoryUrl: inventory.baseUrl });
    cleanups.push(() => booking.stop());

    // 1. Línea base saludable antes del fallo
    const preFault = await fetch(`${booking.baseUrl}/bookings`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ customerName: "Pre Fallo", roomId: "R101", nights: 1 })
    });
    expect(preFault.status).toBe(201);

    // 2. Inyección de fallo: caída completa de Inventory API
    await inventory.stop();

    // Evidencia de healthcheck superficial: /health sigue en UP aunque la dependencia crítica cayó
    const shallowHealth = await fetch(`${booking.baseUrl}/health`);
    expect(shallowHealth.status).toBe(200);
    expect(await shallowHealth.json()).toEqual({ service: "booking-api", status: "UP" });

    const duringFault = await fetch(`${booking.baseUrl}/bookings`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ customerName: "Durante Fallo", roomId: "R102", nights: 2 })
    });
    expect(duringFault.status).toBe(503);
    expect(await duringFault.json()).toEqual({
      error: {
        code: "INVENTORY_SERVICE_UNAVAILABLE",
        message: "No fue posible comunicarse con Inventario"
      }
    });

    // Verifica que no se corrompió el listado ni se creó reserva parcial
    const listDuring = await fetch(`${booking.baseUrl}/bookings`);
    expect((await listDuring.json()).data).toHaveLength(1);

    // 3. Rollback / Recuperación: Inventory API vuelve a levantarse en el mismo puerto sin reiniciar Booking API
    inventory = await startInventory({ port: dedicatedInventoryPort });

    const postRecovery = await fetch(`${booking.baseUrl}/bookings`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ customerName: "Post Recuperación", roomId: "R102", nights: 2 })
    });
    expect(postRecovery.status).toBe(201);
    const recoveredBooking = (await postRecovery.json()).data;
    expect(recoveredBooking).toMatchObject({
      id: "B0002",
      customerName: "Post Recuperación",
      roomId: "R102",
      status: "CONFIRMED"
    });
  });

  it("RES-02 (REQ-RES-01): Gateway mantiene operativas las consultas de catálogo cuando cae Booking API y se recupera al restaurarlo", async () => {
    const stack = await startFullStack();
    const bookingPort = stack.booking.port;
    cleanups.push(() => stack.stopAll());

    // Inyección: caída aislada de Booking API
    await stack.booking.stop();

    // Gateway /api/health sigue UP (healthcheck superficial) y las lecturas de inventario siguen operativas
    const gwHealth = await fetch(`${stack.gateway.baseUrl}/api/health`);
    expect(gwHealth.status).toBe(200);

    const roomsWhileBookingDown = await fetch(`${stack.gateway.baseUrl}/api/inventory/rooms`);
    expect(roomsWhileBookingDown.status).toBe(200);
    expect((await roomsWhileBookingDown.json()).data).toHaveLength(3);

    // Solo la ruta dependiente de Booking degrada con 503 UPSTREAM_UNAVAILABLE
    const bookingRouteDown = await fetch(`${stack.gateway.baseUrl}/api/bookings/bookings`);
    expect(bookingRouteDown.status).toBe(503);
    expect(await bookingRouteDown.json()).toEqual({
      error: {
        code: "UPSTREAM_UNAVAILABLE",
        message: "Servicio temporalmente no disponible"
      }
    });

    // Recuperación en caliente de Booking API en el mismo puerto
    const restoredBooking = await startBooking({
      port: bookingPort,
      inventoryUrl: stack.inventory.baseUrl
    });
    cleanups.push(() => restoredBooking.stop());

    const postRecovery = await fetch(`${stack.gateway.baseUrl}/api/bookings/bookings`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ customerName: "Cliente Gateway", roomId: "R101", nights: 2 })
    });
    expect(postRecovery.status).toBe(201);
  });

  it("RES-03 (REQ-RES-02): ante fallo transitorio HTTP 500 del proveedor no registra reserva parcial y se recupera en el siguiente intento", async () => {
    let shouldFailNext = true;
    const transientStub = http.createServer((req, res) => {
      res.setHeader("content-type", "application/json; charset=utf-8");
      if (shouldFailNext && req.url === "/rooms/R101/availability") {
        shouldFailNext = false;
        res.writeHead(500);
        res.end(
          JSON.stringify({
            error: { code: "INTERNAL_INVENTORY_ERROR", message: "Fallo temporal simulado" }
          })
        );
        return;
      }
      if (req.method === "GET" && req.url === "/rooms/R101/availability") {
        res.writeHead(200);
        res.end(
          JSON.stringify({
            roomId: "R101",
            available: true,
            checkedAt: new Date().toISOString()
          })
        );
        return;
      }
      if (req.method === "POST" && req.url === "/rooms/R101/reserve") {
        res.writeHead(200);
        res.end(JSON.stringify({ roomId: "R101", reserved: true, status: "HELD" }));
        return;
      }
      res.writeHead(404);
      res.end(JSON.stringify({ error: { code: "NOT_FOUND", message: "No encontrado" } }));
    });

    await new Promise(resolve => transientStub.listen(0, "127.0.0.1", resolve));
    const stubPort = transientStub.address().port;
    cleanups.push(() => new Promise(resolve => transientStub.close(() => resolve())));

    const booking = await startBooking({ inventoryUrl: `http://127.0.0.1:${stubPort}` });
    cleanups.push(() => booking.stop());

    // Primer intento recibe el 500 transitorio sin tumbar el proceso Booking API
    const firstAttempt = await fetch(`${booking.baseUrl}/bookings`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ customerName: "Ana Pérez", roomId: "R101", nights: 2 })
    });
    expect(firstAttempt.status).toBe(500);
    expect((await (await fetch(`${booking.baseUrl}/bookings`)).json()).data).toHaveLength(0);

    // Segundo intento tras desaparecer la falla transitoria se completa normalmente
    const secondAttempt = await fetch(`${booking.baseUrl}/bookings`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ customerName: "Ana Pérez", roomId: "R101", nights: 2 })
    });
    expect(secondAttempt.status).toBe(201);
    expect((await (await fetch(`${booking.baseUrl}/bookings`)).json()).data).toHaveLength(1);
  });

  it("RES-04 (REQ-RES-02): evidencia experimentalmente la ausencia de timeout interno en Booking API frente a dependencia lenta", async () => {
    const artificialDelayMs = 450;
    const slowInventoryStub = http.createServer(async (req, res) => {
      await new Promise(resolve => setTimeout(resolve, artificialDelayMs));
      res.setHeader("content-type", "application/json; charset=utf-8");
      if (req.method === "GET" && req.url === "/rooms/R101/availability") {
        res.writeHead(200);
        res.end(
          JSON.stringify({
            roomId: "R101",
            available: true,
            checkedAt: new Date().toISOString()
          })
        );
        return;
      }
      if (req.method === "POST" && req.url === "/rooms/R101/reserve") {
        res.writeHead(200);
        res.end(JSON.stringify({ roomId: "R101", reserved: true, status: "HELD" }));
        return;
      }
      res.writeHead(404);
      res.end(JSON.stringify({ error: { code: "NOT_FOUND", message: "No encontrado" } }));
    });

    await new Promise(resolve => slowInventoryStub.listen(0, "127.0.0.1", resolve));
    const stubPort = slowInventoryStub.address().port;
    cleanups.push(() => new Promise(resolve => slowInventoryStub.close(() => resolve())));

    const booking = await startBooking({ inventoryUrl: `http://127.0.0.1:${stubPort}` });
    cleanups.push(() => booking.stop());

    // A) Un cliente con presupuesto estricto de 250ms aborta por timeout
    await expect(
      fetch(`${booking.baseUrl}/bookings`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ customerName: "Cliente Con Timeout", roomId: "R101", nights: 1 }),
        signal: AbortSignal.timeout(250)
      })
    ).rejects.toThrow();

    // B) Sin timeout del cliente, Booking API espera ambos saltos lentos (~900ms+) porque carece de AbortSignal.timeout interno
    const t0 = Date.now();
    const slowRes = await fetch(`${booking.baseUrl}/bookings`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ customerName: "Cliente Paciente", roomId: "R101", nights: 1 })
    });
    const elapsedMs = Date.now() - t0;

    expect(slowRes.status).toBe(201);
    expect(elapsedMs).toBeGreaterThanOrEqual(artificialDelayMs * 2 - 80);
  });

  it("RES-05 (REQ-RES-02): demuestra por qué un reintento ciego tras timeout ambiguo en operación no idempotente provoca conflicto 409", async () => {
    const inventory = await startInventory();
    cleanups.push(() => inventory.stop());

    // Proxy que introduce demora únicamente DESPUÉS de haber ejecutado la mutación POST /reserve en Inventory real
    const postMutationSlowProxy = http.createServer(async (req, res) => {
      const upstream = await fetch(`${inventory.baseUrl}${req.url}`, { method: req.method });
      const bodyText = await upstream.text();
      if (req.method === "POST" && req.url.endsWith("/reserve")) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
      res.writeHead(upstream.status, { "content-type": "application/json; charset=utf-8" });
      res.end(bodyText);
    });

    await new Promise(resolve => postMutationSlowProxy.listen(0, "127.0.0.1", resolve));
    const proxyPort = postMutationSlowProxy.address().port;
    cleanups.push(() => new Promise(resolve => postMutationSlowProxy.close(() => resolve())));

    const booking = await startBooking({ inventoryUrl: `http://127.0.0.1:${proxyPort}` });
    cleanups.push(() => booking.stop());

    // Intento 1: el cliente aborta a los 200ms, pero Inventory YA marcó R101 como no disponible
    await expect(
      fetch(`${booking.baseUrl}/bookings`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ customerName: "Ana Ambigua", roomId: "R101", nights: 2 }),
        signal: AbortSignal.timeout(200)
      })
    ).rejects.toThrow();

    // Esperamos a que concluya el procesamiento en vuelo en el servidor
    await new Promise(resolve => setTimeout(resolve, 450));

    // Intento 2 (reintento ciego sin Idempotency-Key): choca con 409 porque la mutación previa ya consumió R101
    const blindRetry = await fetch(`${booking.baseUrl}/bookings`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ customerName: "Ana Ambigua", roomId: "R101", nights: 2 })
    });
    expect(blindRetry.status).toBe(409);
    expect(await blindRetry.json()).toMatchObject({
      error: { code: "ROOM_UNAVAILABLE" }
    });
  });
});
