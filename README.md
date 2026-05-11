# Bot de WhatsApp — Entrevistas

## Cómo usar

### Paso 1: Configurar Google Calendar (una sola vez)

1. Ve a https://console.cloud.google.com
2. Crea un proyecto nuevo (o usa uno existente)
3. En el menú lateral: **APIs y servicios → Biblioteca**
4. Busca "Google Calendar API" y habilítala
5. Ve a **APIs y servicios → Credenciales**
6. Haz clic en **Crear credenciales → ID de cliente OAuth 2.0**
7. Tipo de aplicación: **App de escritorio**
8. Descarga el archivo JSON que te genera
9. Renómbralo a `google-credentials.json` y ponlo en la carpeta `credentials/`

> Si no quieres configurar el calendario, puedes saltarte este paso.
> El bot funcionará igual y mostrará las fechas acordadas solo en consola.

---

### Paso 2: Ejecutar el bot

Abre una terminal en la carpeta `whatsapp-bot` y ejecuta:

```
node index.js
```

1. El bot mostrará un **código QR** en la consola
2. Abre WhatsApp en tu teléfono → **Dispositivos vinculados → Vincular un dispositivo**
3. Escanea el QR
4. Una vez conectado, te preguntará si quieres enviar los mensajes
5. Escribe `s` y presiona Enter para confirmar

---

### Qué hace el bot

- Lee el Excel y encuentra todos los contactos con número de celular que aún no fueron contactados
- Envía el mensaje de presentación a cada uno (con 8 segundos de pausa entre cada envío)
- Cuando alguien responde: muestra una notificación de escritorio y lo registra en consola
- Si la respuesta incluye una fecha/hora (ej: "el lunes a las 3pm"), el bot:
  - Responde confirmando la cita
  - Crea un evento de 5 minutos en Google Calendar
  - Marca al contacto como "SI" en el Excel
- Si la respuesta no incluye fecha, el bot le pide que especifique día y hora

---

### Notas importantes

- **No cierres la ventana** de la terminal mientras el bot esté corriendo
- La primera vez que ejecutas el bot, WhatsApp pedirá que escanees el QR. Las siguientes veces ya no es necesario (la sesión queda guardada)
- Presiona **Ctrl+C** para detener el bot
