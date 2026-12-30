# Despliegue en Vercel (Recomendado — Sin sueño de 15 min + Escaneo rápido)

Esta guía publica **NutriFotoApp** en **Vercel** usando [`vercel.json`](../vercel.json) y las funciones Serverless de Node.js en [`api/`](../api). A diferencia del plan gratuito de Render, **no se hiberna tras 15 minutos sin uso**, y además esta versión usa **`gemini-3.5-flash-lite`** con `GEMINI_THINKING_LEVEL=minimal` (~4 s por foto) y comprime las fotos a `768px`.

---

## Paso 1: Sube los cambios recientes a GitHub

En PowerShell dentro de `C:\Users\ACER_NITRO\EMPRENDIMIENTO\Apps_y_Ideas\NutriFotoApp`:

```powershell
git push
```

> `.env` sigue protegido por `.gitignore`, nunca se sube.

---

## Paso 2: Importa el repositorio en Vercel

1. Entra a [vercel.com/new](https://vercel.com/new) e inicia sesión con **GitHub**.
2. Busca **`adrianzzz321c/nutrifoto-app`** y haz clic en **Import**.
3. Vercel detectará `vercel.json` automáticamente (Build Command: `npm run build:client`, Output Directory: `dist/client`).
4. Abre **Environment Variables** y agrega estas filas:

| Name | Value |
|---|---|
| `GEMINI_API_KEY` | *(pega tu clave `AIza...` de Google AI Studio)* |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` |
| `GEMINI_THINKING_LEVEL` | `minimal` |
| `APP_ACCESS_PIN` | *(opcional: un PIN corto ej. `2580` para las 2–3 personas; si no quieres pedir PIN, no agregues esta fila)* |

5. Haz clic en **Deploy**. En ~40–60 segundos tendrás tu URL con HTTPS:
   `https://nutrifoto-app-xxxx.vercel.app`

---

## Paso 3: Instala en los teléfonos (y apaga Render si ya no lo usas)

- **iPhone (Safari):** abre la URL de Vercel → **Compartir** → **«Agregar a inicio»**.
- **Android (Chrome):** abre la URL de Vercel → menú **⋮** → **«Instalar aplicación»**.
- Opcional: en el panel de Render entra a **Settings** de `nutrifoto-app` y pulsa **Suspend Service** o **Delete Service**.

### Por qué es mucho más rápido ahora
1. **Sin hibernación de Render:** el servidor nunca se apaga tras 15 min inactivo.
2. **`gemini-3.5-flash-lite` + `GEMINI_THINKING_LEVEL=minimal`:** baja el tiempo de análisis de ~40 s (con `gemini-helium`) a **~4 s** manteniendo precisión en ingredientes y macros.
3. **Compresión de imagen `768px / 0.78`:** sube la mitad de bytes por 4G/5G y procesa menos tokens de visión manteniendo buena nitidez.
