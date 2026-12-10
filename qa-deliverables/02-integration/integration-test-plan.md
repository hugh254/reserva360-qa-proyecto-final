# Plan y Evidencia de Pruebas de Integración — Reserva360

- **Proyecto:** Reserva360 (`reserva360-proyecto-final` v1.0.0)
- **Skill especialista:** `qa-integration-testing`
- **Archivo de pruebas ejecutable:** `tests/integration/booking-inventory.integration.test.js`
- **Orquestador de procesos aislados:** `tests/helpers/service-runner.js`
- **Comando de ejecución:** `npm run test:integration`
- **Estado verificado:** **`PASS (7/7 pruebas aprobadas)`**

---

## 1. Arquitectura y Frontera Real Evaluada

En cumplimiento estricto de las reglas de pruebas de integración, **ninguno de los servicios bajo prueba (`Booking API` ni `Inventory API`) fue sustituido por mocks**.

Cada escenario (`beforeEach` / `afterEach`) levanta dos procesos reales de Node.js/Express (`src/inventory.js` y `src/booking.js`) en puertos locales efímeros libres (`127.0.0.1:<ephemeral>`), sincronizados mediante *readiness polling* sobre `GET /health` (`status: "UP"`) sin esperas fijas arbitrarias. Esto garantiza:
1. Comunicación HTTP/TCP auténtica entre `Booking API` (consumidor) e `Inventory API` (proveedor).
2. Estado inicial determinístico (`R101=true`, `R102=true`, `R103=false`, `bookings=[]`) sin contaminar pruebas adyacentes.
3. Liberación inmediata de procesos y puertos al concluir cada caso.

> *Uso etiquetado de instrumentación auxiliar:* Únicamente en `INT-05` se interpone un **proxy contador transparente** (`node:http`) delante de la instancia real de `Inventory API` con el único fin de demostrar cuantitativamente (`inventoryHitCount === 0`) que `Booking API` rechaza datos inválidos sin generar tráfico innecesario hacia `Inventory API`. En `INT-06` la falla de dependencia se provoca deteniendo el proceso real de `Inventory API` (`await inventory.stop()`).

---

## 2. Matriz Detallada de Escenarios Ejecutados

| ID Escenario | Requisito / Riesgo | Configuración Previa (*Setup*) | Pasos Ejecutados | Resultado Esperado | Resultado Obtenido | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **`INT-01`** | `REQ-INT-01` / `RSK-01` | `Inventory` y `Booking` activos con datos limpios (`R101` disponible). | 1. Verificar `GET /rooms/R101/availability` (`available: true`).<br>2. Enviar `POST /bookings` con `{ customerName: "  Ana Pérez  ", roomId: "R101", nights: 3 }`.<br>3. Consultar disponibilidad/detalle en `Inventory` y listado `GET /bookings` en `Booking`. | `HTTP 201` con `id: "B0001"`, `customerName: "Ana Pérez"` (`trim`), `status: "CONFIRMED"`; `R101` pasa a `available: false` en `Inventory` y existe 1 reserva en `Booking`. | Exactamente `HTTP 201`, mutación confirmada en `Inventory` (`available: false`) y 1 registro en `Booking` (`1397 ms`). | **`PASS`** |
| **`INT-02`** | `REQ-INT-02` / `RSK-01` | Servicios limpios (`R103` inicia con `available: false`). | 1. Enviar `POST /bookings` para `R103` (`2` noches).<br>2. Consultar `GET /bookings`. | `HTTP 409` con `{ error: { code: "ROOM_UNAVAILABLE", message: "La habitación no está disponible" } }` y `0` reservas creadas. | `HTTP 409 ROOM_UNAVAILABLE` y `data: []` en `GET /bookings` (`1069 ms`). | **`PASS`** |
| **`INT-03`** | `REQ-INT-02` / `RSK-01` | Servicios limpios (`R101` disponible). | 1. Confirmar primera reserva en `R101` (`Ana Pérez` $\rightarrow$ `201`).<br>2. Intentar segunda reserva secuencial en `R101` (`Luis Torres`).<br>3. Consultar `GET /bookings`. | Primera solicitud `201`; segunda rechazada con `409 ROOM_UNAVAILABLE`; solo permanece registrada la reserva de `Ana Pérez`. | `201` seguido de `409`; `GET /bookings` conserva únicamente 1 registro (`1224 ms`). | **`PASS`** |
| **`INT-04`** | `REQ-INT-03` / `RSK-02` | Servicios limpios. | 1. Enviar `POST /bookings` con habitación inexistente `roomId: "R999"`.<br>2. Consultar `GET /bookings`. | `Booking API` propaga `HTTP 404` con `{ error: { code: "ROOM_NOT_FOUND", message: "Habitación no encontrada" } }`; `0` reservas creadas. | `HTTP 404 ROOM_NOT_FOUND` propagado limpiamente y `0` reservas (`2175 ms`). | **`PASS`** |
| **`INT-05`** | `REQ-INT-04` / `RSK-05` | `Booking` conectado a `Inventory` real a través de proxy espía contador (`inventoryHitCount = 0`). | Enviar 5 payloads inválidos (`customerName: "   "`, `nights: 0`, `nights: 31`, `nights: 2.5`, `roomId: null`). | Todos responden `HTTP 400 VALIDATION_ERROR` y `inventoryHitCount` permanece en `0`. | `5/5` rechazados con `400 VALIDATION_ERROR` y `inventoryHitCount === 0` (`1591 ms`). | **`PASS`** |
| **`INT-06`** | `REQ-INT-05` / `RSK-03` | `Inventory` es detenido explícitamente (`inventory.stop()`) dejando `Booking` activo. | 1. Enviar `POST /bookings` válido (`R101`, `2` noches).<br>2. Consultar `GET /bookings`. | `HTTP 503` con `{ error: { code: "INVENTORY_SERVICE_UNAVAILABLE", message: "No fue posible comunicarse con Inventario" } }` y `0` reservas creadas. | `HTTP 503 INVENTORY_SERVICE_UNAVAILABLE` y `data: []` (`1358 ms`). | **`PASS`** |
| **`INT-07`** *(Bonus)* | `REQ-INT-06` / `RSK-01` | Servicios limpios (`R102` disponible). | Lanzar `Promise.all` con `5` solicitudes `POST /bookings` concurrentes sobre `R102`. | Exactamente `1` respuesta `201` y `4` respuestas `409`; `GET /bookings` registra solo `1` reserva y `R102` queda `available: false`. | `1x 201` + `4x 409`; exactamente `1` reserva `B0001` confirmada sin sobreventa (`1096 ms`). | **`PASS`** |

---

## 3. Evidencia Real de Ejecución

### 3.1. Comando Ejecutado
```bash
npm run test:integration
```

### 3.2. Salida Observada (Vitest v5.1.2)
```text
> reserva360-proyecto-final@1.0.0 test:integration
> vitest run tests/integration

 RUN  v5.1.2 C:/Users/ASUS/Documents/Proyectos/JS/Modulo-7-lab7/Reserva360

 ✓ tests/integration/booking-inventory.integration.test.js (7 tests) 9915ms
   ✓ Integración Booking API <-> Inventory API (Reserva360) (7)
     ✓ INT-01 (REQ-INT-01): confirma una reserva exitosa sobre habitación disponible y actualiza el inventario real 1397ms
     ✓ INT-02 (REQ-INT-02): rechaza reservar una habitación inicialmente no disponible (R103) con 409 y sin crear reserva 1069ms
     ✓ INT-03 (REQ-INT-02): impide reservar por segunda vez una habitación ya confirmada (R101 -> 201 luego 409) 1224ms
     ✓ INT-04 (REQ-INT-03): propaga de forma controlada HTTP 404 ROOM_NOT_FOUND cuando la habitación no existe 2175ms
     ✓ INT-05 (REQ-INT-04): rechaza datos inválidos con 400 VALIDATION_ERROR sin invocar innecesariamente a Inventory API 1591ms
     ✓ INT-06 (REQ-INT-05): responde 503 INVENTORY_SERVICE_UNAVAILABLE y no confirma reservas cuando Inventory API cae 1358ms
     ✓ INT-07 (REQ-INT-06 Bonus Concurrencia): ante solicitudes simultáneas sobre la misma habitación (R102) confirma solo una y evita sobreventa 1096ms

 Test Files  1 passed (1)
      Tests  7 passed (7)
   Duration  10.55s
```

---

## 4. Observaciones Técnicas y Trazabilidad de Hallazgos

- **Superación del piso mínimo:** Se implementaron y verificaron **7 escenarios diferenciados** (frente al mínimo exigido de 5), incluyendo el escenario adicional de concurrencia sugerido en la sección 5.2 del enunciado.
- **Nota sobre `FINDING-01` (`roomId: ""`):** Tal como se documentó en `assignment-analysis.md`, `src/booking.js` valida correctamente tipos no string (`roomId: null`) con `400`, pero carece de `!roomId.trim()`. Este defecto latente del código base se reportará formalmente en la sección de defectos detectados del informe final (`FINAL-REPORT.md`) sin modificar silenciosamente `src/booking.js`.
