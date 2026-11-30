import { useAccountsQuery, useEnumsTypeAccount } from '@/entities/account';
import { userDataApi } from '@/shared/api';
import {
	DEFAULT_ACCOUNT_CODE,
	parseDefaultAccountId,
} from '@/shared/lib/default-account';
import {
	AccountColorDot,
	buildAccountSelectOptions,
	getAccountOptionColor,
	renderAccountSelectOption,
} from '@/shared/lib/format-account-select-label';
import { transactionNewUrl } from '@/shared/lib/transaction-url';
import { Button, Group, Select } from '@mantine/core';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

export function DefaultAccountBar() {
	const { data, isLoading } = useAccountsQuery();
	const types = useEnumsTypeAccount();
	const [accountId, setAccountId] = useState<string | null>(null);

	useEffect(() => {
		void userDataApi.getOptional(DEFAULT_ACCOUNT_CODE).then((row) => {
			const id = parseDefaultAccountId(row?.value);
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
		void userDataApi.upsert({
			code: DEFAULT_ACCOUNT_CODE,
			value: id ?? null,
		});
	}

	return (
		<Group align="flex-end" wrap="wrap">
			<Select
				label="Счёт по умолчанию"
				description="Свой или чужой, к которому есть доступ"
				data={options}
				value={accountId}
				onChange={save}
				searchable
				clearable
				renderOption={renderAccountSelectOption}
				leftSection={
					<AccountColorDot color={getAccountOptionColor(options, accountId)} />
				}
				leftSectionPointerEvents="none"
				placeholder={isLoading ? 'Загрузка…' : 'Не выбран'}
				nothingFoundMessage="Счета не найдены"
				w={{ base: '100%', sm: 320 }}
			/>
			<Button component={Link} to={transactionNewUrl('expense', selectedId)}>
				Добавить чек
			</Button>
		</Group>
	);
}
