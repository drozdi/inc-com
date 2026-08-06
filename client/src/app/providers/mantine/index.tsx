import { MantineProvider } from '@mantine/core';
import { DatesProvider } from '@mantine/dates';
import { ModalsProvider } from '@mantine/modals';
import { Notifications } from '@mantine/notifications';
import 'dayjs/locale/ru';
import {
	createIncComColorSchemeManager,
	DEFAULT_THEME,
	readStoredTheme,
} from '@/shared/lib/theme';
import { themeMantine } from './theme';

const colorSchemeManager = createIncComColorSchemeManager();

export function ProviderMantine({ children }: { children: React.ReactNode }) {
	return (
		<MantineProvider
			theme={themeMantine}
			defaultColorScheme={readStoredTheme(DEFAULT_THEME)}
			colorSchemeManager={colorSchemeManager}
		>
			<DatesProvider settings={{ locale: 'ru' }}>
				<Notifications />
				<ModalsProvider>{children}</ModalsProvider>
			</DatesProvider>
		</MantineProvider>
	);
}
