import { describe, it, expect, beforeAll } from 'vitest';
import { CURATED, loadUsda, personalToFoods, type Food } from './foods';
import { buildIndex, estimateMeal, recompute, totalKcal, type FoodIndex } from './estimate';
import { INDIAN } from '../data/indian';

let index: FoodIndex;
let usda: Food[];

beforeAll(async () => {
  usda = await loadUsda();
  index = buildIndex(CURATED, usda);
});

// [meal text, expected matched food names in order, expected total kcal]
// Totals are what a careful person would get by hand from typical portion values; the estimate must land within 12%.
const FIXTURES: [string, string[], number][] = [
  ['2 roti, 1 katori dal', ['Roti', 'Dal'], 380],
  ['2 rotis and a katori dal', ['Roti', 'Dal'], 380],
  ['2 roti, 1 katori rajma, salad', ['Roti', 'Rajma', 'Green salad'], 460],
  ['1 cup rice, chicken curry', ['Rice', 'Chicken curry'], 620],
  ['3 idli with sambar and coconut chutney', ['Idli', 'Sambar', 'Coconut chutney'], 315],
  ['masala dosa', ['Masala dosa'], 380],
  ['1 plate poha and chai', ['Poha', 'Chai'], 340],
  ['2 aloo paratha with curd', ['Aloo paratha', 'Dahi'], 680],
  ['aloo paratha, 1 tsp butter, pickle', ['Aloo paratha', 'Butter', 'Pickle'], 344],
  ['plate of veg biryani with raita', ['Veg biryani', 'Raita'], 590],
  ['chicken biryani', ['Chicken biryani'], 600],
  ['chole bhature', ['Chole bhature'], 850],
  ['2 samosa and a cup of tea', ['Samosa', 'Chai'], 610],
  ['vada pav', ['Vada pav'], 300],
  ['pav bhaji', ['Pav bhaji'], 450],
  ['1 bowl dal makhani, 2 butter naan', ['Dal makhani', 'Butter naan'], 1180],
  ['paneer butter masala, 2 roti', ['Paneer butter masala', 'Roti'], 580],
  ['palak paneer and jeera rice', ['Palak paneer', 'Jeera rice'], 530],
  ['1 glass lassi', ['Lassi'], 250],
  ['a glass of chaas', ['Chaas'], 60],
  ['2 gulab jamun', ['Gulab jamun'], 300],
  ['6 pani puri', ['Pani puri'], 210],
  ['upma and filter coffee', ['Upma', 'Coffee'], 360],
  ['dal chawal', ['Dal chawal'], 380],
  ['rajma chawal', ['Rajma chawal'], 450],
  ['1 katori moong dal, 1 katori bhindi, 2 phulka', ['Moong dal', 'Bhindi', 'Roti'], 480],
  ['2 eggs, 1 slice toast with butter, coffee with milk', ['Egg', 'Toast', 'Butter', 'Coffee with milk'], 298],
  ['2 large eggs', ['Egg'], 144],
  ['1 cup oatmeal with a banana', ['Oatmeal', 'Banana'], 270],
  ['greek yogurt with blueberries and honey', ['Greek yogurt', 'Blueberries', 'Honey'], 249],
  ['200g chicken breast', ['Chicken breast'], 330],
  ['turkey sandwich and an apple', ['Sandwich', 'Apple'], 445],
  ['2 slices pizza and a coke', ['Pizza', 'Soda'], 710],
  ['cheeseburger with fries', ['Cheeseburger', 'French fries'], 915],
  ['10 almonds', ['Almonds'], 70],
  ['a handful of almonds', ['Almonds'], 175],
  ['2 tbsp peanut butter on toast', ['Peanut butter', 'Toast'], 270],
  ['1 cup milk', ['Milk'], 150],
  ['a glass of milk', ['Milk'], 156],
  ['chicken 65', ['Chicken 65'], 300],
  ['2 cups pasta with a tbsp olive oil', ['Pasta', 'Olive oil'], 560],
  ['1 tbsp ghee', ['Ghee'], 135],
  ['3 dates', ['Dates'], 198],
];

describe('estimateMeal fixtures', () => {
  it.each(FIXTURES)('"%s"', (text, names, expected) => {
    const items = estimateMeal(text, index);
    expect(items.map((i) => i.food?.name)).toEqual(names);
    const total = totalKcal(items);
    expect(Math.abs(total - expected) / expected).toBeLessThanOrEqual(0.12);
  });

  it(`covers ${FIXTURES.length} phrases`, () => {
    expect(FIXTURES.length).toBeGreaterThanOrEqual(40);
  });
});

describe('estimate details', () => {
  it('falls back to USDA for foods outside the curated tables', () => {
    const [item] = estimateMeal('1 cup lentils raw', index);
    expect(item.food?.source).toBe('usda');
    expect(item.food?.name).toMatch(/^Lentils, raw/);
    expect(item.kcal).toBeGreaterThan(600); // 192 g × 352 kcal/100 g ≈ 676
  });

  it('flags unknown foods with zero calories', () => {
    const [item] = estimateMeal('zzqx blorp', index);
    expect(item.food).toBeUndefined();
    expect(item.confidence).toBe('none');
    expect(item.kcal).toBe(0);
  });

  it('converts between volume units', () => {
    const [item] = estimateMeal('2 cups dal', index); // 480 ml vs 150 ml katori
    expect(item.kcal).toBe(Math.round(180 * (480 / 150)));
  });

  it('prefers personal foods', () => {
    const personal = personalToFoods([{ id: 'p1', updatedAt: 1, name: 'roti', unit: 'piece', kcalPerUnit: 70 }]);
    const idx = buildIndex([...personal, ...CURATED], usda);
    const [item] = estimateMeal('3 roti', idx);
    expect(item.food?.source).toBe('personal');
    expect(item.kcal).toBe(210);
  });

  it('recomputes when the user picks another food or changes quantity', () => {
    const [item] = estimateMeal('2 roti', index);
    const naan = item.alternatives.find((f) => f.name === 'Naan') ?? CURATED.find((f) => f.name === 'Naan')!;
    expect(recompute(item, naan).kcal).toBe(520);
    expect(recompute(item, item.food, 3).kcal).toBe(300);
  });

  it('has about 300 Indian dishes', () => {
    const rows = INDIAN.split('\n').filter((l) => l.includes('|'));
    expect(rows.length).toBeGreaterThanOrEqual(280);
  });
});
