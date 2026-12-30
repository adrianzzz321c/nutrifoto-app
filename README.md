# NutriFotoApp

Aplicación móvil multiplataforma (**PWA instalable para iPhone iOS y Android**, lista para empaquetarse con **Capacitor**) para estimar calorías y macronutrientes con una foto, calcular tu dieta personalizada, hidratarte y mantener la constancia diaria mediante gamificación y tu compañero virtual **Kinoa**.

## Qué incluye

1. **Onboarding y Calculadora de Dieta:**
   - Perfil editable: nombre, sexo, edad, peso (kg), estatura (cm), actividad física y objetivo (*perder grasa*, *mantener* o *ganar músculo*).
   - Cálculo exacto de **TMB (Mifflin-St Jeor)**, **TDEE**, calorías objetivo, proteínas, carbohidratos, grasas, fibra y meta diaria de agua (`~35 ml/kg`, editable).
2. **Escáner Nutricional por Foto + Nota del Plato (0–100):**
   - Backend Express + SDK oficial **`@google/genai`** (API *Interactions* con `gemini-3.5-flash-lite` y `thinking_level: "minimal"` por defecto, ~4 s por foto) y salida JSON estructurada. La clave `GEMINI_API_KEY` vive únicamente en `.env` del servidor.
   - Captura desde **cámara trasera**, **galería** o **foto de ejemplo**, con compresión automática en cliente (`Canvas`) y campo opcional de contexto (ej. *"pollo al horno sin piel con arroz, comida casera boliviana"*).
   - Devuelve ingredientes, gramos estimados, calorías, macros, confianza, **Nota del Plato (0–100)** adaptada a tu meta y **1 micro-consejo práctico de 1 línea**.
   - Edición en vivo antes de guardar: modifica gramos (recálculo proporcional instantáneo), agrega o elimina ingredientes y elige horario (*Desayuno, Almuerzo, Cena, Snack*).
   - **Modo Demo automático:** si `.env` no tiene `GEMINI_API_KEY`, el servidor activa un Modo Demo realista con aviso visible en la interfaz para que toda la app funcione al 100% desde el primer segundo.
3. **Hidratación Interactiva:**
   - Botella SVG animada en tiempo real con olas y burbujas, botones rápidos (`+250 ml`, `+500 ml`, `+ Vaso` personalizado y `Deshacer`) y celebración con confeti al llegar al 100%.
4. **Gamificación y Entretenimiento Diario:**
   - **Rachas + Escudo Protector:** cada 7 días cumplidos (≥1 comida + ≥80% de agua) ganas **1 Escudo Protector** (máx. 3) que salva automáticamente un día sin registro.
   - **3 Mini-Misiones Diarias** rotativas con XP extra.
   - **XP, Niveles y 8 Medallas coleccionables** con notificaciones toast al desbloquearlas.
   - **Mascota virtual reactiva (Kinoa):** personaje SVG animado que cambia entre *Sediento*, *Con buen ritmo*, *Hidratado 100%*, *Fuerte y enérgico* y *¡Celebrando!*.
   - **Check-in rápido + Resumen Semanal "Wrapped":** registro de peso y energía en 1 toque y tarjeta visual semanal con litros totales de agua, promedio calórico, mejor plato, curva SVG de peso y XP ganado.
5. **Panel Diario, Historial y Respaldo:**
   - Anillo de calorías consumidas vs. restantes, barras de macros, historial navegable por fecha con edición/borrado inline y exportación de respaldo JSON.
   - Aviso discreto de que las estimaciones son orientativas y no sustituyen evaluación médica o nutricional clínica.

## Requisitos y configuración de `.env`

El proyecto usa Node.js 22+ (instalado de forma portable en `C:\Users\ACER_NITRO\.local\nodejs` si tu sistema no lo tenía).

Para activar **Gemini real** en el escáner (opcional; sin esto funciona en Modo Demo):

```powershell
Copy-Item .env.example .env
# Edita .env y coloca tu clave en:
# GEMINI_API_KEY=tu_clave_de_google_ai_studio
```

## Cómo abrirla en tu PC y en tu celular por Wi-Fi

### Opción A — Modo desarrollo (PC + celular)
```powershell
npm run dev
```
- **En tu PC:** `http://localhost:5173`
- **En tu iPhone o Android (mismo Wi-Fi):** `http://192.168.0.4:5173` (o la IP LAN que muestre la terminal)

### Opción B — Un solo servidor compilado (producción local)
```powershell
npm run build
npm start
```
- **En tu PC:** `http://localhost:3001`
- **En tu celular (mismo Wi-Fi):** `http://192.168.0.4:3001`

> Si el celular no carga la página por primera vez, permite Node.js / puertos `5173` y `3001` en el Firewall de Windows (red privada).

## Publicar online (24/7 con HTTPS para cualquier red)

- **Recomendado — Vercel (sin hibernación + respuesta rápida):** incluye [`vercel.json`](vercel.json), funciones Serverless en [`api/`](api) y `gemini-3.5-flash-lite` (`GEMINI_THINKING_LEVEL=minimal`) para escaneos en ~4 s. Guía en [docs/DEPLOY_VERCEL.md](docs/DEPLOY_VERCEL.md).
- **Alternativa — Render.com:** incluye [`render.yaml`](render.yaml), protección opcional por PIN (`APP_ACCESS_PIN`) y límite de peticiones. Guía en [docs/DEPLOY_RENDER.md](docs/DEPLOY_RENDER.md).

## Instalar como app móvil (PWA)

- **iPhone (Safari):** abre la URL en Safari, toca **Compartir** y elige **«Agregar a inicio»**.
- **Android (Chrome):** abre la URL en Chrome, toca el menú **⋮** y elige **«Instalar aplicación»**.

> Nota: en Safari/Chrome la cámara trasera nativa (`capture="environment"`) funciona en `localhost` o HTTPS; sobre HTTP en LAN puedes elegir foto desde cámara o galería desde el selector de archivos del teléfono.

## Empaquetado nativo con Capacitor

El proyecto incluye `capacitor.config.ts` apuntando a `dist/client`. Para generar proyectos nativos:

```powershell
npm run build
# Instala la plataforma deseada:
npm install @capacitor/android @capacitor/ios
npx cap add android
npx cap add ios
# Define VITE_API_BASE_URL en .env apuntando a tu servidor backend antes de hacer build
npx cap sync
```

## Pruebas y verificación

```powershell
npm run typecheck   # Verificación estricta de TypeScript (cliente + servidor)
npm test            # Pruebas unitarias y de integración (Vitest)
npm run build       # Compilación de producción (Vite + TypeScript servidor)
```

## Estructura del proyecto

```text
NutriFotoApp/
├── server/                # API Express + @google/genai + Modo Demo
├── src/
│   ├── components/        # UI móvil PWA, Kinoa SVG, Hidratación, Escáner, Wrapped
│   ├── domain/            # Fórmulas puras: TMB/TDEE, porciones, rachas, XP, mascota, Wrapped
│   ├── services/          # Cliente HTTP hacia el backend (/api/health, /api/analyze-meal)
│   ├── styles/            # Design tokens (:root) y estilos mobile-first con safe-area-inset
│   ├── types/             # Tipos TypeScript compartidos
│   └── utils/             # Fechas locales, compresión Canvas y persistencia localStorage
├── public/                # manifest.webmanifest, sw.js, íconos PWA y foto de ejemplo
├── assets/                # plato_prueba_boliviano.jpg
├── tests/                 # Suite Vitest (19 pruebas unitarias e integración)
├── capacitor.config.ts    # Configuración lista para empaquetado iOS / Android
└── .env.example           # Plantilla de variables de entorno
```
