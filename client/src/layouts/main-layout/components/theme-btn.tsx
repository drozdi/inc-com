import {
	ActionIcon,
	useComputedColorScheme,
	useMantineColorScheme,
} from '@mantine/core';
import { TbMoon, TbSun } from 'react-icons/tb';
import { useStoreAuth } from '@/entities/user';
import {
	persistThemeToServer,
	type ThemePreference,
	writeStoredTheme,
} from '@/shared/lib/theme';

export function ThemeBtn() {
	const { setColorScheme } = useMantineColorScheme();
	const computedColorScheme = useComputedColorScheme('light', {
		getInitialValueInEffect: true,
	});
	const isAuthenticated = useStoreAuth((s) => s.isAuthenticated);

	async function handleToggle() {
		const next: ThemePreference =
			computedColorScheme === 'light' ? 'dark' : 'light';
		writeStoredTheme(next);
		setColorScheme(next);
		if (isAuthenticated) {
			try {
				await persistThemeToServer(next);
			} catch (error) {
				console.warn('[inc-com] Failed to persist theme', error);
			}
		}
	}

	return (
		<ActionIcon
			onClick={() => {
				void handleToggle();
			}}
			variant="default"
			aria-label="Toggle color scheme"
			size="xl"
			radius="100%"
		>
			<TbSun
				style={{
					display: computedColorScheme === 'light' ? 'block' : 'none',
				}}
			/>
			<TbMoon
				style={{
					display: computedColorScheme === 'dark' ? 'block' : 'none',
				}}
			/>
		</ActionIcon>
	);
}
