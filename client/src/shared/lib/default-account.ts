export const DEFAULT_ACCOUNT_CODE = 'inccom.defaultAccountId';

export function parseDefaultAccountId(value: unknown): number | undefined {
	const id = typeof value === 'number' ? value : Number(value);
	return Number.isInteger(id) && id > 0 ? id : undefined;
}

export function resolveCreateAccountId(
	explicitId: number | undefined,
	storedId: number | undefined,
	availableIds: readonly number[],
): number | undefined {
	if (explicitId !== undefined) {
		return explicitId;
	}
	if (storedId === undefined || !availableIds.includes(storedId)) {
		return undefined;
	}
	return storedId;
}
