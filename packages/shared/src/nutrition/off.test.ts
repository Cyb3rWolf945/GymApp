import { describe, expect, it } from 'vitest';
import { parseOffProduct } from './off';

const full = {
  status: 1,
  product: {
    product_name: 'Oat Flakes',
    generic_name: 'Rolled oats',
    nutriments: { 'energy-kcal_100g': 389, proteins_100g: 13.2, carbohydrates_100g: 66.3, fat_100g: 6.9 },
  },
};

const kjOnly = {
  status: 1,
  product: {
    product_name: 'Quinoa',
    nutriments: { energy_100g: 1534, proteins_100g: 14.1, carbohydrates_100g: 64.2, fat_100g: 6.1 },
  },
};

const notFound = { status: 0, product: {} };

describe('parseOffProduct', () => {
  it('parses a full product', () => {
    expect(parseOffProduct(full)).toEqual({ name: 'Oat Flakes', kcal100: 389, proteinG100: 13.2, carbsG100: 66.3, fatG100: 6.9 });
  });
  it('falls back to kJ when kcal is missing', () => {
    const r = parseOffProduct(kjOnly)!;
    expect(r.name).toBe('Quinoa');
    expect(r.kcal100).toBe(Math.round(1534 / 4.184));
    expect(r.fatG100).toBe(6.1);
  });
  it('returns null when status is not 1', () => {
    expect(parseOffProduct(notFound)).toBeNull();
  });
  it('returns null when kcal is missing entirely', () => {
    expect(parseOffProduct({ status: 1, product: { product_name: 'X', nutriments: { proteins_100g: 1 } } })).toBeNull();
  });
  it('returns null for a missing product name', () => {
    expect(parseOffProduct({ status: 1, product: { nutriments: { 'energy-kcal_100g': 100 } } })).toBeNull();
  });
  it('falls back to generic_name for the name', () => {
    expect(parseOffProduct({ status: 1, product: { generic_name: 'Generic oats', nutriments: { 'energy-kcal_100g': 100 } } })?.name).toBe('Generic oats');
  });
  it('uses generic_name when product_name is empty, and the first brand', () => {
    const r = parseOffProduct({ status: 1, product: { product_name: '  ', generic_name: 'Rolled oats', brands: 'Acme, Other', nutriments: { 'energy-kcal_100g': 380 } } });
    expect(r).toEqual({ name: 'Rolled oats', brand: 'Acme', kcal100: 380, proteinG100: 0, carbsG100: 0, fatG100: 0 });
  });
  it('returns null for a negative energy value', () => {
    expect(parseOffProduct({ status: 1, product: { product_name: 'X', nutriments: { 'energy-kcal_100g': -5 } } })).toBeNull();
  });
});
