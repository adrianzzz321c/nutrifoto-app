# Brief Inicial — NutriFotoApp

Especificación funcional y técnica para construir un MVP completo, gamificado y verificado para iPhone (iOS) y Android.

## 1. Arquitectura y Plataforma

- **Plataforma objetivo:** Web App Móvil instalable (PWA completa para iOS Safari y Android Chrome con `manifest.webmanifest`, service worker, íconos, soporte de `safe-area-inset` para notch/Dynamic Island de iPhone, captura directa de cámara trasera/galería y acceso en red local Wi-Fi), lista para empaquetarse con Capacitor si se desea publicar en tiendas.
- **Stack técnico:**
  - **Frontend:** React + TypeScript + Vite (diseño mobile-first fluido, animaciones ligeras y navegación inferior tipo app nativa).
  - **Backend / Proxy:** Node.js + Express (TypeScript) para llamar a Gemini API protegiendo `GEMINI_API_KEY` en `.env`.
  - **IA Multimodal:** SDK oficial actual `@google/genai` (usando la skill `gemini-api-dev`) con salida JSON estructurada. Incluye **Modo Demo automático** si `.env` aún no tiene `GEMINI_API_KEY`, para permitir pruebas completas desde el primer arranque.
  - **Persistencia:** Almacenamiento local estructurado y versionado en cliente (`localStorage` / `IndexedDB`) con exportación/respaldo opcional.

## 2. Módulos Funcionales del MVP

### A. Onboarding y Calculadora de Dieta
- Datos del usuario: nombre/alias, sexo, edad, peso actual (kg), estatura (cm), nivel de actividad física y objetivo (perder grasa, mantener peso, ganar músculo).
- Cálculo automático con Mifflin-St Jeor (TMB), TDEE, meta diaria de kcal, proteínas, carbohidratos, grasas, fibra y meta diaria de agua (~35 ml/kg, editable).

### B. Escáner de Comida por Foto + Nota del Plato (0–100)
- Captura con cámara o carga desde galería + compresión en cliente para carga rápida.
- Campo opcional de contexto (ej. *"comida casera boliviana, pollo al horno sin piel con arroz"*).
- Respuesta estructurada de la IA:
  - Lista de ingredientes con gramos estimados, kcal, proteínas, carbohidratos, grasas, fibra y confianza.
  - **NutriScore del Plato (0–100)** adaptado al objetivo del usuario + **1 micro-consejo accionable** de una línea.
- Edición interactiva antes de guardar: modificar gramos (con recálculo proporcional instantáneo), añadir/eliminar ítem y elegir comida (Desayuno, Almuerzo, Cena, Snack).

### C. Hidratación Interactiva
- Widget visual animado (vaso/botella que sube de nivel en tiempo real).
- Botones de 1 toque (`+250 ml`, `+500 ml`, tamaño personalizado y deshacer último vaso) con celebración al llegar al 100%.

### D. Gamificación y Entretenimiento Diario
1. **Rachas con Escudo Protector:** racha combinada/visible de nutrición e hidratación; cada 7 días cumplidos otorga **1 Escudo Protector** (máx. acumulable configurable) que protege automáticamente un día sin registro para evitar frustración.
2. **3 Mini-Misiones Diarias:** retos diarios rotativos (ej. hidratación matutina, meta de proteína en una comida, registrar desayuno/verduras) que otorgan XP extra al completarse.
3. **XP, Niveles y Medallas Coleccionables:** barra de nivel de usuario con XP por cada acción y vitrina de medallas desbloqueables (*"Primer Escaneo"*, *"7 Días Hidratado"*, *"Chef 90+"*, *"Maestro de la Proteína"*, *"Semana Impecable"*).
4. **Compañero / Mascota Virtual Reactiva:** personaje SVG animado en el panel principal con estados claros en tiempo real (sediento si falta agua, enérgico/fuerte al avanzar en proteínas, celebrando al completar metas del día) y mensajes cortos motivadores.
5. **Resumen Semanal estilo "Wrapped" + Check-in Diario:**
   - Registro rápido de peso del día y estado de energía/ánimo con 1 toque.
   - Tarjeta visual semanal con litros totales de agua, promedio de kcal, plato con mayor puntaje de la semana, evolución de peso y XP ganado.

### E. Panel Diario, Historial y Seguridad
- Resumen diario claro de kcal consumidas vs. restantes, macros y comidas por horario.
- Navegación por fechas anteriores y edición/borrado de registros.
- Aviso visible: las estimaciones nutricionales por foto son orientativas y no sustituyen evaluación médica o nutricional clínica.

## 3. Estándar de Calidad y Pruebas Obligatorias

1. **Tests unitarios y de integración (Vitest):** fórmulas de TMB/TDEE/agua, recálculo de gramos, lógica de rachas y escudos protectores, otorgamiento de XP/niveles/medallas, misiones diarias y endpoints del servidor (incluyendo Modo Demo y validación de errores).
2. **Build y tipado limpio:** `tsc` y `npm run build` con cero errores.
3. **Verificación E2E real en navegador móvil:** prueba completa en viewport de iPhone/Android cubriendo onboarding, escaneo de foto de prueba, edición de porción, registro de agua hasta el 100%, reacción de la mascota, desbloqueo de misión/XP, vista semanal "Wrapped" y persistencia tras recargar página.
