import { requestTransactionList } from '@/entities/transaction';
import { userDataApi } from '@/shared/api';
import { formatBalance } from '@/shared/utils/number-format';
import { Group, Text, TextInput } from '@mantine/core';
import dayjs from 'dayjs';
import { useEffect, useState } from 'react';

const BUDGET_CODE = 'inccom.monthBudget';

export function MonthBudget({ accountId }: { accountId: number }) {
	const [budget, setBudget] = useState('');
	const [spent, setSpent] = useState(0);

	useEffect(() => {
		void userDataApi.getOptional(BUDGET_CODE).then((row) => {
			if (typeof row?.value === 'number' || typeof row?.value === 'string') {
				setBudget(String(row.value));
			}
		});
	}, []);

	useEffect(() => {
		if (!accountId) {
			return;
		}
		const dateFrom = dayjs().startOf('month').format('YYYY-MM-DD');
		const dateTo = dayjs().endOf('month').format('YYYY-MM-DD 23:59:59');
		void requestTransactionList({
			accountId,
			dateFrom,
			dateTo,
			type: 'expense',
			limit: 100,
			offset: 0,
		})
			.then((page) => {
				const items = page.items ?? [];
				const sum = items.reduce(
					(total, item) => total + Math.abs(Number(item.amount) || 0),
					0,
				);
				setSpent(sum);
			})
			.catch(() => setSpent(0));
	}, [accountId]);

	const limit = Number(budget) || 0;

	return (
		<Group gap="sm" align="flex-end" wrap="wrap">
			<TextInput
				label="Бюджет месяца"
				value={budget}
				onChange={(event) => setBudget(event.currentTarget.value)}
				onBlur={() => {
					void userDataApi.upsert({
						code: BUDGET_CODE,
						value: Number(budget) || 0,
					});
				}}
				w={{ base: '100%', sm: 160 }}
			/>
			<Text size="sm" pb={6}>
				Расход: {formatBalance(spent)}
				{limit > 0 ? ` / ${formatBalance(limit)}` : ''}
			</Text>
			{limit > 0 ? (
				<div
					style={{
						width: 120,
						height: 8,
						marginBottom: 10,
						background: 'var(--mantine-color-gray-3)',
						borderRadius: 4,
					}}
				>
					<div
						style={{
							width: `${Math.min(100, (spent / limit) * 100)}%`,
							height: '100%',
							background:
								spent > limit
									? 'var(--mantine-color-red-6)'
									: 'var(--mantine-color-blue-6)',
							borderRadius: 4,
						}}
					/>
				</div>
			) : null}
		</Group>
	);
}
