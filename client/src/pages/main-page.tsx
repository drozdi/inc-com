import { Template } from '@/layouts';
import { AccountListWidget, BalanceSummaryWidget } from '@/widgets';

export function MainPage() {
	return (
		<>
			<Template.Title>Обзор</Template.Title>
			<BalanceSummaryWidget />
			<AccountListWidget />
		</>
	);
}
