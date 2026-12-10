# Análisis del Enunciado, Línea Base e Inventario Compartido de Interfaces — Reserva360

- **Proyecto:** Reserva360 (`reserva360-proyecto-final` v1.0.0)
- **Módulo:** 07 — QA Automation y Estrategias de Testing Modernas
- **Fuente oficial de requisitos:** `docs/enunciado-proyecto-final.md`
- **Skill responsable:** `qa-project-orchestrator`
- **Estado de línea base:** Inspeccionado y verificado en ejecución local (`Node.js v22.16.0`, `npm 10.9.2`, `k6 v2.4.0`)

---

## 1. Resumen Ejecutivo del Sistema y del Reto

**Reserva360** es una aplicación web distribuida de reservas hoteleras compuesta por tres procesos Node.js/Express independientes que se ejecutan localmente y mantienen su estado en memoria:

1. **UI + API Gateway (`src/gateway.js`, puerto `3000`):** Sirve la interfaz web estática (`public/index.html`, `public/app.js`, `public/styles.css`), expone `GET /api/health` y actúa como *reverse proxy* hacia los servicios internos bajo `/api/inventory/*` y `/api/bookings/*`.
2. **Inventory API (`src/inventory.js`, puerto `4001` — Proveedor):** Gestiona el catálogo en memoria de tres habitaciones iniciales (`R101` y `R102` disponibles; `R103` no disponible), su consulta de disponibilidad y su bloqueo/reserva (`POST /rooms/:id/reserve`).
3. **Booking API (`src/booking.js`, puerto `4002` — Consumidor):** Valida las solicitudes de reserva, consulta disponibilidad en `Inventory API`, ordena reservar la habitación en `Inventory API` y registra la reserva confirmada (`B0001`, `B0002`, ...) en memoria.

El repositorio base **no contiene ninguna prueba automatizada, especificación OpenAPI/Pact, script de rendimiento ni workflow CI/CD**. El objetivo del proyecto es diseñar, implementar, ejecutar y auditar una estrategia integral de aseguramiento de calidad extremo a extremo con evidencia verificable.

---

## 2. Línea Base del Repositorio (*Repository Baseline*)

### 2.1. Estructura Inicial Inspeccionada

| Ruta | Estado Inicial | Observaciones de Inspección |
| :--- | :--- | :--- |
| `package.json` | Existente | Requiere `"node": ">=20"`. Solo depende de `express@^4.21.2`. No posee script `"test"`. |
| `src/dev.js` | Existente | Orquesta con `child_process.spawn` los procesos `inventory.js`, `booking.js` y `gateway.js`. |
| `src/inventory.js` | Existente | Express en `INVENTORY_PORT` (default `4001`). Estado en arreglo `rooms` en memoria sin endpoint de reset. |
| `src/booking.js` | Existente | Express en `BOOKING_PORT` (default `4002`), consume `INVENTORY_URL` (default `http://localhost:4001`). |
| `src/gateway.js` | Existente | Express en `PORT` (default `3000`), enruta a `INVENTORY_URL` y `BOOKING_URL`. |
| `public/index.html` | Existente | Formulario `#booking-form` con `input#customerName`, `select#roomId`, `input#nights`, `#message[role="status"]`, `#room-list`, `#booking-list` y `#system-status`. |
| `public/app.js` | Existente | Consume `/api/health`, `/api/inventory/rooms` y `/api/bookings/bookings`. Filtra en `<select>` únicamente habitaciones con `room.available === true`. |
| `tests/` | **Inexistente** | Brecha total: 0 pruebas unitarias, de integración, contrato, UI o resiliencia. |
| `performance/` | **Inexistente** | Brecha total: 0 scripts k6. |
| `.github/workflows/` | **Inexistente** | Brecha total: 0 pipelines CI/CD configurados. |

### 2.2. Comandos Actuales Verificados

| Comando | Script en `package.json` | Comportamiento Verificado |
| :--- | :--- | :--- |
| `npm install` | N/A | Instala `express` (68 paquetes, 0 vulnerabilidades). |
| `npm start` | `node src/dev.js` | Levanta `inventory:4001`, `booking:4002` y `gateway:3000` en paralelo. |
| `npm run start:inventory` | `node src/inventory.js` | Levanta solo `Inventory API` (respeta `INVENTORY_PORT`). |
| `npm run start:booking` | `node src/booking.js` | Levanta solo `Booking API` (respeta `BOOKING_PORT` e `INVENTORY_URL`). |
| `npm run start:gateway` | `node src/gateway.js` | Levanta solo `Gateway + UI` (respeta `PORT`, `INVENTORY_URL`, `BOOKING_URL`). |

---

## 3. Catálogo de Requisitos Extraídos y Criterios de Aceptación

### 3.1. Estrategia de Pruebas (`15%` de la rúbrica)
- **`REQ-STR-01`:** Documentar descripción del sistema, arquitectura real, alcance (*in-scope*) y elementos fuera de alcance (*out-of-scope*).
- **`REQ-STR-02`:** Identificar y priorizar al menos **5 riesgos** (funcionales, técnicos y de rendimiento) con probabilidad, impacto, mitigación y nivel de prioridad.
- **`REQ-STR-03`:** Definir enfoque por nivel (integración, contrato, UI, rendimiento y resiliencia complementaria), justificando qué valida cada nivel sin duplicación innecesaria.
- **`REQ-STR-04`:** Seleccionar y justificar técnicamente las herramientas de automatización.
- **`REQ-STR-05`:** Definir ambientes, configuración, datos sintéticos y estrategia de aislamiento/restablecimiento del estado en memoria.
- **`REQ-STR-06`:** Definir criterios explícitos de entrada, salida, suspensión y reanudación.
- **`REQ-STR-07`:** Establecer *Quality Gates* verificables y métricas de calidad.

### 3.2. Pruebas de Integración (`15%` de la rúbrica — mínimo 5 escenarios diferenciados)
- **`REQ-INT-01` (Reserva exitosa):** `Booking API` consulta disponibilidad en `Inventory API`, solicita reserva, retorna `201` con reserva `CONFIRMED` y la habitación pasa a `available: false` en `Inventory API`.
- **`REQ-INT-02` (Habitación no disponible):** `Booking API` rechaza la reserva sobre una habitación sin disponibilidad con `409 ROOM_UNAVAILABLE` y no registra reserva confirmada.
- **`REQ-INT-03` (Habitación inexistente):** `Booking API` propaga de forma controlada el `404 ROOM_NOT_FOUND` proveniente de `Inventory API`.
- **`REQ-INT-04` (Datos inválidos):** `Booking API` rechaza solicitudes inválidas con `400 VALIDATION_ERROR` sin invocar innecesariamente a `Inventory API`.
- **`REQ-INT-05` (Fallo de dependencia):** Ante indisponibilidad de `Inventory API`, `Booking API` responde de forma controlada con `503 INVENTORY_SERVICE_UNAVAILABLE` y no crea reservas confirmadas.
- **`REQ-INT-06` (Valor agregado — Concurrencia):** Ante doble intento simultáneo de reserva sobre la misma habitación disponible, solo una solicitud se confirma (`201`) y la otra se rechaza (`409`), sin generar reservas duplicadas ni estado inconsistente.

### 3.3. Pruebas de Contrato (`15%` de la rúbrica — mínimo 5 contratos verificables)
Relación real en código: **`Booking API` (Consumidor)** $\rightarrow$ **`Inventory API` (Proveedor)**.
- **`REQ-CON-01`:** Contrato de consulta de disponibilidad exitosa (`GET /rooms/:id/availability` $\rightarrow$ `200`, `roomId`, `available`, `checkedAt` ISO-8601).
- **`REQ-CON-02`:** Contrato de consulta de disponibilidad de habitación inexistente (`GET /rooms/:id/availability` $\rightarrow$ `404`, `{ error: { code: "ROOM_NOT_FOUND", message } }`).
- **`REQ-CON-03`:** Contrato de conflicto por habitación no disponible al reservar (`POST /rooms/:id/reserve` $\rightarrow$ `409`, `{ error: { code: "ROOM_UNAVAILABLE", message } }`).
- **`REQ-CON-04`:** Contrato de reserva de inventario exitosa (`POST /rooms/:id/reserve` $\rightarrow$ `200`, `{ roomId, reserved: true, status: "HELD" }`).
- **`REQ-CON-05`:** Contrato de respuesta de error estable del proveedor en reserva (`POST /rooms/:id/reserve` $\rightarrow$ `404` estructura `{ error: { code, message } }`) + verificación de detección de ruptura de contrato (*breaking change*) ejecutable en CI/CD.

### 3.4. Pruebas UI / E2E (`15%` de la rúbrica — mínimo 5 escenarios E2E)
- **`REQ-UI-01`:** La pantalla carga, confirma servicios operativos y muestra las habitaciones con su estado real (`R101` y `R102` disponibles; `R103` no disponible).
- **`REQ-UI-02`:** La habitación no disponible (`R103`) no aparece como opción seleccionable en el formulario de nueva reserva.
- **`REQ-UI-03`:** Un usuario completa una reserva válida y recibe confirmación visible (`Reserva Bxxxx confirmada correctamente.`).
- **`REQ-UI-04`:** Una solicitud inválida o incompleta presenta validación comprensible al usuario y no crea reserva.
- **`REQ-UI-05`:** Tras confirmar una reserva, la habitación cambia a `"No disponible"`, desaparece del selector y la reserva aparece en `"Reservas registradas"`.

### 3.5. Pruebas de Rendimiento con k6 (`20%` de la rúbrica — mínimo 4 escenarios)
- **`REQ-PERF-01` (Smoke):** `1 VU` durante `1 min` verificando salud funcional de endpoints de consulta y reserva.
- **`REQ-PERF-02` (Load):** Ramp-up hasta `20 VUs` (`5–8 min`) evaluando carga esperada y estabilidad.
- **`REQ-PERF-03` (Stress):** Incrementos escalonados hasta `40–60 VUs` (`8–10 min`) identificando degradación y límites.
- **`REQ-PERF-04` (Spike):** Pico abrupto hasta `40 VUs` (`3–5 min`) evaluando reacción y recuperación.
- **`REQ-PERF-05` (Thresholds e Informe Técnico):** Umbrales explícitos (`http_req_failed < 1%`, `p95 GET < 800 ms`, `p95 Booking < 1500 ms`), separación de métricas de consulta vs reserva, reporte de `http_req_duration`, `http_req_failed`, `http_reqs`, `checks`, análisis de cuellos de botella y recomendaciones.

### 3.6. Resiliencia Complementaria (Alcance transversal Módulo 7)
- **`REQ-RES-01`:** Validación acotada de caída y posterior recuperación (*recovery*) de `Inventory API` comprobando restauración completa del flujo de reservas.
- **`REQ-RES-02`:** Evaluación experimental y documental de timeouts en `fetch`, patrón *Check-Then-Act* e implicaciones de falta de idempotencia ante reintentos.

### 3.7. Pipeline CI/CD y Documentación (`15% + 5%` de la rúbrica)
- **`REQ-CICD-01`:** Workflow de GitHub Actions activado en `pull_request` hacia `main` y `push` a `main` (más `workflow_dispatch`), con Node.js 20+ e instalación reproducible (`npm ci`).
- **`REQ-CICD-02`:** Ejecución automatizada de validación/build, pruebas de integración, verificación de contratos, pruebas UI headless y smoke test de rendimiento con k6.
- **`REQ-CICD-03`:** *Quality Gates* bloqueantes si falla cualquier suite obligatoria o threshold del smoke test, más publicación de reportes/evidencias como *artifacts*.
- **`REQ-CICD-04`:** Evidencia comprobable de ejecución exitosa y ejecución fallida bloqueada por *Quality Gate* (y compuerta segura para despliegue opcional).
- **`REQ-DOC-01`:** `README.md` claro con arquitectura, instalación y comandos exactos para reproducir todas las suites y reportes.
- **`REQ-DOC-02`:** Auditoría final independiente (`FINAL-REVIEW.md` y `FINAL-REPORT.md`) con trazabilidad completa y estatus verídico de ejecución.

---

## 4. Inventario Compartido de Servicios e Interfaces (*Shared Interface Contract*)

> **Regla obligatoria para todos los especialistas:** Ningún skill puede inventar rutas, campos ni códigos HTTP fuera de este inventario verificado directamente contra `src/*.js` y `public/app.js`.

### 4.1. Datos Iniciales en Memoria (`src/inventory.js`)

| `id` | `name` | `type` | `pricePerNight` | `capacity` | `available` inicial |
| :--- | :--- | :--- | :---: | :---: | :---: |
| `R101` | `Suite Andina` | `Suite` | `120` | `2` | `true` |
| `R102` | `Habitación Ejecutiva` | `Doble` | `85` | `2` | `true` |
| `R103` | `Habitación Familiar` | `Familiar` | `150` | `4` | `false` |

### 4.2. Inventory API — Proveedor (`http://localhost:4001`)

| Método y Ruta | Consumidores Reales | Request | Respuestas y Códigos HTTP Exactos | Efectos Secundarios / Idempotencia |
| :--- | :--- | :--- | :--- | :--- |
| `GET /health` | Operador / Orquestador de tests | Sin body | `200`: `{ "service": "inventory-api", "status": "UP" }` | Solo lectura, idempotente. |
| `GET /rooms` | `Gateway` (`/api/inventory/rooms`) $\leftarrow$ `UI` | Sin body | `200`: `{ "data": [ { "id", "name", "type", "pricePerNight", "capacity", "available" } ] }` | Solo lectura, idempotente. |
| `GET /rooms/:id` | Disponible vía `Gateway` | Param `:id` | `200`: `{ "data": { ...room } }`<br>`404`: `{ "error": { "code": "ROOM_NOT_FOUND", "message": "Habitación no encontrada" } }` | Solo lectura, idempotente. |
| `GET /rooms/:id/availability` | **`Booking API`** (`POST /bookings`) y `Gateway` | Param `:id` | `200`: `{ "roomId": "R101", "available": true, "checkedAt": "<ISO-8601>" }`<br>`404`: `{ "error": { "code": "ROOM_NOT_FOUND", "message": "Habitación no encontrada" } }` | Solo lectura (`checkedAt` dinámico). |
| `POST /rooms/:id/reserve` | **`Booking API`** (`POST /bookings`) y `Gateway` | Param `:id`, sin body requerido | `200`: `{ "roomId": "R101", "reserved": true, "status": "HELD" }`<br>`404`: `{ "error": { "code": "ROOM_NOT_FOUND", "message": "Habitación no encontrada" } }`<br>`409`: `{ "error": { "code": "ROOM_UNAVAILABLE", "message": "La habitación no está disponible" } }` | **Muta estado en memoria** (`room.available = false`). **No idempotente** (segunda llamada devuelve `409`). |

### 4.3. Booking API — Consumidor de Inventory (`http://localhost:4002`)

| Método y Ruta | Consumidores Reales | Request | Respuestas y Códigos HTTP Exactos | Efectos Secundarios / Idempotencia |
| :--- | :--- | :--- | :--- | :--- |
| `GET /health` | Operador / Orquestador de tests | Sin body | `200`: `{ "service": "booking-api", "status": "UP" }` | Solo lectura, idempotente. |
| `GET /bookings` | `Gateway` (`/api/bookings/bookings`) $\leftarrow$ `UI` | Sin body | `200`: `{ "data": [ { "id", "customerName", "roomId", "nights", "status", "createdAt" } ] }` | Solo lectura, idempotente. |
| `POST /bookings` | `Gateway` (`/api/bookings/bookings`) $\leftarrow$ `UI` | JSON: `{ "customerName": string, "roomId": string, "nights": integer (1..30) }` | `201`: `{ "data": { "id": "B0001", "customerName": "<trimmed>", "roomId": "R101", "nights": 2, "status": "CONFIRMED", "createdAt": "<ISO-8601>" } }`<br>`400`: `{ "error": { "code": "VALIDATION_ERROR", "message": "customerName, roomId y nights (1-30) son obligatorios" } }`<br>`404`: `{ "error": { "code": "ROOM_NOT_FOUND", "message": "Habitación no encontrada" } }`<br>`409`: `{ "error": { "code": "ROOM_UNAVAILABLE", "message": "La habitación no está disponible" } }`<br>`503`: `{ "error": { "code": "INVENTORY_SERVICE_UNAVAILABLE", "message": "No fue posible comunicarse con Inventario" } }` | **Muta estado en ambos servicios:** marca `available = false` en `Inventory` e inserta reserva `Bxxxx` en `bookings`. **No idempotente**. |

### 4.4. Gateway + Frontend (`http://localhost:3000`)

- `GET /` $\rightarrow$ sirve `public/index.html` (`200 text/html`).
- `GET /api/health` $\rightarrow$ `200`: `{ "service": "reserva360-gateway", "status": "UP" }` *(Nota: verifica únicamente el proceso Gateway, no la salud profunda de Inventory o Booking)*.
- `/api/inventory/*` $\rightarrow$ proxy hacia `INVENTORY_URL/*` (ej. `/api/inventory/rooms` $\rightarrow$ `http://localhost:4001/rooms`). Si `Inventory API` está caído: `503` `{ "error": { "code": "UPSTREAM_UNAVAILABLE", "message": "Servicio temporalmente no disponible" } }`.
- `/api/bookings/*` $\rightarrow$ proxy hacia `BOOKING_URL/*` (ej. `/api/bookings/bookings` $\rightarrow$ `http://localhost:4002/bookings`). Si `Booking API` está caído: `503` `UPSTREAM_UNAVAILABLE`.

---

## 5. Hallazgos Técnicos y Defectos Latentes Detectados en la Inspección Estática

Sin modificar el código fuente de negocio de la aplicación entregada (respetando la regla de preservación de arquitectura base), se documentan los siguientes hallazgos reales del código para guiar el diseño de pruebas y el informe final:

1. **`FINDING-01` (Defecto latente de validación con `roomId` vacío en `src/booking.js:13-14`):**
   - La validación comprueba `typeof roomId !== "string"`, pero omite `!roomId.trim()`. Si un cliente API envía `roomId: ""`, la validación de entrada no lo rechaza con `400`; en su lugar invoca `GET /rooms//availability` en `Inventory API`, el cual devuelve un `404` HTML por defecto de Express, haciendo fallar `availabilityResponse.json()` y provocando que `catch (_error)` devuelva erróneamente `503 INVENTORY_SERVICE_UNAVAILABLE`.
2. **`FINDING-02` (Agotamiento inmediato del stock en memoria):**
   - Solo existen **2 habitaciones disponibles** (`R101` y `R102`) y no hay endpoint de reinicio ni liberación. Esto obliga a aislar suites funcionales reiniciando procesos en puertos efímeros, y explica por qué bajo pruebas de carga con `k6` toda solicitud `POST /bookings` posterior a las dos primeras reservas recibe `409 ROOM_UNAVAILABLE`.
3. **`FINDING-03` (Ausencia de timeouts en llamadas entre servicios):**
   - `src/booking.js` y `src/gateway.js` invocan `fetch()` nativo sin `AbortSignal.timeout(...)`, quedando vulnerables a agotamiento de conexiones si `Inventory API` sufre degradación de latencia sin cerrar el socket.
4. **`FINDING-04` (Reescritura inefectiva de `req.path` en `src/gateway.js:24,28`):**
   - En Express 4, `req.path` es un *getter* calculado desde `req.url`; asignarle valor en modo no estricto no surte efecto si alguien invoca `/api/inventory` sin `/rooms`. Las rutas utilizadas por `public/app.js` (`/api/inventory/rooms` y `/api/bookings/bookings`) funcionan correctamente porque `req.url` ya conserva el sub-path esperado.
5. **`FINDING-05` (Healthcheck superficial en Gateway):**
   - `GET /api/health` responde `UP` aunque `Inventory API` o `Booking API` estén caídos; la UI recién detecta la caída al ejecutar `loadRooms()` o `loadBookings()`.

---

## 6. Supuestos Declarados y Decisiones de Arquitectura de QA

- **Autenticación/Autorización:** La aplicación no implementa autenticación; todas las pruebas operan sin cabeceras `Authorization`.
- **Datos sintéticos:** Se emplearán exclusivamente nombres ficticios (`Ana Pérez`, `Carlos Gómez`, etc.) sin datos personales reales.
- **Stack de herramientas seleccionado (compatible con Node 22 y Windows/Linux CI):**
  - *Test Runner para Integración, Contratos y Resiliencia:* **Vitest** (rápido, soporte nativo de `fetch` en Node 20+, reportes JUnit/JSON limpios y ejecución aislada).
  - *Contract Testing:* **Pact JS (`@pact-foundation/pact`)** para validación real *Consumer-Driven Contract* (`Booking API` $\rightarrow$ `Inventory API`) y verificación contra el proveedor real.
  - *UI / E2E Testing:* **Playwright (`@playwright/test`)** con Page Object Model, selectores accesibles por rol/label y reportes HTML/trazas.
  - *Performance Testing:* **Grafana k6** (`v2.4.0` local y `grafana/setup-k6-action` en GitHub Actions).
  - *CI/CD:* **GitHub Actions** (`.github/workflows/qa.yml`).
- **Preguntas abiertas (`OPEN QUESTIONS`):** Ninguna bloqueante; el enunciado oficial y el código fuente son completos y consistentes para ejecutar todas las fases.
