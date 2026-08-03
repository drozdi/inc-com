import { api } from '@/shared/api';

export type UserProfileDto = {
	id: number;
	login?: string | null;
	email?: string | null;
	alias?: string | null;
	name?: string | null;
	second_name?: string | null;
	first_name?: string | null;
	patronymic?: string | null;
	description?: string | null;
	phone?: string | null;
	date_register?: string | null;
	last_login?: string | null;
	x_timestamp?: string | null;
};

export function mapProfileToUser(data: UserProfileDto): IUser {
	const alias = data.alias ?? data.name ?? '';
	return {
		id: data.id,
		login: data.login ?? undefined,
		email: data.email ?? '',
		alias,
		name: data.name ?? alias,
		second_name: data.second_name ?? '',
		first_name: data.first_name ?? '',
		patronymic: data.patronymic ?? '',
		description: data.description ?? '',
		phone: data.phone ?? '',
		date_register: data.date_register ?? '',
		last_login: data.last_login ?? '',
		x_timestamp: data.x_timestamp ?? '',
	};
}

export async function requestUserProfileGet(): Promise<IUser> {
	const res = await api.get<UserProfileDto>('/user_profile/');
	return mapProfileToUser(res.data);
}

export async function requestUserProfileDelete() {
	const res = await api.delete('/user_profile/');
	return res.data;
}

export async function requestUserProfileUpdate(
	userData: Partial<IUser> & {
		old_password?: string;
		password?: string;
		confirm_password?: string;
	},
): Promise<IUser> {
	const res = await api.patch<UserProfileDto>('/user_profile/', userData);
	return mapProfileToUser(res.data);
}

export async function requestUserProfileUpdatePassword(
	oldPassword: string,
	newPassword: string,
	confirmPassword = newPassword,
) {
	const res = await api.post('/user_profile/reset_password/', {
		password: newPassword,
		confirm_password: confirmPassword,
		old_password: oldPassword,
	});
	return res.data;
}
