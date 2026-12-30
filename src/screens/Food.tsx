import { useState } from 'preact/hooks';
import { MealForm } from '../components/MealForm';
import { CalorieCard } from '../components/CalorieCard';
import { deleteMeal, mealsForDay } from '../db/repo';
import type { Meal } from '../db/types';
import { addDays, dayKey, formatDay, formatTime } from '../lib/date';
import { useLive } from '../lib/hooks';

export function FoodScreen() {
  const [day, setDay] = useState(dayKey());
  const meals = useLive(() => mealsForDay(day), [day]) ?? [];
  const [editing, setEditing] = useState<Meal | undefined>();
  const total = meals.reduce((s, m) => s + m.kcal, 0);
  const isToday = day === dayKey();

  return (
    <section>
      <h1>Food</h1>
      {editing ? (
        <MealForm key={editing.id} editing={editing} onDone={() => setEditing(undefined)} onCancel={() => setEditing(undefined)} />
      ) : (
        <MealForm />
      )}

      <div class="card" aria-label="Meals for the day">
        <div class="row spread">
          <button class="link" aria-label="Previous day" onClick={() => setDay(addDays(day, -1))}>‹</button>
          <h2 style={{ margin: 0 }}>{isToday ? 'Today' : formatDay(day, { weekday: 'short', month: 'short', day: 'numeric' })}</h2>
          <button class="link" aria-label="Next day" disabled={isToday} onClick={() => setDay(addDays(day, 1))}>›</button>
        </div>
        <p data-testid="day-total"><strong>{total.toLocaleString()} kcal</strong> <span class="muted small">eaten</span></p>
        <CalorieCard day={day} compact />
        {meals.length === 0 ? (
          <p class="muted">No meals logged.</p>
        ) : (
          <ul class="list" aria-label="Meals">
            {meals.map((m) => (
              <li key={m.id}>
                <div class="grow">
                  <strong>{m.description}</strong>
                  <div class="muted small">
                    {formatTime(m.ts)}{m.mealType ? ` · ${m.mealType}` : ''} · {m.kcal} kcal
                  </div>
                </div>
                <button class="link" onClick={() => setEditing(m)}>Edit</button>
                <button class="link danger" aria-label={`Delete ${m.description}`} onClick={() => confirm('Delete this meal?') && deleteMeal(m.id)}>Delete</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
