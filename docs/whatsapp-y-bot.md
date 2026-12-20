# WhatsApp: confirmaciones, recordatorios y bot

## Qué hace la app hoy

| Evento | Cuándo | Canal |
|---|---|---|
| Confirmación | Al reservar (web, panel o bot) | WhatsApp y/o correo |
| Recordatorio | ~24 h antes (workflow `recordatorios.yml`, cada hora) | WhatsApp y/o correo |
| Cancelación | Al cancelar desde el panel con "Avisar al cliente" | WhatsApp y/o correo |
| Reactivación | Manual desde **Panel → Reactivar** (enlace `wa.me`, sin costo) | WhatsApp del celular |

Sin proveedor configurado, los envíos solo quedan en el log (`[notify]`).

## Opción A — Meta Cloud API (oficial, recomendada para producción)

1. Crea una app en developers.facebook.com → producto **WhatsApp** → agrega un número (no puede estar usándose en la app de WhatsApp normal).
2. Genera un **token permanente** (usuario del sistema en Business Manager) y copia el **Phone number ID**.
3. Crea y envía a aprobación estas plantillas, categoría **Utility**, idioma Español (`es`):

   **confirmacion_cita**
   > Hola {{1}}, tu hora quedó confirmada: {{2}} con {{3}}, el {{4}} a las {{5}}. Si necesitas cambiarla, responde este mensaje.

   **recordatorio_cita**
   > Hola {{1}}, te recordamos tu hora: {{2}} con {{3}}, el {{4}} a las {{5}}. ¡Te esperamos!

   **cancelacion_cita**
   > Hola {{1}}, tu hora de {{2}} con {{3}} del {{4}} a las {{5}} fue cancelada. Puedes reservar otra cuando quieras.

4. Variables en Vercel: `WHATSAPP_PROVIDER=meta`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`.

**Costos y límites (verificar en el rate card vigente de Meta):**
- Desde el 1-oct-2026 las plantillas *utility* se cobran por mensaje entregado; referencia Chile ≈ USD 0,02 c/u.
- Ejemplo: 300 citas/mes × 2 mensajes ≈ USD 13/mes.
- Un número nuevo parte con un límite de ~250 conversaciones iniciadas por el negocio cada 24 h; sube al verificar el negocio.
- Las plantillas de *marketing* (p. ej. reactivación automática) son más caras (≈ USD 0,09 en Chile).

## Opción B — Evolution API (no oficial, gratis)

Conecta un WhatsApp normal escaneando un QR (como WhatsApp Web). Costo $0, pero:
- **Riesgo de bloqueo del número**: WhatsApp no permite clientes no oficiales. Usar un número dedicado, volumen bajo y solo mensajes a clientes que reservaron.
- Necesita un servidor encendido 24/7 (no corre en Vercel): Oracle Cloud Free Tier, una VPS barata o un PC propio con Docker.

Variables: `WHATSAPP_PROVIDER=evolution`, `EVOLUTION_API_URL`, `EVOLUTION_API_KEY`, `EVOLUTION_INSTANCE`.

## Bot de reservas con n8n (fase 2)

La app expone una API para el bot, protegida con la cabecera `x-api-key: $BOT_API_KEY`:

| Método | Ruta | Uso |
|---|---|---|
| GET | `/api/bot/catalogo` | Servicios, barberos, horario y dirección |
| GET | `/api/bot/disponibilidad?serviceId=…&barberId=any&day=YYYY-MM-DD` | Horas libres |
| POST | `/api/bot/reservas` | Crear cita `{serviceId, barberId, day, time, name, phone}` (envía la confirmación) |

Flujo sugerido en n8n (autohospedado en el mismo servidor que Evolution, o n8n Cloud):

1. **Webhook** recibe el mensaje entrante (de Meta o de Evolution).
2. **AI Agent** (modelo de lenguaje) con tres herramientas *HTTP Request*: catálogo, disponibilidad y reservar. Instrucciones: responder en español de Chile, ofrecer máximo 4 horas, pedir nombre antes de reservar y confirmar el resumen.
3. **Memoria** por número de teléfono (Window Buffer Memory) para mantener la conversación.
4. **HTTP Request** para responder por el mismo proveedor.

Con Meta, las respuestas dentro de las 24 h de un mensaje del cliente son mensajes de servicio (también con costo por mensaje desde oct-2026; revisar el rate card).
