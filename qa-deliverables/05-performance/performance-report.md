# Informe Técnico de Pruebas de Rendimiento con Grafana k6 — Reserva360

- **Proyecto:** Reserva360 (`reserva360-proyecto-final` v1.0.0)
- **Skill especialista:** `qa-performance-k6`
- **Herramienta:** Grafana `k6 v2.4.0` (`windows/amd64`, Node.js `v22.16.0`)
- **Artefactos ejecutables y evidencias:**
  - Script principal multi-escenario: `performance/reserva360.k6.js`
  - Orquestador aislado por corrida: `performance/run-k6.js`
  - Evidencias crudas JSON:
    - `performance/results/smoke-summary.json`
    - `performance/results/load-summary.json`
    - `performance/results/stress-summary.json`
    - `performance/results/spike-summary.json`
- **Estado general:** **`PASS (4/4 escenarios ejecutados con 100% de checks y thresholds cumplidos)`**

---

## 1. Modelo de Carga, Supuestos y Diseño Experimental

### 1.1. Transacciones Críticas Modeladas
Cada usuario virtual (*Virtual User* — `VU`) ejecuta iterativamente un recorrido realista a través del **API Gateway (`http://127.0.0.1:<ephemeral_port>`)**, ejercitando los tres procesos reales de la arquitectura (`Gateway -> Booking API -> Inventory API`):

1. **Consulta de catálogo (`GET /api/inventory/rooms`):** Etiquetada con `{ operation: "query", endpoint: "list_rooms" }`. Verifica `HTTP 200` y presencia de las 3 habitaciones.
2. **Consulta individual de disponibilidad (`GET /api/inventory/rooms/:id/availability`):** Alternando entre `R101` y `R102` (`{ operation: "query", endpoint: "room_availability" }`). Verifica `HTTP 200` y estructura booleana `available`.
3. *Think time* controlado (`0.25s`).
4. **Solicitud de creación de reserva (`POST /api/bookings/bookings`):** Etiquetada con `{ operation: "booking", endpoint: "create_booking" }`, con datos sintéticos únicos por VU e iteración (`Huesped Sintetico VU<n>_IT<m>`).
5. **Auditoría periódica de integridad (`GET /api/bookings/bookings` cada 3 iteraciones):** Verifica `HTTP 200` y comprueba bajo carga concurrente que **`data.length <= 2`** (garantía continua de cero sobreventa en memoria).
6. *Think time* de cierre (`0.25s`, total `0.50s` de pausa humana simulada por ciclo).

### 1.2. Supuestos Declarados y Tratamiento del `HTTP 409` en Memoria
1. **Entorno seguro y aislado:** Cada escenario levanta mediante `performance/run-k6.js` una instancia limpia de los 3 servicios en `127.0.0.1` y bloquea por código (`setup()`) cualquier ejecución contra URLs no locales.
2. **Agotamiento estructural del inventario en memoria (`R101` y `R102`):** La aplicación base inicia únicamente con **2 habitaciones disponibles** sin endpoint de liberación. Tras confirmarse las primeras 2 reservas (`HTTP 201`), el sistema debe rechazar funcionalmente toda reserva ulterior con `HTTP 409 ROOM_UNAVAILABLE`.
   - En `k6`, por defecto cualquier estado `4xx` incrementa `http_req_failed`. Para no confundir una **regla de negocio válida (`409` sin stock)** con un **fallo técnico del servicio (`5xx`, timeout o caída de red)**, se configuró `http.expectedStatuses(201, 409)` en `POST /api/bookings/bookings`, validando mediante `checks` el contrato exacto de ambos códigos y contabilizando por separado:
     - `reserva360_bookings_confirmed_201` (reservas efectivamente creadas).
     - `reserva360_business_conflicts_409` (rechazos controlados por falta de stock).
     - `reserva360_technical_errors` y `http_req_failed` (errores técnicos reales).

### 1.3. Justificación de los 4 Escenarios y *Thresholds*

| Escenario | Comando | Perfil de VUs y Etapas | Duración Real | Propósito Técnico |
| :--- | :--- | :--- | :---: | :--- |
| **`Smoke`** | `npm run perf:smoke` | `1 VU` constante | `1m 00s` (`60.2s`) | Comprobar salud funcional del script, métricas y línea base mínima (*baseline*). |
| **`Load`** | `npm run perf:load` | `0 -> 20 VUs` (`1m`), `20 VUs` (`3m`), `20 -> 0 VUs` (`1m`) | `5m 00s` (`300.1s`) | Evaluar estabilidad, throughput y latencias bajo concurrencia nominal sostenida. |
| **`Stress`** | `npm run perf:stress` | Escalones `0 -> 20` (`1.5m`) `-> 40` (`2m`) `-> 60 VUs` (`2m`), `60 VUs` (`1.5m`), bajada (`1m`) | `8m 00s` (`480.5s`) | Someter los 3 procesos single-thread a carga triple de la nominal para observar colas y latencia máxima. |
| **`Spike`** | `npm run perf:spike` | Base `4 VUs` (`30s`) $\rightarrow$ salto súbito a `40 VUs` en `15s` (`1m` pico) $\rightarrow$ retorno a `4 VUs` y cierre | `3m 00s` (`180.1s`) | Evaluar absorción de ráfagas repentinas ($\times 10$ VUs) y recuperación sin errores `503`. |

**Thresholds explícitos configurados (objetivos de laboratorio según sección 5.5 del enunciado):**
- `http_req_failed < 1%` (`rate<0.01`) y `reserva360_technical_errors < 1%`
- `p95` de consultas `GET < 800 ms` (`http_req_duration{operation:query}` y `reserva360_query_duration`)
- `p95` del flujo de reserva `POST < 1500 ms` (`http_req_duration{operation:booking}` y `reserva360_booking_duration`)
- `checks > 99%` (`rate>0.99`)

---

## 2. Resultados Consolidados de Ejecución Real

En total se ejecutaron **165,312 peticiones HTTP** y **330,620 verificaciones funcionales (`checks`)** a lo largo de `17 minutos` efectivos de pruebas aisladas:

### 2.1. Tabla General de Throughput, Fiabilidad y Latencia Global (`http_req_duration`)

| Escenario | VUs Máx. | Duración | Iteraciones | `http_reqs` | Throughput (`req/s`) | `http_req_failed` | `checks` Aprobados | Global `avg` | Global `med` | Global `p90` | Global `p95` | Global `max` | Estado |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`Smoke`** | `1` | `60.2 s` | `112` | `375` | `6.23` | `0.000%` | `100%` (`749/749`) | `9.32 ms` | `7.33 ms` | `14.07 ms` | `16.14 ms` | `177.01 ms` | **`PASS`** |
| **`Load`** | `20` | `300.1 s` | `9,163` | `30,552` | `101.79` | `0.000%` | `100%` (`61,103/61,103`) | `6.39 ms` | `4.52 ms` | `12.78 ms` | `16.94 ms` | `154.97 ms` | **`PASS`** |
| **`Spike`** | `40` | `180.1 s` | `6,394` | `21,328` | `118.44` | `0.000%` | `100%` (`42,655/42,655`) | `5.64 ms` | `3.93 ms` | `10.38 ms` | `15.11 ms` | `131.99 ms` | **`PASS`** |
| **`Stress`** | `60` | `480.5 s` | `33,911` | `113,057` | `235.28` | `0.000%` | `100%` (`226,113/226,113`) | `4.88 ms` | `3.63 ms` | `8.19 ms` | `11.51 ms` | `240.66 ms` | **`PASS`** |

### 2.2. Comparativa Separada: Consultas (`GET`) vs. Creación de Reservas (`POST`)

| Escenario | `GET avg` | `GET p90` | `GET p95` *(Umbral < 800 ms)* | `GET max` | `Booking avg` | `Booking p90` | `Booking p95` *(Umbral < 1500 ms)* | `Booking max` | Confirmadas (`201`) | Rechazo Sin Stock (`409`) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`Smoke`** | `7.23 ms` | `9.39 ms` | **`12.54 ms`** | `85.67 ms` | `14.17 ms` | `16.20 ms` | **`22.08 ms`** | `177.01 ms` | `2` | `110` |
| **`Load`** | `5.73 ms` | `11.74 ms` | **`16.12 ms`** | `141.63 ms` | `7.93 ms` | `14.63 ms` | **`18.77 ms`** | `154.97 ms` | `2` | `9,161` |
| **`Spike`** | `5.01 ms` | `9.04 ms` | **`13.90 ms`** | `118.69 ms` | `7.11 ms` | `12.46 ms` | **`16.70 ms`** | `131.99 ms` | `2` | `6,392` |
| **`Stress`** | `4.48 ms` | `7.71 ms` | **`10.85 ms`** | `240.66 ms` | `5.80 ms` | `9.19 ms` | **`12.83 ms`** | `225.30 ms` | `2` | `33,909` |

### 2.3. Visualización Gráfica de Métricas

```mermaid
xychart-beta
    title "Throughput Promedio por Escenario (HTTP req/s)"
    x-axis ["Smoke (1 VU)", "Load (20 VUs)", "Spike (40 VUs)", "Stress (60 VUs)"]
    y-axis "Peticiones por segundo (req/s)" 0 --> 260
    bar [6.23, 101.79, 118.44, 235.28]
```

```mermaid
xychart-beta
    title "Latencia p95 vs Pico Maximo Global (ms)"
    x-axis ["Smoke (1 VU)", "Load (20 VUs)", "Spike (40 VUs)", "Stress (60 VUs)"]
    y-axis "Milisegundos (ms)" 0 --> 260
    line [16.14, 16.94, 15.11, 11.51]
    line [177.01, 154.97, 131.99, 240.66]
```

---

## 3. Interpretación Técnica y Análisis de Cuellos de Botella

1. **Asimetría estructural entre Lecturas (`GET`) y Reservas (`POST`):**
   - En todos los perfiles, el flujo de reserva presenta mayor latencia media y `p95` que las consultas (`14.17 ms` vs `7.23 ms` en `Smoke`; `7.93 ms` vs `5.73 ms` en `Load`). Esto confirma empíricamente el costo del encadenamiento síncrono en red: una lectura atraviesa `Gateway -> Inventory` (1 salto interno), mientras que `POST /bookings` atraviesa `Gateway -> Booking -> Inventory` (2 a 3 saltos internos con serialización JSON intermedia).
2. **Por qué `avg` y `p95` disminuyen ligeramente en `Load`/`Stress` mientras `max` sube a `240.66 ms`:**
   - **Calentamiento JIT y reutilización de sockets (*Keep-Alive*):** En `Smoke` (`1 VU`), el arranque en frío de V8/Undici tiene mayor peso relativo (`max = 177.01 ms` en las primeras llamadas). En `Load` y `Stress`, el pool de conexiones HTTP persistentes amortiza el *handshake* TCP.
   - **Efecto de corto-circuito tras agotarse el inventario:** Las primeras `2` reservas confirmadas (`201`) ejecutan **dos** llamadas internas hacia `Inventory API` (`GET /availability` + `POST /reserve`). Una vez agotadas `R101` y `R102`, las `33,909` reservas siguientes en `Stress` cortan temprano en `src/booking.js:24` (`409 ROOM_UNAVAILABLE`) haciendo **una sola** llamada interna (`GET /availability`). En un sistema productivo con miles de habitaciones disponibles, las solicitudes `POST /bookings` sostendrían siempre ambos saltos internos más escritura en disco/BD, elevando el `p95` significativamente.
   - **Degradación en la cola extrema (`max = 240.66 ms` a `60 VUs`):** Aunque el `p95` en memoria se mantiene holgadamente bajo los umbrales de laboratorio (`800 ms` / `1500 ms`), en el escalón de `60 VUs` la latencia máxima alcanzó **`240.66 ms`** ($\approx 66\times$ la mediana de `3.63 ms`), evidenciando encolamiento puntual en el *event loop* single-thread de los procesos Express y pausas de *Garbage Collection* al procesar `235.28 req/s` en la misma máquina anfitriona.
3. **Verificación de consistencia bajo concurrencia alta:**
   - Aun durante ráfagas bruscas de `40 VUs` (`Spike`) y presión sostenida de `60 VUs` (`Stress`), el contador `reserva360_bookings_confirmed_201` fue **exactamente `2`** en las cuatro corridas, y el *check* `Integridad sin sobreventa (reservas <= 2)` tuvo **`0` fallos en `330,620` evaluaciones**.
4. **Limitación de observabilidad detectada:**
   - Los servicios `src/*.js` no emiten logs por petición, métricas Prometheus ni cabeceras `X-Request-Id` / `traceparent`, por lo que la correlación depende exclusivamente de las etiquetas de operación de k6 (`operation:query` vs `operation:booking`).

---

## 4. Recomendaciones Técnicas de Optimización

1. **Eliminar el doble salto HTTP en `Booking -> Inventory` (*Atomic Reserve*):**
   - Actualmente `src/booking.js` llama primero a `GET /rooms/:id/availability` y luego a `POST /rooms/:id/reserve`. Dado que `POST /rooms/:id/reserve` en `src/inventory.js` **ya valida internamente** `404 ROOM_NOT_FOUND` y `409 ROOM_UNAVAILABLE` antes de reservar, `Booking API` puede invocar directamente `POST /rooms/:id/reserve`, reduciendo en **`50%` el tráfico interno entre microservicios** en reservas exitosas y eliminando la ventana *Check-Then-Act*.
2. **Configurar `AbortSignal.timeout()` y pool `undici` explícito en `Gateway` y `Booking`:**
   - Añadir timeouts acotados (ej. `1500 ms`–`2000 ms`) evita que una degradación de `Inventory API` retenga indefinidamente sockets abiertos en `Booking API` y `Gateway` bajo picos de tráfico.
3. **Incorporar caché de lectura corta (*TTL* `1–2s` o invalidación por evento) para `GET /rooms`:**
   - El catálogo de habitaciones es intensivo en lectura; cachearlo o servir cabeceras `ETag` aliviaría la presión sobre el proceso single-thread de `Inventory API`.
4. **Instrumentar observabilidad básica (`X-Request-Id` y `/metrics`):**
   - Propagar un `X-Correlation-Id` desde `Gateway` hacia `Booking` e `Inventory` permitiría descomponer exactamente cuántos milisegundos aporta el proxy frente a cada microservicio.

---

## 5. Instrucciones de Reproducción

```bash
# Ejecución individual con stack aislado automático (recomendado):
npm run perf:smoke    # 1 VU, 1 min (usado también como Quality Gate en CI)
npm run perf:load     # Ramp-up 20 VUs, 5 min
npm run perf:spike    # Pico 40 VUs, 3 min
npm run perf:stress   # Escalones hasta 60 VUs, 8 min

# Ejecución directa contra un stack ya levantado en localhost:3000:
k6 run -e SCENARIO=smoke -e BASE_URL=http://localhost:3000 performance/reserva360.k6.js
```
