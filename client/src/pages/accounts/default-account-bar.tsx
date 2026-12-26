import { useAccountsQuery, useEnumsTypeAccount } from '@/entities/account';
import { userDataApi } from '@/shared/api';
import {
	DEFAULT_ACCOUNT_CODE,
	parseDefaultAccountId,
	readDefaultAccountId,
} from '@/shared/lib/default-account';
import { AccountSelect } from '@/shared/lib/account-select';
import { invalidateDefaultAccountId } from '@/shared/lib/use-default-account-id';
import { buildAccountSelectOptions } from '@/shared/lib/format-account-select-label';
import { transactionNewUrl } from '@/shared/lib/transaction-url';
import { Button, Group } from '@mantine/core';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

export function DefaultAccountBar() {
	const { data, isLoading } = useAccountsQuery();
	const types = useEnumsTypeAccount();
	const [accountId, setAccountId] = useState<string | null>(null);

	useEffect(() => {
		void readDefaultAccountId().then((id) => {
			if (id) {
				setAccountId(String(id));
			}
		});
	}, []);

	const options = useMemo(
		() =>
			buildAccountSelectOptions(data?.items ?? [], types.findLabelByCode),
		[data?.items, types.findLabelByCode],
	);

	const selectedId = parseDefaultAccountId(accountId);

	function save(value: string | null) {
		setAccountId(value);
		const id = parseDefaultAccountId(value);
		void userDataApi
			.upsert({
				code: DEFAULT_ACCOUNT_CODE,
				value: id ?? null,
			})
			.then(() => invalidateDefaultAccountId());
	}

	return (
		<Group align="flex-end" wrap="wrap">
			<AccountSelect
				label="Счёт по умолчанию"
				description="Свой или чужой, к которому есть доступ"
				data={options}
				value={accountId}
				onChange={save}
				clearable
				placeholder={isLoading ? 'Загрузка…' : 'Не выбран'}
				w={{ base: '100%', sm: 320 }}
			/>
			<Button component={Link} to={transactionNewUrl('expense', selectedId)}>
				Добавить чек
			</Button>
		</Group>
	);
}
