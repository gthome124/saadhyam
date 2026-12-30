import { deleteCombo, deletePersonalFood, listCombos, listPersonalFoods } from '../db/repo';
import { useLive } from '../lib/hooks';

export function MyFoodsCard() {
  const foods = useLive(listPersonalFoods) ?? [];
  const combos = useLive(listCombos) ?? [];
  return (
    <div class="card" aria-label="My foods and combos">
      <h2>My foods and combos</h2>
      <p class="small muted">Corrections you make in the calorie check are saved here and used first next time.</p>
      {foods.length === 0 && combos.length === 0 && <p class="muted small">Nothing saved yet.</p>}
      <ul class="list">
        {foods.map((f) => (
          <li key={f.id}>
            <span class="grow">{f.name} <span class="muted small">· {f.kcalPerUnit} kcal per {f.unit}</span></span>
            <button class="link danger" aria-label={`Delete ${f.name}`} onClick={() => deletePersonalFood(f.id)}>Delete</button>
          </li>
        ))}
        {combos.map((c) => (
          <li key={c.id}>
            <span class="grow">🍱 {c.name} <span class="muted small">· {c.kcal} kcal</span></span>
            <button class="link danger" aria-label={`Delete combo ${c.name}`} onClick={() => deleteCombo(c.id)}>Delete</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
