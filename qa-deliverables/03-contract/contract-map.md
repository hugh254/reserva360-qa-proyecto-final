# Mapa de Contratos Consumidor–Proveedor y Evidencia de Verificación (Pact) — Reserva360

- **Proyecto:** Reserva360 (`reserva360-proyecto-final` v1.0.0)
- **Skill especialista:** `qa-contract-testing`
- **Herramienta:** Pact JS (`@pact-foundation/pact` v17.1.4 — *Consumer-Driven Contract Testing*)
- **Artefactos ejecutables:**
  - Consumidor: `tests/contract/booking.consumer.pact.test.js`
  - Proveedor + Prueba de ruptura: `tests/contract/inventory.provider.pact.test.js`
  - Contrato generado: `pacts/booking-api-inventory-api.json`
- **Comandos:** `npm run test:contract` (`test:contract:consumer` + `test:contract:provider`)
- **Estado verificado:** **`PASS` (`6/6` interacciones de consumidor + `2/2` verificaciones de proveedor)**

---

## 1. Identificación de la Relación Real Consumidor $\rightarrow$ Proveedor

A partir de la inspección directa del código fuente (`src/booking.js` líneas 21–30), existe una única frontera HTTP servicio-a-servicio en el backend de Reserva360:

- **Consumidor (`booking-api`):** Depende de dos operaciones REST expuestas por `Inventory API` durante el procesamiento de `POST /bookings`:
  1. `GET /rooms/:id/availability` (línea 21): Requiere leer el booleano `available` cuando responde `200` o propagar el código y cuerpo de error (`404`) cuando `!availabilityResponse.ok`.
  2. `POST /rooms/:id/reserve` (línea 28): Requiere confirmar el bloqueo de la habitación (`200`) o propagar el conflicto/error (`409` / `404`) cuando `!reserveResponse.ok`.
- **Proveedor (`inventory-api`):** Implementado en `src/inventory.js` (líneas 18–29), propietario de las rutas `/rooms/:id/availability` y `/rooms/:id/reserve`.

> *Justificación de herramienta (Pact frente a OpenAPI o JSON Schema suelto):* El repositorio base no posee una especificación OpenAPI mantenida. Implementar **Pact (*Consumer-Driven Contracts*)** garantiza que el contrato nazca de las expectativas reales del consumidor (`booking-api`), genere un artefacto JSON versionable (`pacts/booking-api-inventory-api.json`) con reglas de tipado/formato (`matchingRules`) y se verifique de forma autónoma contra el proceso real del proveedor (`inventory-api`), sin confundir pruebas de contrato con simples pruebas de integración.

---

## 2. Mapa de Operaciones y Reglas del Contrato (`pacts/booking-api-inventory-api.json`)

| ID Contrato | Requisito | Consumidor $\rightarrow$ Proveedor | Estado del Proveedor (*Given*) | Request (Método y Ruta) | Respuesta Esperada y *Matchers* Pact | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **`CON-01`** | `REQ-CON-01` | `booking-api` $\rightarrow$ `inventory-api` | La habitación `R101` existe y está disponible | `GET /rooms/R101/availability` | `HTTP 200` · `Content-Type: application/json*`<br>`{ roomId: equal("R101"), available: equal(true), checkedAt: iso8601DateTimeWithMillis }` | **`PASS`** |
| **`CON-02`** | `REQ-CON-02` | `booking-api` (proceso real) $\rightarrow$ `inventory-api` | La habitación `R999` no existe en el catálogo | `GET /rooms/R999/availability` | `HTTP 404` · `Content-Type: application/json*`<br>`{ error: { code: equal("ROOM_NOT_FOUND"), message: string } }` | **`PASS`** |
| **`CON-03`** | `REQ-CON-03` | `booking-api` $\rightarrow$ `inventory-api` | La habitación `R103` existe pero no está disponible | `POST /rooms/R103/reserve` | `HTTP 409` · `Content-Type: application/json*`<br>`{ error: { code: equal("ROOM_UNAVAILABLE"), message: string } }` | **`PASS`** |
| **`CON-04`** | `REQ-CON-04` | `booking-api` $\rightarrow$ `inventory-api` | La habitación `R102` existe y está disponible para reservar | `POST /rooms/R102/reserve` | `HTTP 200` · `Content-Type: application/json*`<br>`{ roomId: equal("R102"), reserved: equal(true), status: equal("HELD") }` | **`PASS`** |
| **`CON-05`** | `REQ-CON-05` | `booking-api` $\rightarrow$ `inventory-api` | Se intenta reservar una habitación inexistente `R999` | `POST /rooms/R999/reserve` | `HTTP 404` · `Content-Type: application/json*`<br>`{ error: { code: equal("ROOM_NOT_FOUND"), message: string } }` | **`PASS`** |
| **`CON-06`** *(Extra)* | Complementario | `booking-api` (proceso real) $\rightarrow$ `inventory-api` | La habitación `R103` está ocupada al consultar disponibilidad | `GET /rooms/R103/availability` | `HTTP 200` · `Content-Type: application/json*`<br>`{ roomId: equal("R103"), available: equal(false), checkedAt: iso8601DateTimeWithMillis }` | **`PASS`** |

---

## 3. Verificación del Proveedor y Prueba Negativa de Ruptura (*Breaking Change*)

En `tests/contract/inventory.provider.pact.test.js` se ejecutan dos verificaciones complementarias:

1. **`PROV-01` — Verificación contra `Inventory API` real (`src/inventory.js`):**
   - Levanta una instancia limpia de `src/inventory.js` en un puerto efímero y ejecuta Pact `Verifier` contra `pacts/booking-api-inventory-api.json`.
   - Comprueba que las **6 interacciones** coinciden en código HTTP, cabecera `Content-Type` y esquema/reglas de cuerpo JSON.
2. **`PROV-02` — Demostración automatizada de detección de *Breaking Changes* (`REQ-CON-05`):**
   - Levanta un proveedor simulado incompatible que introduce tres rupturas típicas de evolución de APIs:
     - Renombra `available` por `isAvailable` y elimina `checkedAt` en `GET /rooms/R101/availability`.
     - Cambia el valor semántico `status: "HELD"` por `"BOOKED"` en `POST /rooms/R102/reserve`.
     - Sustituye la envoltura `{ error: { code, message } }` por `{ message: "..." }` en respuestas `404`/`409`.
   - Ejecuta el mismo `Verifier` de Pact y comprueba mediante aserción (`rejects.toThrow()`) que la verificación **rechaza el cambio incompatible**, impidiendo su integración en CI/CD.

---

## 4. Política de Versionado y Compatibilidad Hacia Atrás (*Backward Compatibility*)

- **Cambios compatibles permitidos en `inventory-api` (no rompen el pacto):** Agregar nuevos campos opcionales en las respuestas JSON (Pact valida que los campos requeridos por `booking-api` sigan presentes con sus tipos y valores esperados, aplicando la Ley de Postel).
- **Cambios incompatibles bloqueados por `QG-03`:** Eliminar o renombrar `roomId`, `available`, `checkedAt`, `reserved`, `status` o `error.code`; alterar los literales de estado/código (`"HELD"`, `"ROOM_NOT_FOUND"`, `"ROOM_UNAVAILABLE"`); o modificar los códigos HTTP `200`, `404` y `409`.

---

## 5. Evidencia Real de Ejecución

### 5.1. Comando Ejecutado
```bash
npm run test:contract
```

### 5.2. Resumen de Salida Observada
```text
> reserva360-proyecto-final@1.0.0 test:contract
> npm run test:contract:consumer && npm run test:contract:provider

 ✓ tests/contract/booking.consumer.pact.test.js (6 tests) 1398ms
   Test Files  1 passed (1)
        Tests  6 passed (6)

Verifying a pact between booking-api and inventory-api
  una consulta GET de disponibilidad para la habitación disponible R101
    returns a response which
      has status code 200 (OK)
      includes headers "Content-Type" with value "application/json; charset=utf-8" (OK)
      has a matching body (OK)
  una consulta GET de disponibilidad para la habitación ocupada R103 -> 200 (OK)
  una consulta GET de disponibilidad para una habitación inexistente R999 -> 404 (OK)
  una solicitud POST para reservar la habitación disponible R102 -> 200 (OK)
  una solicitud POST para reservar la habitación no disponible R103 -> 409 (OK)
  una solicitud POST para reservar una habitación inexistente R999 -> 404 (OK)

[PROV-02 Negative Test - Breaking Changes Caught]:
  1.1) $ -> Actual map is missing the following keys: available, checkedAt
  3.1) $ -> Actual map is missing the following keys: error
  4.1) $.status -> Expected 'BOOKED' (String) to be equal to 'HELD' (String)

 ✓ tests/contract/inventory.provider.pact.test.js (2 tests) 782ms
   Test Files  1 passed (1)
        Tests  2 passed (2)
```
