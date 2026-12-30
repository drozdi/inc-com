import { describe, expect, it } from 'vitest';

import { pickCategoryIdForName, scoreCategoryMatch } from './match-category-by-name';

const categories = [
	{ id: 1, label: 'Без категории', isDefault: true, type: 'expense', keywords: '' },
	{ id: 2, label: 'Продукты', type: 'expense', keywords: 'молоко, хлеб' },
	{ id: 3, label: 'Молочка', type: 'expense', keywords: 'молоко, кефир, творог' },
	{ id: 4, label: 'Кафе', type: 'expense', keywords: 'латте, кофе' },
];

describe('match category by name', () => {
	it('counts category label as a keyword', () => {
		expect(scoreCategoryMatch('Кафе Латте 350 мл', categories[3])).toEqual({
			matches: 2,
			length: 'кафе'.length + 'латте'.length,
		});
	});

	it('picks the category with more keyword matches', () => {
		expect(pickCategoryIdForName('Молоко кефир творог 5%', categories, 'expense')).toBe(3);
	});

	it('matches keywords regardless of case', () => {
		expect(pickCategoryIdForName('МОЛОКО КЕФИР ТВОРОГ 5%', categories, 'expense')).toBe(3);
		expect(scoreCategoryMatch('КАФЕ ЛАТТЕ', categories[3])).toEqual({
			matches: 2,
			length: 'кафе'.length + 'латте'.length,
		});
	});

	it('falls back to the default category when nothing matches', () => {
		expect(pickCategoryIdForName('Неизвестный товар', categories, 'expense')).toBe(1);
	});
});
