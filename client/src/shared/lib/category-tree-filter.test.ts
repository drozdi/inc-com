import { describe, expect, it } from 'vitest';

import { filterCategoryTreeNodes } from './category-tree-filter';

const nodes = [
	{ id: '1', label: 'Продукты', keywords: 'хлеб', parentId: null },
	{ id: '2', label: 'Молочка', keywords: 'кефир, молоко', parentId: '1' },
];

describe('filter category tree', () => {
	it('matches label and keywords regardless of case', () => {
		expect([...filterCategoryTreeNodes(nodes, 'МОЛОЧКА').matchedIds]).toEqual(['2']);
		expect([...filterCategoryTreeNodes(nodes, 'МОЛОКО').matchedIds]).toEqual(['2']);
		expect([...filterCategoryTreeNodes(nodes, 'хЛеБ').matchedIds]).toEqual(['1']);
	});
});
