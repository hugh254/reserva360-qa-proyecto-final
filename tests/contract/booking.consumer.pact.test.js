import fs from "node:fs";
import path from "node:path";
import { MatchersV3, PactV3 } from "@pact-foundation/pact";
import { beforeAll, describe, expect, it } from "vitest";
import { startBooking } from "../helpers/service-runner.js";

const { equal, iso8601DateTimeWithMillis, regex, string } = MatchersV3;

const PACTS_DIR = path.resolve(__dirname, "..", "..", "pacts");
const PACT_FILE = path.join(PACTS_DIR, "booking-api-inventory-api.json");
const JSON_CONTENT_TYPE = () => regex(/^application\/json.*$/, "application/json; charset=utf-8");

function createPact() {
  return new PactV3({
    consumer: "booking-api",
    provider: "inventory-api",
    dir: PACTS_DIR,
    logLevel: "warn"
  });
}

describe("Consumer-Driven Contracts: Booking API (Consumidor) -> Inventory API (Proveedor)", () => {
  beforeAll(() => {
    if (fs.existsSync(PACT_FILE)) {
      fs.unlinkSync(PACT_FILE);
    }
  });

  it("CON-01 (REQ-CON-01): contrato de consulta de disponibilidad exitosa para habitación disponible (200)", async () => {
    const provider = createPact();

    provider
      .given("la habitación R101 existe y está disponible")
      .uponReceiving("una consulta GET de disponibilidad para la habitación disponible R101")
      .withRequest({
        method: "GET",
        path: "/rooms/R101/availability"
      })
      .willRespondWith({
        status: 200,
        headers: {
          "Content-Type": JSON_CONTENT_TYPE()
        },
        body: {
          roomId: equal("R101"),
          available: equal(true),
          checkedAt: iso8601DateTimeWithMillis("2026-12-10T15:00:00.000Z")
        }
      });

    await provider.executeTest(async mockServer => {
      const response = await fetch(`${mockServer.url}/rooms/R101/availability`);
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toContain("application/json");
      const body = await response.json();
      expect(body).toEqual({
        roomId: "R101",
        available: true,
        checkedAt: "2026-12-10T15:00:00.000Z"
      });
    });
  });

  it("CON-02 (REQ-CON-02): contrato de consulta de disponibilidad para habitación inexistente (404) consumido por Booking API real", async () => {
    const provider = createPact();

    provider
      .given("la habitación R999 no existe en el catálogo")
      .uponReceiving("una consulta GET de disponibilidad para una habitación inexistente R999")
      .withRequest({
        method: "GET",
        path: "/rooms/R999/availability"
      })
      .willRespondWith({
        status: 404,
        headers: {
          "Content-Type": JSON_CONTENT_TYPE()
        },
        body: {
          error: {
            code: equal("ROOM_NOT_FOUND"),
            message: string("Habitación no encontrada")
          }
        }
      });

    await provider.executeTest(async mockServer => {
      const booking = await startBooking({ inventoryUrl: mockServer.url });
      try {
        const res = await fetch(`${booking.baseUrl}/bookings`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ customerName: "Ana Pérez", roomId: "R999", nights: 2 })
        });
        expect(res.status).toBe(404);
        expect(await res.json()).toEqual({
          error: {
            code: "ROOM_NOT_FOUND",
            message: "Habitación no encontrada"
          }
        });
      } finally {
        await booking.stop();
      }
    });
  });

  it("CON-03 (REQ-CON-03): contrato de conflicto al intentar reservar una habitación no disponible (409)", async () => {
    const provider = createPact();

    provider
      .given("la habitación R103 existe pero no está disponible")
      .uponReceiving("una solicitud POST para reservar la habitación no disponible R103")
      .withRequest({
        method: "POST",
        path: "/rooms/R103/reserve"
      })
      .willRespondWith({
        status: 409,
        headers: {
          "Content-Type": JSON_CONTENT_TYPE()
        },
        body: {
          error: {
            code: equal("ROOM_UNAVAILABLE"),
            message: string("La habitación no está disponible")
          }
        }
      });

    await provider.executeTest(async mockServer => {
      const response = await fetch(`${mockServer.url}/rooms/R103/reserve`, {
        method: "POST"
      });
      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({
        error: {
          code: "ROOM_UNAVAILABLE",
          message: "La habitación no está disponible"
        }
      });
    });
  });

  it("CON-04 (REQ-CON-04): contrato de solicitud de reserva de inventario exitosa (200 HELD)", async () => {
    const provider = createPact();

    provider
      .given("la habitación R102 existe y está disponible para reservar")
      .uponReceiving("una solicitud POST para reservar la habitación disponible R102")
      .withRequest({
        method: "POST",
        path: "/rooms/R102/reserve"
      })
      .willRespondWith({
        status: 200,
        headers: {
          "Content-Type": JSON_CONTENT_TYPE()
        },
        body: {
          roomId: equal("R102"),
          reserved: equal(true),
          status: equal("HELD")
        }
      });

    await provider.executeTest(async mockServer => {
      const response = await fetch(`${mockServer.url}/rooms/R102/reserve`, {
        method: "POST"
      });
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        roomId: "R102",
        reserved: true,
        status: "HELD"
      });
    });
  });

  it("CON-05 (REQ-CON-05): contrato de estructura estable de error del proveedor al reservar habitación inexistente (404)", async () => {
    const provider = createPact();

    provider
      .given("se intenta reservar una habitación inexistente R999")
      .uponReceiving("una solicitud POST para reservar una habitación inexistente R999")
      .withRequest({
        method: "POST",
        path: "/rooms/R999/reserve"
      })
      .willRespondWith({
        status: 404,
        headers: {
          "Content-Type": JSON_CONTENT_TYPE()
        },
        body: {
          error: {
            code: equal("ROOM_NOT_FOUND"),
            message: string("Habitación no encontrada")
          }
        }
      });

    await provider.executeTest(async mockServer => {
      const response = await fetch(`${mockServer.url}/rooms/R999/reserve`, {
        method: "POST"
      });
      expect(response.status).toBe(404);
      const body = await response.json();
      expect(body).toHaveProperty("error.code", "ROOM_NOT_FOUND");
      expect(typeof body.error.message).toBe("string");
    });
  });

  it("CON-06 (Complementario): contrato de consulta de disponibilidad cuando la habitación está ocupada (200 available=false) consumido por Booking API real", async () => {
    const provider = createPact();

    provider
      .given("la habitación R103 está ocupada al consultar disponibilidad")
      .uponReceiving("una consulta GET de disponibilidad para la habitación ocupada R103")
      .withRequest({
        method: "GET",
        path: "/rooms/R103/availability"
      })
      .willRespondWith({
        status: 200,
        headers: {
          "Content-Type": JSON_CONTENT_TYPE()
        },
        body: {
          roomId: equal("R103"),
          available: equal(false),
          checkedAt: iso8601DateTimeWithMillis("2026-12-10T15:05:00.000Z")
        }
      });

    await provider.executeTest(async mockServer => {
      const booking = await startBooking({ inventoryUrl: mockServer.url });
      try {
        const res = await fetch(`${booking.baseUrl}/bookings`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ customerName: "Carlos Gómez", roomId: "R103", nights: 2 })
        });
        expect(res.status).toBe(409);
        expect(await res.json()).toMatchObject({
          error: { code: "ROOM_UNAVAILABLE" }
        });
      } finally {
        await booking.stop();
      }
    });
  });
});
