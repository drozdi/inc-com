import { Setting } from './Setting';

export * from './Config';
export * from './Setting';

export const $setting = new Setting(
	{
		limit: 30,
		limits: ['15', '30', '50', '75', '100'],
		BASE_URL: '/',
		ACCESS_TOKEN_KEY: 'token.access',
		REFRESH_TOKEN_KEY: 'token.refresh',
		formatDate: 'DD.MM.YYYY',
		formatTime: 'HH:mm',
		formatTimeFull: 'HH:mm:ss',
		formatDateTime: '%formatDate% %formatTime%',
		formatDateTimeFull: '%formatDate% %formatTimeFull%',
		timeReload: 1000 * 60, // 1 минут
		timeNotification: 500, // 0.5 секунды
	},
	{
		BASE_URL: '/',
		ACCESS_TOKEN_KEY: 'token.access',
		REFRESH_TOKEN_KEY: 'token.refresh',
	},
	'inc-com',
);
