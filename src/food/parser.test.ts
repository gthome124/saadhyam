import { describe, it, expect } from 'vitest';
import { parseItem, singular, splitChunks, splitConnectors } from './parser';

describe('parser', () => {
  it('singularizes', () => {
    expect(singular('rotis')).toBe('roti');
    expect(singular('tomatoes')).toBe('tomato');
    expect(singular('berries')).toBe('berry');
    expect(singular('glass')).toBe('glass');
    expect(singular('hummus')).toBe('hummus');
  });

  it('splits chunks and connectors', () => {
    expect(splitChunks('2 roti, 1 katori dal; salad\nchai')).toEqual(['2 roti', '1 katori dal', 'salad', 'chai']);
    expect(splitConnectors('toast with butter and jam')).toEqual(['toast', 'butter', 'jam']);
  });

  it.each([
    ['2 rotis', 2, undefined, 'roti'],
    ['1 katori dal', 1, 'katori', 'dal'],
    ['half a cup of rice', 0.5, 'cup', 'rice'],
    ['1 1/2 cups milk', 1.5, 'cup', 'milk'],
    ['½ cup oats', 0.5, 'cup', 'oat'],
    ['200g chicken breast', 200, 'g', 'chicken breast'],
    ['chicken breast 150 g', 150, 'g', 'chicken breast'],
    ['roti x 3', 3, undefined, 'roti'],
    ['3x idli', 3, undefined, 'idli'],
    ['a couple of eggs', 2, undefined, 'egg'],
    ['a few almonds', 3, undefined, 'almond'],
    ['one and a half roti', 1.5, undefined, 'roti'],
    ['2 tbsp peanut butter', 2, 'tbsp', 'peanut butter'],
    ['a glass of chaas', 1, 'glass', 'chaas'],
    ['dal', 1, undefined, 'dal'],
  ])('reads "%s"', (text, qty, unit, food) => {
    const p = parseItem(text);
    expect(p.qty).toBe(qty);
    expect(p.unit?.key).toBe(unit);
    expect(p.food).toBe(food);
  });

  it('reads sizes', () => {
    const p = parseItem('2 large eggs');
    expect(p.qty).toBe(2);
    expect(p.size?.key).toBe('large');
    expect(p.food).toBe('egg');
    expect(parseItem('1 small katori rice').size?.key).toBe('small');
  });
});
