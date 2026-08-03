import { queryClient } from '@/shared/api/query-client';
import { notification } from '@/shared/notification';
import { getterZustandMiddleware } from '@/shared/stores';
import { getErrorMessage } from '@/shared/utils/error';
import { create } from 'zustand';
import {
	requestUserProfileGet,
	requestUserProfileDelete,
	requestUserProfileUpdate,
	requestUserProfileUpdatePassword,
} from '../api/profile';

export const useStoreUserProfile = create<IStoreUserProfile>(
	getterZustandMiddleware((set, get) => ({
		isLoading: false,
		error: '',
		userData: undefined,
		setUserData(data: Partial<IUser>) {
			set({
				userData: {
					...(get().userData ?? ({} as IUser)),
					...data,
				},
			});
		},

		async load(reloading = false) {
			if (reloading) {
				queryClient.removeQueries({
					queryKey: ['user-profile'],
				});
			}
			set({
				isLoading: true,
				error: '',
			});
			try {
				const userData = await queryClient.fetchQuery({
					queryKey: ['user-profile'],
					queryFn: () => requestUserProfileGet(),
				});

				set({
					isLoading: false,
					userData,
				});
				return userData;
			} catch (e: unknown) {
				console.error(e);
				const error = getErrorMessage(e);
				set({
					isLoading: false,
					error,
				});
			}
			return undefined;
		},
		async update(userData: IUser) {
			set({
				isLoading: true,
				error: '',
			});
			try {
				const response = await requestUserProfileUpdate({
					email: userData.email,
					alias: userData.alias || userData.first_name || userData.email,
					first_name: userData.first_name,
					second_name: userData.second_name,
					patronymic: userData.patronymic,
					description: userData.description,
					phone: userData.phone,
				});
				set({
					isLoading: false,
					userData: {
						...(get().userData ?? ({} as IUser)),
						...response,
					},
				});
				queryClient.setQueryData(['user-profile'], response);
				notification.success('Профиль сохранён');
				return response;
			} catch (e: unknown) {
				console.error(e);
				const error = getErrorMessage(e, 'Ошибка обновления');
				notification.error(error);
				set({
					isLoading: false,
					error,
				});
			}
			return undefined;
		},
		async updatePassword(oldPassword: string, newPassword: string) {
			set({
				isLoading: true,
				error: '',
			});

			try {
				await requestUserProfileUpdatePassword(
					oldPassword,
					newPassword,
					newPassword,
				);
				set({
					isLoading: false,
				});
				notification.success('Пароль изменён');
				return true;
			} catch (e: unknown) {
				console.log(e);
				const error = getErrorMessage(e, 'Ошибка обновления пароля');
				notification.error(error);
				set({
					isLoading: false,
					error,
				});
			}
			return false;
		},
		async delete() {
			set({
				isLoading: false,
				error: '',
			});
			try {
				const res = await requestUserProfileDelete();
				return res;
			} catch (e: unknown) {
				console.log(e);
				const error = getErrorMessage(e, 'Ошибка удаления');

				notification.error(error);
				set({
					isLoading: false,
					error,
				});
			}
		},
		reset() {
			set({
				userData: undefined,
			});
		},
	})),
);
