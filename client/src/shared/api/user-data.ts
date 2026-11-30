import axios from 'axios';
import { api } from '@/shared/api';

export type UserAppDataDto = {
	code: string;
	value: unknown;
	createdAt: string;
	updatedAt: string;
};

export type UserAppDataUpsertRequest = {
	code: string;
	value: unknown;
};

export async function listUserAppData(prefix?: string): Promise<UserAppDataDto[]> {
	const res = await api.get<{ items: UserAppDataDto[] }>('/user-data', {
		params: prefix ? { prefix } : undefined,
	});
	return res.data.items ?? [];
}

export async function getUserAppData(code: string): Promise<UserAppDataDto> {
	const res = await api.get<UserAppDataDto>(
		`/user-data/${encodeURIComponent(code)}`,
	);
	return res.data;
}

export async function upsertUserAppData(
	payload: UserAppDataUpsertRequest,
): Promise<UserAppDataDto> {
	const res = await api.put<UserAppDataDto>('/user-data', payload);
	return res.data;
}

export async function deleteUserAppData(code: string): Promise<void> {
	await api.delete(`/user-data/${encodeURIComponent(code)}`);
}

export async function getOptionalUserAppData(
	code: string,
): Promise<UserAppDataDto | null> {
	try {
		return await getUserAppData(code);
	} catch (error) {
		if (axios.isAxiosError(error) && error.response?.status === 404) {
			return null;
		}
		throw error;
	}
}

export const userDataApi = {
	list: listUserAppData,
	get: getUserAppData,
	getOptional: getOptionalUserAppData,
	upsert: upsertUserAppData,
	delete: deleteUserAppData,
} as const;
