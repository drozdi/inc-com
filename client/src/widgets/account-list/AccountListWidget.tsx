import {
	useAccountDelete,
	useAccountsQuery,
	useEnumsIcons,
	useEnumsTypeAccount,
} from '@/entities/account';
import {
	ActionIcon,
	Card,
	Flex,
	Group,
	Loader,
	Menu,
	SimpleGrid,
	Text,
	alpha,
} from '@mantine/core';
import { TbCircle, TbDots, TbPlus } from 'react-icons/tb';
import { formatBalance } from '@/shared/utils/number-format';
import { AccountColorDot } from '@/shared/lib/format-account-select-label';
import { transactionNewUrl, transferNewUrl } from '@/shared/lib/transaction-url';
import { Link, NavLink } from 'react-router-dom';

function formatAccountTitle(account: IAccount): string {
	if (account.isMaster === false && account.owner) {
		return `${account.label} - ${account.owner}`;
	}
	return account.label;
}

function resolveAccountIcon(icon: unknown) {
	if (typeof icon === 'function') {
		return icon as typeof TbCircle;
	}
	return TbCircle;
}

export function AccountListWidget() {
	const { data, isLoading } = useAccountsQuery();
	const deleteMutation = useAccountDelete();
	const types = useEnumsTypeAccount();
	const icons = useEnumsIcons();
	const accounts = data?.items ?? [];

	async function handleDelete(account: IAccount) {
		await deleteMutation.mutateAsync(account.id);
	}

	if (isLoading) {
		return <Loader />;
	}

	return (
		<SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
			{accounts.length ? (
				accounts.map((account) => {
					const Icon = resolveAccountIcon(
						icons.findByCode(account.icon || ''),
					);
					return (
						<Card
							bg={account.color ? alpha(account.color, 0.5) : ''}
							key={account.id}
							padding="xl"
							shadow="xl"
							radius="xl"
						>
							<Card.Section withBorder inheritPadding py="xs">
								<Group justify="space-between" wrap="nowrap">
									<Group gap="xs" wrap="nowrap" style={{ minWidth: 0 }}>
										<Icon size={22} />
										<AccountColorDot color={account.color} />
										<div style={{ minWidth: 0 }}>
											<Text fw={500} lineClamp={1}>
												{formatAccountTitle(account)}
											</Text>
											<Text size="sm" c="dimmed" lineClamp={1}>
												{types.findLabelByCode(account.type)}
											</Text>
										</div>
									</Group>
									<Menu withinPortal position="bottom-end" shadow="sm">
										<Menu.Target>
											<ActionIcon variant="subtle" color="gray">
												<TbDots />
											</ActionIcon>
										</Menu.Target>
										<Menu.Dropdown>
											<Menu.Item
												component={Link}
												to={`/accounts/${account.id}/transactions`}
											>
												Транзакции
											</Menu.Item>
											<Menu.Item
												component={Link}
												to={`/accounts/${account.id}/categories`}
											>
												Категории
											</Menu.Item>
											<Menu.Item
												component={Link}
												to={transactionNewUrl('income', account.id)}
											>
												Доход
											</Menu.Item>
											<Menu.Item
												component={Link}
												to={transactionNewUrl('expense', account.id)}
											>
												Расход
											</Menu.Item>
											<Menu.Item
												component={Link}
												to={transferNewUrl(account.id)}
											>
												Перевод
											</Menu.Item>
											<Menu.Item
												c="red"
												onClick={() => handleDelete(account)}
											>
												Удалить
											</Menu.Item>
										</Menu.Dropdown>
									</Menu>
								</Group>
							</Card.Section>
							<Card.Section
								component={NavLink}
								to={`/accounts/${account.id}`}
								py="xs"
							>
								<Flex h={100} justify="center" align="center">
									<Text size="xl" fw={700}>
										{formatBalance(account.balance)}
									</Text>
								</Flex>
							</Card.Section>
						</Card>
					);
				})
			) : (
				<Card padding="xl">
					<Card.Section inheritPadding py="xs">
						<Text>Нет активных счетов. Добавьте новый счёт.</Text>
					</Card.Section>
				</Card>
			)}
			<Card shadow="xl" radius="xl">
				<Card.Section withBorder inheritPadding py="xs">
					<Group justify="space-between">
						<Text fw={500}>Новый счёт</Text>
						<ActionIcon variant="subtle" color="gray">
							<TbPlus />
						</ActionIcon>
					</Group>
				</Card.Section>
				<Card.Section component={NavLink} to="/accounts/new" withBorder py="xs">
					<Flex h={100} justify="center" align="center">
						<TbPlus size={90} />
					</Flex>
				</Card.Section>
			</Card>
		</SimpleGrid>
	);
}
