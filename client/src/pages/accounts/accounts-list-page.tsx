import { Template } from '@/layouts';
import { AccountListWidget, BalanceSummaryWidget } from '@/widgets';
import { Stack } from '@mantine/core';

export function AccountsListPage() {
	return (
		<>
			<Template.Title>Счета</Template.Title>
			<Stack gap="md" maw={720} mx="auto">
				<BalanceSummaryWidget />
				<AccountListWidget />
			</Stack>
		</>
	);
}
