# Informe y Matriz de Pruebas de Resiliencia y Tolerancia a Fallos — Reserva360

- **Proyecto:** Reserva360 (`reserva360-proyecto-final` v1.0.0)
- **Skill especialista:** `qa-resilience-testing`
- **Suite ejecutable:** `tests/resilience/fault-tolerance.test.js`
- **Comando de ejecución:** `npm run test:resilience`
- **Estado verificado:** **`PASS (5/5 experimentos acotados aprobados en 10.73s)`**

> *Alcance y declaración de veracidad:* Todos los experimentos son simulaciones acotadas ejecutadas exclusivamente contra instancias locales aisladas (`127.0.0.1`). Sus resultados caracterizan el comportamiento real del código entregado ante fallos de dependencia y permiten identificar brechas concretas de diseño, sin reclamar resiliencia de grado productivo.

---

## 1. Dependencias Críticas y Modos de Fallo Identificados en Código

| Frontera de Dependencia | Evidencia en Código | Comportamiento Actual ante Fallo | Riesgo / Modo de Fallo |
| :--- | :--- | :--- | :--- |
| **`Booking API` $\rightarrow$ `Inventory API`** | `src/booking.js:20-44` (`try { await fetch(...) } catch { 503 }`) | Si la conexión TCP es rechazada, captura la excepción y devuelve `503 INVENTORY_SERVICE_UNAVAILABLE` sin insertar en `bookings`. | **Positivo:** Degradación limpia ante caída total.<br>**Brecha:** Sin `AbortSignal.timeout()`, una dependencia colgada retiene la petición indefinidamente. |
| **`Gateway` $\rightarrow$ `Inventory` / `Booking`** | `src/gateway.js:10-21` (`proxy()` con `try/catch -> 503 UPSTREAM_UNAVAILABLE`) | Falla por ruta independiente (`/api/inventory` vs `/api/bookings`). | **Positivo:** Si cae `Booking`, el catálogo `/api/inventory/rooms` sigue operativo.<br>**Brecha:** Sin timeouts ni *circuit breaker*. |
| **Endpoints `/health` y `/api/health`** | `src/gateway.js:31`, `src/booking.js:9`, `src/inventory.js:11` | Retornan `{ status: "UP" }` estático sin verificar dependencias aguas abajo (*shallow healthcheck*). | Un balanceador u orquestador externo vería `UP` aunque `Inventory API` esté caído y el `100%` de reservas falle con `503`. |
| **Mutaciones `POST /bookings` y `POST /reserve`** | `src/inventory.js:23-29`, `src/booking.js:11-45` | Mutan memoria inmediatamente sin aceptar `Idempotency-Key` ni compensación. | Un timeout ambiguo después de `POST /reserve` deja la habitación bloqueada (`HELD`) sin confirmación recibida por el cliente. |

---

## 2. Matriz de Experimentos de Resiliencia Acotados

| ID | Hipótesis | Alcance de Inyección | Comportamiento Esperado | Señal Observable | Rollback y Límite de Seguridad | Resultado Real |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **`RES-01`** | Si `Inventory API` cae abruptamente, `Booking API` rechaza nuevas reservas con `503` sin corromper estado y se recupera sin reinicio cuando `Inventory` vuelve. | Terminación controlada (`SIGTERM`) del proceso hijo `inventory.js` aislado. | `201` pre-fallo $\rightarrow$ `503 INVENTORY_SERVICE_UNAVAILABLE` durante caída (`bookings.length` intacto) $\rightarrow$ `201` post-restauración. | Código HTTP `503`, payload `error.code`, conteo en `GET /bookings` y `/health` superficial en `200 UP`. | Re-arranque inmediato en el mismo puerto efímero; timeout máximo de test `20s`. | **`PASS`** (`1772 ms`) |
| **`RES-02`** | Si `Booking API` cae, `Gateway` aísla la falla devolviendo `503` solo en `/api/bookings/*` mientras mantiene funcional el catálogo `/api/inventory/rooms`. | Terminación controlada del proceso `booking.js` aislado manteniendo `gateway` e `inventory` vivos. | `GET /api/inventory/rooms` responde `200` (3 habitaciones); `/api/bookings/bookings` responde `503 UPSTREAM_UNAVAILABLE`; al restaurar `Booking`, `POST` vuelve a `201`. | Respuestas diferenciadas `200` vs `503` en el mismo `Gateway`. | Restauración de `booking.js` y `stopAll()` garantizado en `afterEach`. | **`PASS`** (`2579 ms`) |
| **`RES-03`** | Ante un error transitorio `HTTP 500` de `Inventory`, `Booking API` no colapsa ni guarda reservas fantasma, permitiendo éxito en un intento posterior. | Stub HTTP local que inyecta exactamente un `500` JSON en la 1.ª llamada y se normaliza en la 2.ª. | 1.ª solicitud propaga `500` con `0` reservas creadas; 2.ª solicitud responde `201 CONFIRMED` con `1` reserva. | Estado HTTP `500` $\rightarrow$ `201` y longitud de `GET /bookings`. | Cierre automático del stub local; inyección limitada a `1` petición. | **`PASS`** (`1277 ms`) |
| **`RES-04`** | Como `Booking API` carece de timeout en `fetch()`, una latencia upstream de `450 ms` por salto acumula `~900 ms+` y obliga al cliente a imponer su propio timeout. | Stub HTTP local con retardo acotado fijo de `450 ms` por operación. | Cliente con `AbortSignal.timeout(250)` aborta; cliente sin timeout espera $\ge 820\text{ ms}$ hasta completar los 2 saltos. | Excepción `TimeoutError`/`AbortError` en cliente protegido y medición `elapsedMs` en `Booking API`. | Retardo acotado a `450 ms` (sin bloqueos infinitos) y cierre en `afterEach`. | **`PASS`** (`1686 ms`) |
| **`RES-05`** | Un reintento ciego tras un timeout ocurrido *después* de `POST /rooms/:id/reserve` falla con `409` por falta de idempotencia. | Proxy local hacia `Inventory` real que demora `500 ms` la respuesta de `POST /reserve` tras aplicar la mutación. | El cliente corta a `200 ms`, pero `R101` ya quedó bloqueada; el reintento inmediato choca con `409 ROOM_UNAVAILABLE`. | Aborto del 1.er request seguido de `409 ROOM_UNAVAILABLE` en el reintento. | Demora acotada a `500 ms` únicamente en `127.0.0.1` y limpieza total de procesos. | **`PASS`** (`2872 ms`) |

---

## 3. Evaluación de Patrones de Resiliencia e Idempotencia en Reserva360

Para evitar recomendaciones genéricas o contraproducentes, se distingue la aplicabilidad exacta de cada patrón sobre la arquitectura inspeccionada:

1. **Timeouts (`AbortSignal.timeout`):**
   - *Estado actual:* **Ausente (`GAP-RES-01`)**.
   - *Recomendación:* Implementar `signal: AbortSignal.timeout(1500)` en `src/booking.js` y `AbortSignal.timeout(2500)` en `src/gateway.js` para liberar descriptores de red ante degradaciones lentas.
2. **Reintentos con *Exponential Backoff + Jitter*:**
   - *Dónde SÍ es seguro:* Exclusivamente en **lecturas idempotentes** (`GET /rooms`, `GET /rooms/:id`, `GET /rooms/:id/availability`), por ejemplo `2` reintentos con base `100 ms` ($\text{delay} = \text{random}(0, 100 \times 2^{\text{attempt}})\text{ ms}$) ante errores de conexión o `503`.
   - *Dónde está PROHIBIDO el reintento ciego:* En `POST /bookings` y `POST /rooms/:id/reserve` (demostrado empíricamente en `RES-05`). Reintentar ciegamente una operación con efectos secundarios sin clave de idempotencia provoca errores `409` falsos para el mismo usuario o riesgo de doble cargo/reserva si hubiera múltiples habitaciones asignables.
   - *Prerrequisito obligatorio antes de habilitar reintentos en escritura:* Soportar una cabecera `Idempotency-Key` (UUID generado por el cliente) almacenada junto con el resultado de la operación o un flujo de reconciliación previa.
3. **Circuit Breaker:**
   - *Estado actual:* **Ausente (`GAP-RES-04`)**. Cada llamada en `Booking API` intenta abrir/usar socket hacia `Inventory API` aunque esté caído de forma sostenida. Un *circuit breaker* ligero (*Closed $\rightarrow$ Open tras 5 fallos consecutivos por 10s $\rightarrow$ Half-Open*) protegería a `Booking API` bajo tormentas de tráfico cuando `Inventory` está caído.
4. **Bulkhead (Aislamiento de compartimentos):**
   - *Estado actual:* **Parcialmente presente**. Al correr en 3 procesos separados de sistema operativo y enrutar prefijos independientes en `Gateway`, una caída de `Booking API` no derriba el catálogo de `Inventory API` (verificado en `RES-02`). Sin embargo, `Gateway` comparte un único pool global de conexiones `fetch`.
5. **Deep Healthchecks (*Readiness vs. Liveness*):**
   - *Estado actual:* **Superficial (`GAP-RES-02`)**. `/health` sirve como *liveness* (el proceso Node vive), pero falta un `/ready` que verifique conectividad real con las dependencias antes de declarar el sistema listo para recibir reservas.

---

## 4. Separación entre Resultados de Prueba y Brechas de Implementación

- **Resultados de la suite automatizada:** **`5/5 PASS`** (`0` fallos de prueba; el sistema se comporta de forma consistente con su diseño actual y se recupera limpiamente tras restaurar procesos caídos).
- **Brechas arquitectónicas documentadas en la aplicación base (no fallos de test):**
  - `GAP-RES-01` (Alta): Ausencia de timeouts en `fetch()` (`src/booking.js` y `src/gateway.js`).
  - `GAP-RES-02` (Media): Endpoints `/health` y `/api/health` reportan `UP` sin comprobar dependencias críticas (*readiness*).
  - `GAP-RES-03` (Alta): Ausencia de `Idempotency-Key` en `POST /bookings` y `POST /rooms/:id/reserve` ante timeouts ambiguos.
  - `GAP-RES-04` (Media): Ausencia de *circuit breaker* ante indisponibilidad prolongada del proveedor.

---

## 5. Evidencia Real de Ejecución

```bash
npm run test:resilience
```

```text
> reserva360-proyecto-final@1.0.0 test:resilience
> vitest run tests/resilience

 RUN  v5.1.2 C:/Users/ASUS/Documents/Proyectos/JS/Modulo-7-lab7/Reserva360

 ✓ tests/resilience/fault-tolerance.test.js (5 tests) 10190ms
   ✓ Resiliencia y Tolerancia a Fallos Acotada — Reserva360 (5)
     ✓ RES-01 (REQ-RES-01): Booking API degrada a 503 cuando cae Inventory API y se recupera automáticamente (201) al restaurarse 1772ms
     ✓ RES-02 (REQ-RES-01): Gateway mantiene operativas las consultas de catálogo cuando cae Booking API y se recupera al restaurarlo 2579ms
     ✓ RES-03 (REQ-RES-02): ante fallo transitorio HTTP 500 del proveedor no registra reserva parcial y se recupera en el siguiente intento 1277ms
     ✓ RES-04 (REQ-RES-02): evidencia experimentalmente la ausencia de timeout interno en Booking API frente a dependencia lenta 1686ms
     ✓ RES-05 (REQ-RES-02): demuestra por qué un reintento ciego tras timeout ambiguo en operación no idempotente provoca conflicto 409 2872ms

 Test Files  1 passed (1)
      Tests  5 passed (5)
   Duration  10.73s
```
