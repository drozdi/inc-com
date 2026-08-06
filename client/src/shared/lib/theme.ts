import type { MantineColorScheme, MantineColorSchemeManager } from '@mantine/core';
import { isMantineColorScheme } from '@mantine/core';
import { upsertUserAppData, getUserAppData } from '@/shared/api/user-data';

export type ThemePreference = 'light' | 'dark' | 'auto';

export const DEFAULT_THEME: ThemePreference = 'light';

/** localStorage key for IncCom theme preference */
export const THEME_STORAGE_KEY = 'inc-com.theme';

/** user_app_data code (shared DB / ADR namespace) */
export const THEME_APP_DATA_CODE = 'inccom.ui.theme';

export function isThemePreference(value: unknown): value is ThemePreference {
	return value === 'light' || value === 'dark' || value === 'auto';
}

export function readStoredTheme(
	defaultValue: ThemePreference = DEFAULT_THEME,
): ThemePreference {
	if (typeof window === 'undefined') {
		return defaultValue;
	}
	try {
		const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
		if (raw === null) {
			return defaultValue;
		}
		const parsed = JSON.parse(raw) as unknown;
		return isThemePreference(parsed) ? parsed : defaultValue;
	} catch {
		return defaultValue;
	}
}

export function writeStoredTheme(value: ThemePreference): void {
	try {
		const next = JSON.stringify(value);
		const current = window.localStorage.getItem(THEME_STORAGE_KEY);
		if (current === next) {
			return;
		}
		window.localStorage.setItem(THEME_STORAGE_KEY, next);
	} catch (error) {
		console.warn('[inc-com] Unable to save color scheme.', error);
	}
}

/** Persist theme to user_app_data (authenticated). Local write is always done by manager. */
export async function persistThemeToServer(value: ThemePreference): Promise<void> {
	await upsertUserAppData({
		code: THEME_APP_DATA_CODE,
		value,
	});
}

/** Load theme from user_app_data and mirror into localStorage. */
export async function hydrateThemeFromServer(): Promise<ThemePreference | null> {
	try {
		const row = await getUserAppData(THEME_APP_DATA_CODE);
		if (!isThemePreference(row.value)) {
			return null;
		}
		writeStoredTheme(row.value);
		return row.value;
	} catch {
		return null;
	}
}

/**
 * Mantine color scheme manager backed by localStorage.
 * Server sync is handled separately after auth.
 */
export function createIncComColorSchemeManager(): MantineColorSchemeManager {
	let handleStorageEvent: ((event: StorageEvent) => void) | null = null;

	return {
		get: (defaultValue) =>
			readStoredTheme((defaultValue as ThemePreference) ?? DEFAULT_THEME),
		set: (value: MantineColorScheme) => {
			if (!isMantineColorScheme(value) || !isThemePreference(value)) {
				return;
			}
			writeStoredTheme(value);
		},
		subscribe: (onUpdate) => {
			handleStorageEvent = (event) => {
				if (
					event.storageArea !== window.localStorage ||
					event.key !== THEME_STORAGE_KEY
				) {
					return;
				}
				if (event.newValue === null) {
					onUpdate(DEFAULT_THEME);
					return;
				}
				try {
					const parsed = JSON.parse(event.newValue) as unknown;
					if (isThemePreference(parsed)) {
						onUpdate(parsed);
					}
				} catch {
					// ignore
				}
			};
			window.addEventListener('storage', handleStorageEvent);
		},
		unsubscribe: () => {
			if (handleStorageEvent) {
				window.removeEventListener('storage', handleStorageEvent);
			}
		},
		clear: () => {
			window.localStorage.removeItem(THEME_STORAGE_KEY);
		},
	};
}
