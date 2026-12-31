import { describe, expect, it } from 'vitest';
import { hasDegenerateRepetition, sanitizePlainText } from '../server/textGuard.js';

describe('server/textGuard', () => {
  it('detecta y limpia el bucle exacto de repetición y HTML visto en el escáner', () => {
    const corrupted =
      'magra '.repeat(45) +
      '<b>magra</b> magra magra magra. Por ahí ando ahora pero sigo estando con algo de panza pero ya por lo menos ya no parezco';

    expect(hasDegenerateRepetition(corrupted, 110)).toBe(true);

    const cleaned = sanitizePlainText(corrupted, 75, 'Ingrediente');
    expect(cleaned.length).toBeLessThanOrEqual(75);
    expect(cleaned).not.toContain('<b>');
    expect(cleaned).not.toContain('</b>');
    expect(cleaned).not.toMatch(/magra\s+magra\s+magra/i);
  });

  it('conserva intactos nombres normales de ingredientes y platos', () => {
    const normalA = 'Carne de res magra picada/salteada';
    const normalB = 'Queso frito / a la plancha (tipo criollo)';
    const normalC = 'Papa sancochada con cáscara (media pieza)';

    expect(hasDegenerateRepetition(normalA, 110)).toBe(false);
    expect(hasDegenerateRepetition(normalB, 110)).toBe(false);
    expect(hasDegenerateRepetition(normalC, 110)).toBe(false);

    expect(sanitizePlainText(normalA, 75)).toBe(normalA);
    expect(sanitizePlainText(normalB, 75)).toBe(normalB);
    expect(sanitizePlainText(normalC, 75)).toBe(normalC);
  });

  it('detecta y colapsa repeticiones de frases de 2 palabras', () => {
    const repeatedPhrase = 'pollo asado pollo asado pollo asado pollo asado';
    expect(hasDegenerateRepetition(repeatedPhrase, 140)).toBe(true);

    const cleaned = sanitizePlainText(repeatedPhrase, 75);
    expect(cleaned).toBe('pollo asado');
  });

  it('usa el texto fallback si la cadena queda vacía o tiene solo etiquetas HTML', () => {
    expect(sanitizePlainText('<b></b>   ', 75, 'Plato analizado')).toBe('Plato analizado');
    expect(sanitizePlainText(undefined, 75, 'Ingrediente')).toBe('Ingrediente');
  });
});
