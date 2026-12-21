import { useStoreAccounts } from '@/entities/account/model/store';
import { useStoreCategories } from '@/entities/transaction-category/model/store';
import { useStoreUserProfile } from '@/entities/user/model/store-profile';
import { queryClient } from '@/shared/api/query-client';

export function clearUserSession() {
	queryClient.clear();
	useStoreUserProfile.getState().reset();
	useStoreAccounts.setState({
		list: [],
		isLoading: false,
		error: '',
	});
	useStoreCategories.setState({
		list: [],
		loadedAccountIds: [],
		isLoading: false,
		error: '',
	});
}
