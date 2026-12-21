import {
	ACCOUNTS_LIST_PARAMS,
	ACCOUNTS_LIST_QUERY_KEY,
	requestAccountList,
} from '@/entities/account';
import { useStoreCategories } from '@/entities/transaction-category';
import { useStoreAuth, useStoreUserProfile } from '@/entities/user';
import { queryClient } from '@/shared/api';
import { clearUserSession } from '@/shared/lib/clear-user-session';
import { hydrateThemeFromServer } from '@/shared/lib/theme';
import { Loading } from '@/shared/ui';
import { useMantineColorScheme } from '@mantine/core';
import { useEffect } from 'react';

export function AppLoader({ children }: { children: React.ReactNode }) {
	const isAuthLoading = useStoreAuth((s) => s.isLoading);
	const isAuthenticated = useStoreAuth((s) => s.isAuthenticated);
	const { setColorScheme } = useMantineColorScheme();

	useEffect(() => {
		void useStoreAuth.getState().load();
	}, []);

	useEffect(() => {
		if (!isAuthenticated) {
			clearUserSession();
			return;
		}
		void useStoreUserProfile.getState().load(true);
		void queryClient.prefetchQuery({
			queryKey: ACCOUNTS_LIST_QUERY_KEY,
			queryFn: () => requestAccountList(ACCOUNTS_LIST_PARAMS),
		});
		void useStoreCategories.getState().load(true);
		void hydrateThemeFromServer().then((theme) => {
			if (theme) {
				setColorScheme(theme);
			}
		});
	}, [isAuthenticated, setColorScheme]);

	return (
		<Loading active={isAuthLoading} keepMounted>
			{children}
		</Loading>
	);
}
