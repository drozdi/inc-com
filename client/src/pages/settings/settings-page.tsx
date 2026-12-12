import { useAccountsQuery } from '@/entities/account';
import { PersonalForm } from '@/features/lk/personal-form';
import { ThemeBtn } from '@/layouts/main-layout/components/theme-btn';
import { Template } from '@/layouts';
import { FnsSettingsPage } from '@/pages/fns/fns-settings-page';
import { userDataApi } from '@/shared/api';
import {
	DEFAULT_ACCOUNT_CODE,
	parseDefaultAccountId,
} from '@/shared/lib/default-account';
import { Select, Stack, Text } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

const SECTIONS = [
	{ value: 'profile', label: 'Профиль' },
	{ value: 'password', label: 'Пароль' },
	{ value: 'receipts', label: 'Проверка чеков' },
	{ value: 'default-account', label: 'Счёт по умолчанию' },
	{ value: 'import', label: 'Импорт CSV' },
	{ value: 'appearance', label: 'Оформление' },
];

function DefaultAccountSection() {
	const accounts = useAccountsQuery();
	const [accountId, setAccountId] = useState<string | null>(null);

	useEffect(() => {
		void userDataApi.getOptional(DEFAULT_ACCOUNT_CODE).then((row) => {
			const id = parseDefaultAccountId(row?.value);
			setAccountId(id ? String(id) : null);
		});
	}, []);

	return (
		<Select
			label="Счёт по умолчанию"
			description="Подставляется в новую операцию. На карточке счёта это звезда."
			data={(accounts.data?.items ?? []).map((account) => ({
				value: String(account.id),
				label: account.label,
			}))}
			value={accountId}
			clearable
			onChange={(value) => {
				setAccountId(value);
				void userDataApi.upsert({
					code: DEFAULT_ACCOUNT_CODE,
					value: value ? Number(value) : null,
				});
			}}
		/>
	);
}

export function SettingsPage() {
	const [searchParams, setSearchParams] = useSearchParams();
	const section = SECTIONS.some((item) => item.value === searchParams.get('section'))
		? (searchParams.get('section') as string)
		: 'profile';

	return (
		<>
			<Template.Title>Настройки</Template.Title>
			<Stack gap="md" maw={720}>
				<Select
					aria-label="Раздел настроек"
					data={SECTIONS}
					value={section}
					allowDeselect={false}
					onChange={(value) => {
						if (!value) {
							return;
						}
						setSearchParams({ section: value }, { replace: true });
					}}
				/>
				{section === 'profile' ? <PersonalForm part="profile" /> : null}
				{section === 'password' ? <PersonalForm part="password" /> : null}
				{section === 'receipts' ? <FnsSettingsPage hideTitle /> : null}
				{section === 'default-account' ? <DefaultAccountSection /> : null}
				{section === 'import' ? (
					<Text size="sm">
						Файл CSV: дата;сумма;комментарий. Импорт создаёт операции расхода на выбранном
						счёте. Предпросмотр будет на этом экране.
					</Text>
				) : null}
				{section === 'appearance' ? (
					<Stack gap="xs">
						<Text size="sm">Тема оформления</Text>
						<ThemeBtn />
					</Stack>
				) : null}
			</Stack>
		</>
	);
}
