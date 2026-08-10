import type { AxiosInstance } from 'axios';
import { $setting } from '../';
import { AxiosInterceptor } from '../utils/Axios-Interceptor';
export { queryClient } from './query-client';
export * from './user-data';

export const api = new AxiosInterceptor({
	baseURL: import.meta.env.VITE_API_URL || '/api',
	message401: 'Expired JWT Token',
	accessToken: 'token',
	refreshToken: 'refresh_token',
	accessTokenKey: $setting.get('ACCESS_TOKEN_KEY'),
	refreshTokenKey: $setting.get('REFRESH_TOKEN_KEY'),
	headers: {
		'Content-Type': 'application/json',
	},
	urlRefreshToken: async (refreshToken: string, axios: AxiosInstance) => {
		return (
			await axios.post('/token/refresh', {
				refresh_token: refreshToken,
			})
		).data;
	},
});
