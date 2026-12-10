import http from "node:http";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startBooking, startInventory } from "../helpers/service-runner.js";

describe("Integración Booking API <-> Inventory API (Reserva360)", () => {
  let inventory;
  let booking;
  const extraClosers = [];

  beforeEach(async () => {
    inventory = await startInventory();
    booking = await startBooking({ inventoryUrl: inventory.baseUrl });
  });

  afterEach(async () => {
    while (extraClosers.length > 0) {
      const closeFn = extraClosers.pop();
      await closeFn();
    }
    if (booking) await booking.stop();
    if (inventory) await inventory.stop();
  });

  it("INT-01 (REQ-INT-01): confirma una reserva exitosa sobre habitación disponible y actualiza el inventario real", async () => {
    const preCheck = await fetch(`${inventory.baseUrl}/rooms/R101/availability`);
    expect(preCheck.status).toBe(200);
    expect(await preCheck.json()).toMatchObject({ roomId: "R101", available: true });

    const response = await fetch(`${booking.baseUrl}/bookings`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        customerName: "  Ana Pérez  ",
        roomId: "R101",
        nights: 3
      })
    });

    expect(response.status).toBe(201);
    const payload = await response.json();
    expect(payload).toEqual({
      data: {
        id: "B0001",
        customerName: "Ana Pérez",
        roomId: "R101",
        nights: 3,
        status: "CONFIRMED",
        createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/)
      }
    });

    // Verificación de efectos secundarios reales en ambos servicios
    const postAvailability = await fetch(`${inventory.baseUrl}/rooms/R101/availability`);
    expect(postAvailability.status).toBe(200);
    expect(await postAvailability.json()).toMatchObject({ roomId: "R101", available: false });

    const roomDetail = await fetch(`${inventory.baseUrl}/rooms/R101`);
    expect((await roomDetail.json()).data.available).toBe(false);

    const bookingsList = await fetch(`${booking.baseUrl}/bookings`);
    expect(bookingsList.status).toBe(200);
    const bookingsData = (await bookingsList.json()).data;
    expect(bookingsData).toHaveLength(1);
    expect(bookingsData[0]).toMatchObject({
      id: "B0001",
      customerName: "Ana Pérez",
      roomId: "R101",
      status: "CONFIRMED"
    });
  });

  it("INT-02 (REQ-INT-02): rechaza reservar una habitación inicialmente no disponible (R103) con 409 y sin crear reserva", async () => {
    const response = await fetch(`${booking.baseUrl}/bookings`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        customerName: "Carlos Gómez",
        roomId: "R103",
        nights: 2
      })
    });

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: {
        code: "ROOM_UNAVAILABLE",
        message: "La habitación no está disponible"
      }
    });

    const bookingsList = await fetch(`${booking.baseUrl}/bookings`);
    expect((await bookingsList.json()).data).toEqual([]);
  });

  it("INT-03 (REQ-INT-02): impide reservar por segunda vez una habitación ya confirmada (R101 -> 201 luego 409)", async () => {
    const first = await fetch(`${booking.baseUrl}/bookings`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ customerName: "Ana Pérez", roomId: "R101", nights: 2 })
    });
    expect(first.status).toBe(201);

    const second = await fetch(`${booking.baseUrl}/bookings`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ customerName: "Luis Torres", roomId: "R101", nights: 1 })
    });
    expect(second.status).toBe(409);
    expect(await second.json()).toMatchObject({
      error: { code: "ROOM_UNAVAILABLE" }
    });

    const bookingsList = await fetch(`${booking.baseUrl}/bookings`);
    const data = (await bookingsList.json()).data;
    expect(data).toHaveLength(1);
    expect(data[0].customerName).toBe("Ana Pérez");
  });

  it("INT-04 (REQ-INT-03): propaga de forma controlada HTTP 404 ROOM_NOT_FOUND cuando la habitación no existe", async () => {
    const response = await fetch(`${booking.baseUrl}/bookings`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        customerName: "Lucía Rojas",
        roomId: "R999",
        nights: 4
      })
    });

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: {
        code: "ROOM_NOT_FOUND",
        message: "Habitación no encontrada"
      }
    });

    const bookingsList = await fetch(`${booking.baseUrl}/bookings`);
    expect((await bookingsList.json()).data).toHaveLength(0);
  });

  it("INT-05 (REQ-INT-04): rechaza datos inválidos con 400 VALIDATION_ERROR sin invocar innecesariamente a Inventory API", async () => {
    // Proxy espía transparente frente a Inventory API real para contabilizar llamadas entrantes
    let inventoryHitCount = 0;
    const spyServer = http.createServer(async (req, res) => {
      inventoryHitCount += 1;
      const upstream = await fetch(`${inventory.baseUrl}${req.url}`, { method: req.method });
      const text = await upstream.text();
      res.writeHead(upstream.status, { "content-type": "application/json" });
      res.end(text);
    });

    await new Promise(resolve => spyServer.listen(0, "127.0.0.1", resolve));
    const spyPort = spyServer.address().port;
    extraClosers.push(() => new Promise(resolve => spyServer.close(() => resolve())));

    const isolatedBooking = await startBooking({ inventoryUrl: `http://127.0.0.1:${spyPort}` });
    extraClosers.push(() => isolatedBooking.stop());

    const invalidPayloads = [
      { customerName: "   ", roomId: "R101", nights: 2 },
      { customerName: "Ana Pérez", roomId: "R101", nights: 0 },
      { customerName: "Ana Pérez", roomId: "R101", nights: 31 },
      { customerName: "Ana Pérez", roomId: "R101", nights: 2.5 },
      { customerName: "Ana Pérez", roomId: null, nights: 2 }
    ];

    for (const badPayload of invalidPayloads) {
      const res = await fetch(`${isolatedBooking.baseUrl}/bookings`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(badPayload)
      });
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({
        error: {
          code: "VALIDATION_ERROR",
          message: "customerName, roomId y nights (1-30) son obligatorios"
        }
      });
    }

    // Evidencia verificable de que Inventory API jamás fue invocado
    expect(inventoryHitCount).toBe(0);
  });

  it("INT-06 (REQ-INT-05): responde 503 INVENTORY_SERVICE_UNAVAILABLE y no confirma reservas cuando Inventory API cae", async () => {
    await inventory.stop();

    const response = await fetch(`${booking.baseUrl}/bookings`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        customerName: "Elena Díaz",
        roomId: "R101",
        nights: 2
      })
    });

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: {
        code: "INVENTORY_SERVICE_UNAVAILABLE",
        message: "No fue posible comunicarse con Inventario"
      }
    });

    const bookingsList = await fetch(`${booking.baseUrl}/bookings`);
    expect((await bookingsList.json()).data).toEqual([]);
  });

  it("INT-07 (REQ-INT-06 Bonus Concurrencia): ante solicitudes simultáneas sobre la misma habitación (R102) confirma solo una y evita sobreventa", async () => {
    const attempts = Array.from({ length: 5 }, (_, idx) =>
      fetch(`${booking.baseUrl}/bookings`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          customerName: `Huésped Concurrente ${idx + 1}`,
          roomId: "R102",
          nights: 2
        })
      })
    );

    const responses = await Promise.all(attempts);
    const statuses = responses.map(r => r.status);

    expect(statuses.filter(code => code === 201)).toHaveLength(1);
    expect(statuses.filter(code => code === 409)).toHaveLength(4);

    const bookingsList = await fetch(`${booking.baseUrl}/bookings`);
    const registered = (await bookingsList.json()).data;
    expect(registered).toHaveLength(1);
    expect(registered[0]).toMatchObject({
      id: "B0001",
      roomId: "R102",
      status: "CONFIRMED"
    });

    const availability = await fetch(`${inventory.baseUrl}/rooms/R102/availability`);
    expect((await availability.json()).available).toBe(false);
  });
});
