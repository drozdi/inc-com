export interface CategoryMatchSource {
	id?: number;
	value?: string;
	label: string;
	keywords?: string | null;
	isDefault?: boolean;
	type?: string;
}

function splitKeywords(raw: string | null | undefined): string[] {
	return (raw ?? '')
		.split(/[,;\n]+/)
		.map((word) => word.trim().toLowerCase())
		.filter(Boolean);
}

export function categoryMatchKeywords(category: CategoryMatchSource): string[] {
	const words = splitKeywords(category.keywords);
	const label = category.label.trim().toLowerCase();
	if (label) {
		words.push(label);
	}
	return [...new Set(words)];
}

export function scoreCategoryMatch(
	name: string,
	category: CategoryMatchSource,
): { matches: number; length: number } {
	const haystack = name.trim().toLowerCase();
	if (!haystack) {
		return { matches: 0, length: 0 };
	}

	let matches = 0;
	let length = 0;
	for (const word of categoryMatchKeywords(category)) {
		if (haystack.includes(word)) {
			matches += 1;
			length += word.length;
		}
	}

	return { matches, length };
}

function categoryIdOf(category: CategoryMatchSource): number | undefined {
	if (typeof category.id === 'number' && category.id > 0) {
		return category.id;
	}
	const parsed = Number(category.value);
	return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

export function pickCategoryIdForName(
	name: string | undefined,
	categories: CategoryMatchSource[],
	type?: string,
): number | undefined {
	const haystack = (name ?? '').trim();
	let best: { id: number; matches: number; length: number } | null = null;

	for (const category of categories) {
		if (category.isDefault) {
			continue;
		}
		if (type && category.type && category.type !== type) {
			continue;
		}
		const id = categoryIdOf(category);
		if (!id) {
			continue;
		}
		const score = scoreCategoryMatch(haystack, category);
		if (score.matches === 0) {
			continue;
		}
		if (
			best === null ||
			score.matches > best.matches ||
			(score.matches === best.matches && score.length > best.length)
		) {
			best = { id, matches: score.matches, length: score.length };
		}
	}

	if (best) {
		return best.id;
	}

	const fallback = categories.find(
		(category) => category.isDefault && (!type || !category.type || category.type === type),
	);
	return fallback ? categoryIdOf(fallback) : undefined;
}
