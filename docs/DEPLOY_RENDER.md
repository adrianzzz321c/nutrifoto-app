# Despliegue en Render.com (Gratis, HTTPS 24/7 para 2–3 personas)

Esta guía sube **NutriFotoApp** (frontend + backend en un solo servicio) a **Render.com** usando el archivo [`render.yaml`](../render.yaml), para que funcione en cualquier lugar (4G/5G, universidad, gym) con **cámara directa** e **instalación PWA** en iPhone y Android.

---

## Paso 1: Crea un repositorio privado en GitHub y sube el código

1. Entra a [github.com/new](https://github.com/new).
2. Crea un repositorio **Private** llamado `nutrifoto-app` (sin marcar *README*, *.gitignore* ni licencia).
3. En PowerShell dentro de la carpeta `NutriFotoApp`, ejecuta (cambia `TU_USUARIO` por tu usuario de GitHub):

```powershell
git remote add origin https://github.com/TU_USUARIO/nutrifoto-app.git
git push -u origin main
```

> Tu archivo `.env` local está ignorado por `.gitignore`, así que tu `GEMINI_API_KEY` **nunca** se sube a GitHub.

---

## Paso 2: Publica en Render con `render.yaml`

1. Entra a [dashboard.render.com](https://dashboard.render.com) e inicia sesión (puedes entrar con tu cuenta de GitHub).
2. Haz clic en **New + → Blueprint** (lee `render.yaml` automáticamente).
3. Selecciona tu repositorio `nutrifoto-app` y dale **Apply**.
4. Render te pedirá completar 2 variables de entorno seguras:
   - **`GEMINI_API_KEY`**: pega tu clave `AIza...` de Google AI Studio (la misma de tu `.env` local).
   - **`APP_ACCESS_PIN`**: inventa un PIN corto (ej. `2580`) para compartir solo con las 2–3 personas de confianza. *(Si lo dejas vacío, no pedirá PIN).*
5. Espera 2–4 minutos a que termine el primer despliegue. Obtendrás una URL permanente como:
   `https://nutrifoto-app-xxxx.onrender.com`

---

## Paso 3: Instala la app en cada teléfono

Envía la URL (y el PIN, si configuraste uno) a las 2–3 personas:

- **iPhone (Safari):** abrir la URL → botón **Compartir** → **«Agregar a inicio»**.
- **Android (Chrome):** abrir la URL → menú **⋮** → **«Instalar aplicación»**.

### Cómo se comporta en el día a día
- **Privacidad por persona:** cada teléfono guarda su propio perfil, metas, comidas, agua y rachas en su navegador (`localStorage`). No se mezclan los datos entre personas.
- **PIN una sola vez:** cada persona escribe el PIN en su primer escaneo (o en *Perfil*) y queda recordado en su teléfono.
- **Suspensión tras 15 min sin uso:** en el plan gratis de Render, si nadie la usa en 15 min, el servidor se duerme. Al abrir la app, el frontend despierta automáticamente el servidor en segundo plano; si el primer escaneo coincide con el arranque, verás el aviso *"Despertando servidor y analizando (~30 s)..."*.
- **Protección de cuota:** el servidor incluye un límite de **25 escaneos cada 15 minutos por IP** para evitar consumos accidentales.

---

## ¿Cuándo conviene pasar a Vercel / Cloudflare?
Si después de probarla sienten molestos los ~30 segundos de arranque al volver tras 15 min sin uso, avísame y adaptamos las 2 rutas `/api/health` y `/api/analyze-meal` a *Serverless Functions* para respuesta instantánea siempre.
