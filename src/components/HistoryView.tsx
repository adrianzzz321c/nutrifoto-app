import { useState } from 'react';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Pencil,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { getDayMacros } from '../domain/gamification';
import { calculateMealTotals, updateIngredientGrams } from '../domain/portionMath';
import { getDayWaterMl } from '../domain/streaks';
import type { DayRecord, DietTargets, MealRecord, MealSlot } from '../types';
import { addDays, formatHumanDate } from '../utils/dateUtils';

interface HistoryViewProps {
  selectedDate: string;
  todayStr: string;
  day?: DayRecord;
  targets: DietTargets;
  onSelectDate: (date: string) => void;
  onUpdateMeal: (date: string, updatedMeal: MealRecord) => void;
  onDeleteMeal: (date: string, mealId: string) => void;
}

const SLOT_ORDER: Array<{ id: MealSlot; label: string }> = [
  { id: 'breakfast', label: 'Desayuno' },
  { id: 'lunch', label: 'Almuerzo' },
  { id: 'dinner', label: 'Cena' },
  { id: 'snack', label: 'Snack' },
];

export function HistoryView({
  selectedDate,
  todayStr,
  day,
  targets,
  onSelectDate,
  onUpdateMeal,
  onDeleteMeal,
}: HistoryViewProps) {
  const [editingMeal, setEditingMeal] = useState<MealRecord | null>(null);

  const macros = getDayMacros(day);
  const waterMl = getDayWaterMl(day);
  const isToday = selectedDate === todayStr;

  const handleEditGrams = (ingredientId: string, newGrams: number) => {
    setEditingMeal((prev) => {
      if (!prev) return prev;
      const ingredients = prev.ingredients.map((item) =>
        item.id === ingredientId ? updateIngredientGrams(item, newGrams) : item
      );
      return {
        ...prev,
        ingredients,
        totals: calculateMealTotals(ingredients),
      };
    });
  };

  const handleSaveEdit = () => {
    if (!editingMeal) return;
    onUpdateMeal(selectedDate, editingMeal);
    setEditingMeal(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div>
        <h1 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800, letterSpacing: '-0.025em' }}>
          Historial Diario
        </h1>
        <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          Navega por fecha para consultar, ajustar o eliminar comidas.
        </p>
      </div>

      {/* Date Navigator */}
      <div className="date-nav">
        <button
          type="button"
          className="date-nav-btn"
          onClick={() => onSelectDate(addDays(selectedDate, -1))}
          aria-label="Día anterior"
        >
          <ChevronLeft size={18} />
        </button>

        <div className="date-nav-center">
          <span style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            {formatHumanDate(selectedDate, todayStr)}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <input
              type="date"
              value={selectedDate}
              max={todayStr}
              onChange={(e) => {
                if (e.target.value) onSelectDate(e.target.value);
              }}
              aria-label="Seleccionar fecha"
              style={{
                border: 'none',
                background: 'transparent',
                color: 'var(--text-muted)',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.72rem',
                fontWeight: 600,
              }}
            />
            {!isToday && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ padding: '2px 8px', fontSize: '0.68rem', borderRadius: '999px' }}
                onClick={() => onSelectDate(todayStr)}
              >
                Hoy
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          className="date-nav-btn"
          onClick={() => onSelectDate(addDays(selectedDate, 1))}
          disabled={selectedDate >= todayStr}
          aria-label="Día siguiente"
        >
          <ChevronRight size={18} />
        </button>
      </div>

      {/* Day Summary Card */}
      <section className="card">
        <div className="totals-strip" style={{ marginTop: 0 }}>
          <div className="total-chip">
            <span className="total-chip-val mono">{macros.kcal}</span>
            <span className="total-chip-lbl">kcal</span>
          </div>
          <div className="total-chip">
            <span className="total-chip-val mono" style={{ color: '#0F7B52' }}>{Math.round(macros.protein)}g</span>
            <span className="total-chip-lbl">Prot</span>
          </div>
          <div className="total-chip">
            <span className="total-chip-val mono" style={{ color: '#D97706' }}>{Math.round(macros.carbs)}g</span>
            <span className="total-chip-lbl">Carb</span>
          </div>
          <div className="total-chip">
            <span className="total-chip-val mono" style={{ color: '#7C3AED' }}>{Math.round(macros.fat)}g</span>
            <span className="total-chip-lbl">Gras</span>
          </div>
          <div className="total-chip">
            <span className="total-chip-val mono" style={{ color: '#0284C7' }}>{(waterMl / 1000).toFixed(1)}L</span>
            <span className="total-chip-lbl">Agua</span>
          </div>
        </div>

        <div
          style={{
            marginTop: '10px',
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '0.74rem',
            color: 'var(--text-muted)',
            fontWeight: 600,
            flexWrap: 'wrap',
            gap: '6px',
          }}
        >
          <span className="mono">
            <Droplets size={12} style={{ verticalAlign: 'middle', color: '#0284C7' }} /> {waterMl} / {targets.waterTargetMl} ml
          </span>
          {day?.checkIn && (
            <span className="mono">
              <Calendar size={12} style={{ verticalAlign: 'middle', color: '#E11D48' }} /> Peso: {day.checkIn.weightKg} kg · Energía {day.checkIn.energyLevel}/5
            </span>
          )}
        </div>
      </section>

      {/* Meals grouped by slot */}
      {!day || day.meals.length === 0 ? (
        <div className="card empty-state">
          <UtensilsCrossed size={28} color="#9FB2A6" />
          <p style={{ margin: 0, fontWeight: 700, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Sin comidas registradas en esta fecha
          </p>
          <p style={{ margin: 0, fontSize: '0.78rem' }}>
            Usa el botón central Escanear para sumar tu próximo plato.
          </p>
        </div>
      ) : (
        SLOT_ORDER.map((slotGroup) => {
          const slotMeals = day.meals.filter((m) => m.slot === slotGroup.id);
          if (slotMeals.length === 0) return null;

          return (
            <section key={slotGroup.id} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <h2 style={{ margin: '0 2px', fontSize: '0.86rem', fontWeight: 800, color: 'var(--text-secondary)' }}>
                {slotGroup.label}
              </h2>

              {slotMeals.map((meal) => {
                const isEditingThis = editingMeal?.id === meal.id;
                const scoreColor =
                  meal.dishScore >= 80 ? '#0F7B52' : meal.dishScore >= 60 ? '#D97706' : '#E11D48';

                return (
                  <article className="meal-history-card" key={meal.id}>
                    <div className="meal-history-top">
                      {meal.thumbnailDataUrl ? (
                        <img
                          src={meal.thumbnailDataUrl}
                          alt={meal.dishName}
                          className="meal-thumb"
                        />
                      ) : (
                        <div
                          className="meal-thumb"
                          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6F8478' }}
                        >
                          <UtensilsCrossed size={20} />
                        </div>
                      )}

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                          <h3
                            style={{
                              margin: 0,
                              fontSize: '0.88rem',
                              fontWeight: 800,
                              color: 'var(--text-primary)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {meal.dishName}
                          </h3>
                          <span
                            className="pill-metric mono"
                            style={{
                              padding: '2px 7px',
                              fontSize: '0.7rem',
                              color: scoreColor,
                              borderColor: `${scoreColor}44`,
                              background: `${scoreColor}12`,
                            }}
                          >
                            {meal.dishScore}/100
                          </span>
                        </div>
                        <p className="mono" style={{ margin: '3px 0 0', fontSize: '0.74rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                          {meal.totals.kcal} kcal · P {meal.totals.protein}g · C {meal.totals.carbs}g · G {meal.totals.fat}g
                        </p>
                      </div>
                    </div>

                    {!isEditingThis ? (
                      <>
                        <p style={{ margin: 0, fontSize: '0.74rem', color: 'var(--text-muted)', lineHeight: 1.35 }}>
                          {meal.microTip}
                        </p>
                        <div style={{ display: 'flex', gap: '7px', justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setEditingMeal(structuredClone(meal))}
                          >
                            <Pencil size={13} /> Editar
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-soft btn-sm"
                            onClick={() => onDeleteMeal(selectedDate, meal.id)}
                          >
                            <Trash2 size={13} /> Borrar
                          </button>
                        </div>
                      </>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid var(--border-subtle)', paddingTop: '9px' }}>
                        <select
                          className="select input-sm"
                          value={editingMeal.slot}
                          onChange={(e) =>
                            setEditingMeal((prev) =>
                              prev ? { ...prev, slot: e.target.value as MealSlot } : prev
                            )
                          }
                          aria-label="Cambiar horario"
                        >
                          {SLOT_ORDER.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </select>

                        {editingMeal.ingredients.map((ing) => (
                          <div
                            key={ing.id}
                            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}
                          >
                            <span style={{ fontSize: '0.76rem', fontWeight: 700, minWidth: 0, flex: 1 }}>
                              {ing.name}
                            </span>
                            <div className="gram-editor">
                              <input
                                type="number"
                                className="input gram-input mono"
                                value={ing.grams}
                                min={0}
                                max={3000}
                                onChange={(e) => handleEditGrams(ing.id, Number(e.target.value))}
                              />
                              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>g</span>
                            </div>
                          </div>
                        ))}

                        <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--primary-ink)' }} className="mono">
                          Nuevo total: {editingMeal.totals.kcal} kcal · P {editingMeal.totals.protein}g
                        </div>

                        <div style={{ display: 'flex', gap: '7px', justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setEditingMeal(null)}
                          >
                            <X size={13} /> Cancelar
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={handleSaveEdit}
                          >
                            <Check size={13} /> Guardar cambios
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </section>
          );
        })
      )}

      <p className="disclaimer-note">
        Aviso: Las estimaciones nutricionales por foto son orientativas y no sustituyen evaluación médica o nutricional clínica.
      </p>
    </div>
  );
}
