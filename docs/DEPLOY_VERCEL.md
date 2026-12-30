# Despliegue en Vercel (Recomendado — Sin sueño de 15 min + Escaneo rápido)

Esta guía publica **NutriFotoApp** en **Vercel** usando [`vercel.json`](../vercel.json) y las funciones Serverless de Node.js en [`api/`](../api). A diferencia del plan gratuito de Render, **no se hiberna tras 15 minutos sin uso**, y además esta versión optimiza la velocidad de Gemini (`GEMINI_THINKING_LEVEL=low`) y comprime las fotos a `768px` para que cada escaneo sea rápido.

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
| `GEMINI_MODEL` | `gemini-helium` |
| `GEMINI_THINKING_LEVEL` | `low` |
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
2. **`GEMINI_THINKING_LEVEL=low`:** evita que Gemini razone en exceso (`high`) al extraer JSON de un plato de comida, bajando la respuesta drásticamente.
3. **Compresión de imagen `768px / 0.78`:** sube la mitad de bytes por 4G/5G y procesa menos tokens de visión manteniendo buena nitidez.
