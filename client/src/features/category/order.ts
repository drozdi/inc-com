export interface CategoryOrderItem {
	id: number;
	parentId: number | null;
	order: number;
}

export function isDefaultParent(
	parentId: number | null | undefined,
	categories: ICategory[],
): boolean {
	if (!parentId) {
		return false;
	}
	return categories.some((category) => category.id === parentId && category.isDefault);
}

export function normalizeParentId(
	category: ICategory,
	categories: ICategory[],
): number | null {
	const parentId = category.parentId ?? null;
	if (parentId === null || isDefaultParent(parentId, categories)) {
		return null;
	}
	return parentId;
}

export function sortSiblings(list: ICategory[]): ICategory[] {
	return [...list].sort(
		(a, b) => a.sort - b.sort || a.label.localeCompare(b.label, 'ru'),
	);
}

export function siblingsOf(
	categories: ICategory[],
	parentId: number | null,
	excludeId?: number,
): ICategory[] {
	return sortSiblings(
		categories.filter(
			(category) =>
				!category.isDefault &&
				normalizeParentId(category, categories) === parentId &&
				category.id !== excludeId,
		),
	);
}

export function applySiblingOrder(
	categories: ICategory[],
	draggedId: number,
	parentId: number | null,
	ordered: ICategory[],
): ICategory[] {
	const nextSort = new Map<number, { parentId: number | null; sort: number }>();
	ordered.forEach((category, index) => {
		nextSort.set(category.id, {
			parentId: category.id === draggedId ? parentId : normalizeParentId(category, categories),
			sort: (index + 1) * 10,
		});
	});
	return categories.map((category) => {
		const next = nextSort.get(category.id);
		if (!next) {
			return category;
		}
		return { ...category, parentId: next.parentId, sort: next.sort };
	});
}

export function moveSibling(
	categories: ICategory[],
	categoryId: number,
	direction: -1 | 1,
): ICategory[] | null {
	const category = categories.find((item) => item.id === categoryId);
	if (!category || category.isDefault) {
		return null;
	}
	const parentId = normalizeParentId(category, categories);
	const siblings = siblingsOf(categories, parentId);
	const index = siblings.findIndex((item) => item.id === categoryId);
	const target = index + direction;
	if (index < 0 || target < 0 || target >= siblings.length) {
		return null;
	}
	const ordered = [...siblings];
	const current = ordered[index];
	const swap = ordered[target];
	if (!current || !swap) {
		return null;
	}
	ordered[index] = swap;
	ordered[target] = current;
	return applySiblingOrder(categories, categoryId, parentId, ordered);
}

export function sortTreeAlphabetically(categories: ICategory[], type: string): ICategory[] {
	const custom = categories.filter((category) => !category.isDefault && category.type === type);
	const byParent = new Map<number | null, ICategory[]>();
	for (const category of custom) {
		const parentId = normalizeParentId(category, categories);
		const list = byParent.get(parentId) ?? [];
		list.push(category);
		byParent.set(parentId, list);
	}
	const nextSort = new Map<number, number>();
	for (const list of byParent.values()) {
		[...list]
			.sort((a, b) => a.label.localeCompare(b.label, 'ru'))
			.forEach((category, index) => {
				nextSort.set(category.id, (index + 1) * 10);
			});
	}
	return categories.map((category) => {
		const sort = nextSort.get(category.id);
		return sort === undefined ? category : { ...category, sort };
	});
}

export function buildReorderPayload(categories: ICategory[], type: string): CategoryOrderItem[] {
	return categories
		.filter((category) => !category.isDefault && category.type === type)
		.map((category) => ({
			id: category.id,
			parentId: normalizeParentId(category, categories),
			order: category.sort,
		}));
}
