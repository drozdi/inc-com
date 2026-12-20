import { Template } from '@/layouts';
import { api } from '@/shared/api';
import { formatBalance } from '@/shared/utils/number-format';
import { AccountListWidget } from '@/widgets';
import { Badge, Group, Stack, Text } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';

interface OverviewResponse {
	balances: Array<{ currency: string; total: string }>;
	budget: Array<{
		accountId: number;
		lines: Array<{ label: string; planned: string; fact: string; over: boolean }>;
	}>;
	operations: Array<{
		id: number;
		accountId: number;
		type: string;
		amount: string;
		comment: string | null;
		sellerName: string | null;
	}>;
}

export function MainPage() {
	const overview = useQuery({
		queryKey: ['overview'],
		queryFn: async () => (await api.get<OverviewResponse>('/overview')).data,
	});
	const data = overview.data;

	return (
		<>
			<Template.Title>Обзор</Template.Title>
			<Stack gap="lg" maw={720}>
				<Group>
					{(data?.balances ?? []).map((row) => (
						<Text key={row.currency} fw={600}>
							{formatBalance(row.total)} {row.currency}
						</Text>
					))}
				</Group>
				{(data?.budget ?? []).some((account) => account.lines.some((line) => line.over)) ? (
					<Stack gap={4}>
						<Text size="sm" fw={600}>
							Превышение бюджета
						</Text>
						{data?.budget.flatMap((account) =>
							account.lines
								.filter((line) => line.over)
								.map((line) => (
									<Text
										key={`${account.accountId}-${line.label}`}
										size="sm"
										component={Link}
										to={`/budget?account=${account.accountId}&month=${new Date().toISOString().slice(0, 7)}`}
									>
										{line.label}: факт {formatBalance(line.fact)} из {formatBalance(line.planned)}
									</Text>
								)),
						)}
					</Stack>
				) : null}
				<AccountListWidget />
				<Stack gap={4}>
					<Group justify="space-between">
						<Text size="sm" fw={600}>
							Последние операции
						</Text>
						<Group gap="md">
							<Text size="sm" component={Link} to="/journal">
								Журнал
							</Text>
							<Text size="sm" component={Link} to="/budget">
								Бюджет
							</Text>
						</Group>
					</Group>
					{(data?.operations ?? []).map((operation) => (
						<Group key={operation.id} justify="space-between">
							<Text size="sm">
								{operation.comment || operation.sellerName || 'Операция'}
								{operation.sellerName ? ` · ${operation.sellerName}` : ''}
							</Text>
							<Badge color={operation.type === 'expense' ? 'red' : 'green'} variant="light">
								{operation.type === 'expense' ? '−' : '+'}
								{formatBalance(operation.amount)}
							</Badge>
						</Group>
					))}
				</Stack>
			</Stack>
		</>
	);
}
