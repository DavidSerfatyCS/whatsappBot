# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Running the bot

```bash
node index.js        # start the bot (prompts for QR scan on first run)
npm start            # same as above
node test-deteccion.js  # run offline tests (detection, Excel, state)
```

No build step, no tests, no linter configured.

## Architecture

The bot is a single-process Node.js app with human-in-the-loop control. Startup flows through `index.js`, which sequences setup steps before sending messages:

1. **estado.js** — persistent state manager. Tracks every contact through states: `enviado` → `respondio` → `en_conversacion` → `completado`. Saves to `estado-bot.json`. Replaces the old `enviados.json`.

2. **contacts.js** — reads `David contactos shajak.xlsx` (path in `config.js`). `leerContactos()` returns uncontacted rows. `obtenerTodosLosNumeros()` returns ALL phone numbers for filtering incoming messages.

3. **calendar.js** — optional Google Calendar OAuth2 setup. Starts a local HTTP server on port 3000 to capture the OAuth redirect. Returns `null` gracefully if skipped.

4. **whatsapp.js** — creates the `whatsapp-web.js` client with `LocalAuth`. Uses `message_create` event (not `message` — more reliable with multi-device). Resolves `@lid` format messages via chat ID fallback. Filters incoming messages against the Excel contact list. Logs all message events to `debug.log` for troubleshooting.

5. **bot.js** — processes incoming messages. On first reply, auto-detects sí/no via regex and responds accordingly. Subsequent messages just notify the user. Uses `estado.js` for persistence.

6. **comandos.js** — terminal command interface. Commands: `s` (seguimiento), `n` (no conoce), `f` (formulario), `c` (llamada+calendar), `d` (completado), `l` (listar), `t` (test/simulate message).

**config.js** is the single place to change messages, delays, file paths, timezone, and test settings.

## Key details

- **Excel path** in `config.js` uses `__dirname` — the file must be in the same folder as the project.
- **TEST_NUMERO** in `config.js` — set to a phone number to only send to that contact. Set to `null` for production.
- **WhatsApp session** is stored in `.wwebjs_auth/` — delete this folder to force a new QR scan.
- **State persistence** in `estado-bot.json` — tracks all contacts, their states, and message history across restarts.
- **Debug log** in `debug.log` — all incoming WhatsApp events with resolution details for troubleshooting.
- **Anti-ban delay** between outgoing messages: `DELAY_ENTRE_MENSAJES_SEG` (currently 10 seconds).
- `whatsapp-web.js` uses Puppeteer (headless Chromium) under the hood.
- Calendar events are created as 5-minute blocks on the primary Google Calendar.
- `chrono-node` parses Spanish dates with `forwardDate: true`.

## Contact states

| State | Meaning |
|---|---|
| `enviado` | Initial message sent, waiting for their reply |
| `respondio` | They replied, waiting for user action |
| `en_conversacion` | User responded back, ongoing conversation |
| `completado` | Case closed, no follow-up needed |
