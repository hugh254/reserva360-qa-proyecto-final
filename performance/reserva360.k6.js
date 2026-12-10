import http from "k6/http";
import { check, group, sleep } from "k6";
import { Counter, Rate, Trend } from "k6/metrics";

const SCENARIO = (__ENV.SCENARIO || "smoke").toLowerCase();
const BASE_URL = (__ENV.BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const ALLOW_REMOTE = __ENV.ALLOW_REMOTE_PERF === "true";

const MAX_QUERY_P95_MS = Number(__ENV.MAX_QUERY_P95_MS || 800);
const MAX_BOOKING_P95_MS = Number(__ENV.MAX_BOOKING_P95_MS || 1500);

// Métricas personalizadas para separar consultas (GET) de reservas (POST) y conflictos funcionales (409)
const queryDuration = new Trend("reserva360_query_duration", true);
const bookingDuration = new Trend("reserva360_booking_duration", true);
const bookingsConfirmed201 = new Counter("reserva360_bookings_confirmed_201");
const businessConflicts409 = new Counter("reserva360_business_conflicts_409");
const technicalErrorRate = new Rate("reserva360_technical_errors");

const SCENARIO_PROFILES = {
  smoke: {
    executor: "constant-vus",
    vus: 1,
    duration: "1m",
    gracefulStop: "5s"
  },
  load: {
    executor: "ramping-vus",
    startVUs: 0,
    stages: [
      { duration: "1m", target: 20 },
      { duration: "3m", target: 20 },
      { duration: "1m", target: 0 }
    ],
    gracefulRampDown: "10s"
  },
  stress: {
    executor: "ramping-vus",
    startVUs: 0,
    stages: [
      { duration: "1m30s", target: 20 },
      { duration: "2m", target: 40 },
      { duration: "2m", target: 60 },
      { duration: "1m30s", target: 60 },
      { duration: "1m", target: 0 }
    ],
    gracefulRampDown: "10s"
  },
  spike: {
    executor: "ramping-vus",
    startVUs: 0,
    stages: [
      { duration: "30s", target: 4 },
      { duration: "15s", target: 40 },
      { duration: "1m", target: 40 },
      { duration: "15s", target: 4 },
      { duration: "45s", target: 4 },
      { duration: "15s", target: 0 }
    ],
    gracefulRampDown: "5s"
  }
};

if (!SCENARIO_PROFILES[SCENARIO]) {
  throw new Error(
    `Escenario k6 desconocido '${SCENARIO}'. Valores permitidos: ${Object.keys(SCENARIO_PROFILES).join(", ")}`
  );
}

export const options = {
  scenarios: {
    [SCENARIO]: SCENARIO_PROFILES[SCENARIO]
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    "http_req_duration{operation:query}": [`p(95)<${MAX_QUERY_P95_MS}`],
    "http_req_duration{operation:booking}": [`p(95)<${MAX_BOOKING_P95_MS}`],
    reserva360_query_duration: [`p(95)<${MAX_QUERY_P95_MS}`],
    reserva360_booking_duration: [`p(95)<${MAX_BOOKING_P95_MS}`],
    reserva360_technical_errors: ["rate<0.01"],
    checks: ["rate>0.99"]
  },
  summaryTrendStats: ["avg", "min", "med", "max", "p(90)", "p(95)"]
};

// En Reserva360 solo R101 y R102 inician disponibles en memoria; tras agotarse, 409 es respuesta funcional esperada.
const expectedBookingStatuses = http.expectedStatuses(201, 409);

export function setup() {
  const isLocal =
    BASE_URL.startsWith("http://localhost") || BASE_URL.startsWith("http://127.0.0.1");
  if (!isLocal && !ALLOW_REMOTE) {
    throw new Error(
      `Ejecución bloqueada por seguridad: BASE_URL (${BASE_URL}) no es local. No ejecutar carga contra terceros/producción.`
    );
  }

  const healthRes = http.get(`${BASE_URL}/api/health`, {
    tags: { operation: "query", endpoint: "gateway_health" }
  });
  const ok = check(healthRes, {
    "setup: gateway /api/health responde 200 UP": r =>
      r.status === 200 && r.json("status") === "UP"
  });
  if (!ok) {
    throw new Error(`El Gateway en ${BASE_URL} no se encuentra operativo (HTTP ${healthRes.status})`);
  }

  return { baseUrl: BASE_URL, scenario: SCENARIO };
}

function safeJson(response) {
  try {
    return response.json();
  } catch (_e) {
    return null;
  }
}

export default function (data) {
  const candidateRooms = ["R101", "R102"];
  const targetRoom = candidateRooms[(__VU + __ITER) % candidateRooms.length];

  group("01_consulta_catalogo_y_disponibilidad", () => {
    const roomsRes = http.get(`${data.baseUrl}/api/inventory/rooms`, {
      tags: { operation: "query", endpoint: "list_rooms" }
    });
    queryDuration.add(roomsRes.timings.duration);

    const roomsBody = safeJson(roomsRes);
    const roomsOk = check(roomsRes, {
      "GET /api/inventory/rooms status 200": r => r.status === 200,
      "GET /api/inventory/rooms retorna 3 habitaciones": () =>
        Boolean(roomsBody && Array.isArray(roomsBody.data) && roomsBody.data.length === 3)
    });
    technicalErrorRate.add(!roomsOk);

    const availRes = http.get(
      `${data.baseUrl}/api/inventory/rooms/${targetRoom}/availability`,
      {
        tags: { operation: "query", endpoint: "room_availability" }
      }
    );
    queryDuration.add(availRes.timings.duration);

    const availBody = safeJson(availRes);
    const availOk = check(availRes, {
      "GET availability status 200": r => r.status === 200,
      "GET availability estructura válida": () =>
        Boolean(
          availBody &&
            availBody.roomId === targetRoom &&
            typeof availBody.available === "boolean"
        )
    });
    technicalErrorRate.add(!availOk);
  });

  sleep(0.25);

  group("02_flujo_creacion_reserva", () => {
    const payload = JSON.stringify({
      customerName: `Huesped Sintetico VU${__VU}_IT${__ITER}`,
      roomId: targetRoom,
      nights: (__ITER % 5) + 1
    });

    const bookingRes = http.post(`${data.baseUrl}/api/bookings/bookings`, payload, {
      headers: { "Content-Type": "application/json" },
      tags: { operation: "booking", endpoint: "create_booking" },
      responseCallback: expectedBookingStatuses
    });
    bookingDuration.add(bookingRes.timings.duration);

    const bookingBody = safeJson(bookingRes);

    if (bookingRes.status === 201) {
      bookingsConfirmed201.add(1);
    } else if (bookingRes.status === 409) {
      businessConflicts409.add(1);
    }

    const bookingOk = check(bookingRes, {
      "POST /api/bookings/bookings retorna 201 (confirmada) o 409 (sin cupo)": r =>
        r.status === 201 || r.status === 409,
      "POST /api/bookings/bookings mantiene contrato de negocio": r => {
        if (!bookingBody) return false;
        if (r.status === 201) {
          return Boolean(bookingBody.data && bookingBody.data.status === "CONFIRMED");
        }
        if (r.status === 409) {
          return Boolean(bookingBody.error && bookingBody.error.code === "ROOM_UNAVAILABLE");
        }
        return false;
      }
    });
    technicalErrorRate.add(!bookingOk);
  });

  // Verificación periódica de lectura e integridad (nunca deben existir más de 2 reservas en memoria)
  if (__ITER % 3 === 0) {
    group("03_verificacion_listado_reservas", () => {
      const listRes = http.get(`${data.baseUrl}/api/bookings/bookings`, {
        tags: { operation: "query", endpoint: "list_bookings" }
      });
      queryDuration.add(listRes.timings.duration);

      const listBody = safeJson(listRes);
      const listOk = check(listRes, {
        "GET /api/bookings/bookings status 200": r => r.status === 200,
        "Integridad sin sobreventa (reservas <= 2)": () =>
          Boolean(listBody && Array.isArray(listBody.data) && listBody.data.length <= 2)
      });
      technicalErrorRate.add(!listOk);
    });
  }

  sleep(0.25);
}

function fmtNum(value, decimals = 2) {
  return typeof value === "number" && Number.isFinite(value) ? value.toFixed(decimals) : "N/A";
}

function buildConsoleSummary(data) {
  const m = data.metrics || {};
  const reqs = m.http_reqs?.values || {};
  const dur = m.http_req_duration?.values || {};
  const qDur = m.reserva360_query_duration?.values || {};
  const bDur = m.reserva360_booking_duration?.values || {};
  const failed = m.http_req_failed?.values || {};
  const checksMetric = m.checks?.values || {};
  const c201 = m.reserva360_bookings_confirmed_201?.values?.count || 0;
  const c409 = m.reserva360_business_conflicts_409?.values?.count || 0;

  const lines = [
    "",
    `================ RESUMEN K6 RESERVA360 [${SCENARIO.toUpperCase()}] ================`,
    `Duración corrida : ${fmtNum((data.state?.testRunDurationMs || 0) / 1000, 1)} s`,
    `Total HTTP Reqs  : ${reqs.count || 0} (${fmtNum(reqs.rate)} req/s)`,
    `Checks aprobados : ${fmtNum((checksMetric.rate || 0) * 100)}% (${checksMetric.passes || 0}/${(checksMetric.passes || 0) + (checksMetric.fails || 0)})`,
    `http_req_failed  : ${fmtNum((failed.rate || 0) * 100, 3)}% (umbral < 1%)`,
    `Latencia Global  : avg=${fmtNum(dur.avg)}ms | med=${fmtNum(dur.med)}ms | p90=${fmtNum(dur["p(90)"])}ms | p95=${fmtNum(dur["p(95)"])}ms | max=${fmtNum(dur.max)}ms`,
    `Latencia GET     : avg=${fmtNum(qDur.avg)}ms | p90=${fmtNum(qDur["p(90)"])}ms | p95=${fmtNum(qDur["p(95)"])}ms (umbral p95 < ${MAX_QUERY_P95_MS}ms)`,
    `Latencia Booking : avg=${fmtNum(bDur.avg)}ms | p90=${fmtNum(bDur["p(90)"])}ms | p95=${fmtNum(bDur["p(95)"])}ms (umbral p95 < ${MAX_BOOKING_P95_MS}ms)`,
    `Reservas 201/409 : confirmadas_201=${c201} | rechazo_sin_stock_409=${c409}`,
    "=======================================================================",
    ""
  ];
  return lines.join("\n");
}

export function handleSummary(data) {
  const outputPath = `performance/results/${SCENARIO}-summary.json`;
  return {
    stdout: buildConsoleSummary(data),
    [outputPath]: JSON.stringify(data, null, 2)
  };
}
