import {
	useAccountDelete,
	useAccountsQuery,
	useEnumsIcons,
	useEnumsTypeAccount,
	type IAccount,
} from '@/entities/account';
import { userDataApi } from '@/shared/api';
import {
	DEFAULT_ACCOUNT_CODE,
	parseDefaultAccountId,
} from '@/shared/lib/default-account';
import { transactionNewUrl, transferNewUrl } from '@/shared/lib/transaction-url';
import classes from '@/shared/ui/light-card.module.css';
import { formatBalance } from '@/shared/utils/number-format';
import {
	ActionIcon,
	Group,
	Loader,
	Menu,
	Stack,
	Text,
	ThemeIcon,
} from '@mantine/core';
import { modals } from '@mantine/modals';
import { useEffect, useState } from 'react';
import { TbCircle, TbDots, TbPlus, TbStar, TbStarFilled } from 'react-icons/tb';
import { Link } from 'react-router-dom';

const TYPE_ORDER = ['cash', 'debit', 'credit', 'saving', 'deposit', 'other'];

function formatAccountTitle(account: IAccount): string {
	if (account.isMaster === false && account.owner) {
		return `${account.label} · ${account.owner}`;
	}
	return account.label;
}

function resolveAccountIcon(icon: unknown) {
	if (typeof icon === 'function') {
		return icon as typeof TbCircle;
	}
	return TbCircle;
}

function AccountCard({
	account,
	typeLabel,
	Icon,
	isDefault,
	onMakeDefault,
	onDelete,
}: {
	account: IAccount;
	typeLabel: string;
	Icon: typeof TbCircle;
	isDefault: boolean;
	onMakeDefault: (account: IAccount) => void;
	onDelete: (account: IAccount) => void;
}) {
	return (
		<Group
			className={`${classes['card']} ${isDefault ? classes['cardDefault'] : ''}`}
			justify="space-between"
			wrap="nowrap"
			gap="sm"
			px="sm"
			py={10}
		>
			<Group
				gap="sm"
				wrap="nowrap"
				style={{ flex: 1, minWidth: 0, color: 'inherit', textDecoration: 'none' }}
				renderRoot={(props) => (
					<Link {...props} to={`/journal?account=${account.id}`} />
				)}
			>
				<ThemeIcon
					size={36}
					radius="xl"
					variant="filled"
					style={{ background: account.color || '#868e96' }}
				>
					<Icon size={18} color="#fff" />
				</ThemeIcon>
				<Stack gap={2} style={{ minWidth: 0 }}>
					<Text fw={500} size="sm" lineClamp={1}>
						{formatAccountTitle(account)}
					</Text>
					<Text size="xs" c="dimmed" lineClamp={1}>
						{typeLabel}
					</Text>
					{isDefault ? (
						<Text size="xs" c="blue">
							По умолчанию
						</Text>
					) : null}
				</Stack>
			</Group>
			<Text fw={600} size="sm" style={{ flexShrink: 0 }}>
				{formatBalance(account.balance)}
				{account.currency ? ` ${account.currency}` : ''}
			</Text>
			<ActionIcon
				variant={isDefault ? 'light' : 'subtle'}
				color={isDefault ? 'yellow' : 'gray'}
				aria-label={
					isDefault
						? `Счёт «${account.label}» выбран по умолчанию`
						: `Сделать счёт «${account.label}» счётом по умолчанию`
				}
				onClick={(event) => {
					event.preventDefault();
					event.stopPropagation();
					onMakeDefault(account);
				}}
			>
				{isDefault ? <TbStarFilled /> : <TbStar />}
			</ActionIcon>
			<Menu withinPortal position="bottom-end" shadow="sm">
				<Menu.Target>
					<ActionIcon
						variant="subtle"
						color="gray"
						aria-label={`Действия со счётом «${account.label}»`}
						onClick={(event) => event.stopPropagation()}
					>
						<TbDots />
					</ActionIcon>
				</Menu.Target>
				<Menu.Dropdown>
					<Menu.Item
						onClick={(event) => {
							event.stopPropagation();
							onMakeDefault(account);
						}}
					>
						{isDefault ? 'Уже по умолчанию' : 'Сделать по умолчанию'}
					</Menu.Item>
					<Menu.Item
						component={Link}
						to={`/journal?account=${account.id}`}
						onClick={(event) => event.stopPropagation()}
					>
						Открыть журнал
					</Menu.Item>
					<Menu.Item
						component={Link}
						to={`/accounts/${account.id}`}
						onClick={(event) => event.stopPropagation()}
					>
						Настройки счёта
					</Menu.Item>
					<Menu.Item
						component={Link}
						to={`/accounts/${account.id}?tab=categories`}
						onClick={(event) => event.stopPropagation()}
					>
						Статьи
					</Menu.Item>
					<Menu.Item
						component={Link}
						to={transactionNewUrl('expense', account.id)}
						onClick={(event) => event.stopPropagation()}
					>
						Расход
					</Menu.Item>
					<Menu.Item
						component={Link}
						to={transactionNewUrl('income', account.id)}
						onClick={(event) => event.stopPropagation()}
					>
						Доход
					</Menu.Item>
					<Menu.Item
						component={Link}
						to={transferNewUrl(account.id)}
						onClick={(event) => event.stopPropagation()}
					>
						Перевод
					</Menu.Item>
					{account.isMaster === true ? (
						<Menu.Item
							c="red"
							onClick={(event) => {
								event.stopPropagation();
								onDelete(account);
							}}
						>
							Удалить
						</Menu.Item>
					) : null}
				</Menu.Dropdown>
			</Menu>
		</Group>
	);
}

export function AccountListWidget() {
	const { data, isLoading } = useAccountsQuery();
	const deleteMutation = useAccountDelete();
	const types = useEnumsTypeAccount();
	const icons = useEnumsIcons();
	const accounts = data?.items ?? [];
	const [defaultId, setDefaultId] = useState<number | undefined>();

	useEffect(() => {
		void userDataApi.getOptional(DEFAULT_ACCOUNT_CODE).then((row) => {
			setDefaultId(parseDefaultAccountId(row?.value));
		});
	}, []);

	function makeDefault(account: IAccount) {
		setDefaultId(account.id);
		void userDataApi.upsert({
			code: DEFAULT_ACCOUNT_CODE,
			value: account.id,
		});
	}

	function handleDelete(account: IAccount) {
		modals.openConfirmModal({
			title: `Удалить счёт «${account.label}»?`,
			children: (
				<Text size="sm">
					Счёт с операциями удалить нельзя. Операции при этом не удаляются сами.
				</Text>
			),
			labels: { confirm: 'Удалить', cancel: 'Отмена' },
			confirmProps: { color: 'red' },
			onConfirm: () => {
				void deleteMutation.mutateAsync(account.id).then(() => {
					if (defaultId === account.id) {
						setDefaultId(undefined);
						void userDataApi.upsert({
							code: DEFAULT_ACCOUNT_CODE,
							value: null,
						});
					}
				});
			},
		});
	}

	if (isLoading) {
		return <Loader />;
	}

	const groups = new Map<string, IAccount[]>();
	for (const account of accounts) {
		const key = TYPE_ORDER.includes(account.type) ? account.type : 'other';
		const list = groups.get(key) ?? [];
		list.push(account);
		groups.set(key, list);
	}

	return (
		<Stack gap="md" maw={720}>
			{TYPE_ORDER.map((type) => {
				const rows = groups.get(type);
				if (!rows?.length) {
					return null;
				}
				return (
					<Stack key={type} gap={8}>
						<Text size="xs" c="dimmed">
							{types.findLabelByCode(type)}
						</Text>
						{rows.map((account) => (
							<AccountCard
								key={account.id}
								account={account}
								typeLabel={types.findLabelByCode(account.type)}
								Icon={resolveAccountIcon(icons.findByCode(account.icon || ''))}
								isDefault={defaultId === account.id}
								onMakeDefault={makeDefault}
								onDelete={handleDelete}
							/>
						))}
					</Stack>
				);
			})}
			{accounts.length === 0 ? (
				<Text c="dimmed" size="sm" component={Link} to="/accounts/new">
					Создайте первый счёт
				</Text>
			) : null}
			<Link to="/accounts/new" style={{ color: 'inherit', textDecoration: 'none' }}>
				<Group className={classes['card']} gap="sm" px="sm" py={10}>
					<ThemeIcon size={36} radius="xl" variant="light" color="gray">
						<TbPlus size={18} />
					</ThemeIcon>
					<Text size="sm" fw={500}>
						Новый счёт
					</Text>
				</Group>
			</Link>
		</Stack>
	);
}
