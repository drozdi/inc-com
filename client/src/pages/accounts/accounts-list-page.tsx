import { Template } from '@/layouts';
import { AccountListWidget, BalanceSummaryWidget } from '@/widgets';
import { DefaultAccountBar } from './default-account-bar';

export function AccountsListPage() {
	return (
		<>
			<Template.Title>Счета</Template.Title>
			<DefaultAccountBar />
			<BalanceSummaryWidget />
			<AccountListWidget />
		</>
	);
}
