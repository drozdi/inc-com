import { useAccountsQuery, useEnumsTypeAccount } from '@/entities/account';
import {
	useTransactionsQuery,
	type ITransaction,
	type ITransactionFilters,
	type ITransactionItem,
} from '@/entities/transaction';
import { useTransactionCategoriesQuery } from '@/entities/transaction-category';
import { useStoreUserProfile } from '@/entities/user';
import { AccountColorDot } from '@/shared/lib/format-account-select-label';
import {
	formatTransferActionLabel,
	formatTransferCounterpartyLine,
} from '@/shared/lib/format-transfer-counterparty';
import { formatBalance } from '@/shared/utils/number-format';
import {
	Anchor,
	Badge,
	Box,
	Center,
	Collapse,
	Group,
	Loader,
	ScrollArea,
	Stack,
	Text,
	UnstyledButton,
} from '@mantine/core';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

interface TransactionTableWidgetProps {
	accountId?: number;
	filters?: Omit<ITransactionFilters, 'accountId'>;
}

interface JournalAccount {
	label: string;
	color?: string;
	currency: string | null;
}

type AmountSign = 'minus' | 'plus' | 'none';

type JournalEntry =
	| { kind: 'transaction'; transaction: ITransaction }
	| {
			kind: 'transfer-pair';
			outgoing: ITransaction;
			incoming: ITransaction;
	  };

interface TransactionDayGroup {
	key: string;
	label: string;
	entries: JournalEntry[];
}

function isExpenseType(type: ITransaction['type']): boolean {
	switch (type) {
		case 'expense':
			return true;
		case 'income':
			return false;
		default: {
			const unexpected: never = type;
			return unexpected;
		}
	}
}

function operationKindLabel(type: ITransaction['type']): string {
	switch (type) {
		case 'income':
			return 'Доход';
		case 'expense':
			return 'Расход';
		default: {
			const unexpected: never = type;
			return unexpected;
		}
	}
}

function getTransactionEditPath(transaction: ITransaction): string {
	if (transaction.transferId) {
		return `/transfers/${transaction.transferId}/edit`;
	}
	return `/transactions/${transaction.id}/edit`;
}

function normalizeCurrency(value: string | null | undefined): string | null {
	const code = value?.trim().toUpperCase() ?? '';
	return code === '' ? null : code;
}

function resolveAccountCurrency(
	accountsById: Map<number, JournalAccount>,
	accountId: number,
	fallback?: string | null,
): string | null {
	return (
		normalizeCurrency(accountsById.get(accountId)?.currency) ??
		normalizeCurrency(fallback)
	);
}

function transferLegSign(type: ITransaction['type']): 'minus' | 'plus' {
	switch (type) {
		case 'expense':
			return 'minus';
		case 'income':
			return 'plus';
		default: {
			const unexpected: never = type;
			return unexpected;
		}
	}
}

function transferEndpointCurrencies(
	transaction: ITransaction,
	accountsById: Map<number, JournalAccount>,
): { from: string | null; to: string | null } {
	const counterparty = transaction.transferCounterparty;
	const own = resolveAccountCurrency(accountsById, transaction.accountId);
	const other = counterparty
		? resolveAccountCurrency(
				accountsById,
				counterparty.accountId,
				counterparty.currency,
			)
		: null;

	switch (transaction.type) {
		case 'expense':
			return { from: own, to: other };
		case 'income':
			return { from: other, to: own };
		default: {
			const unexpected: never = transaction.type;
			return unexpected;
		}
	}
}

function formatTransferAmount(
	formatted: string,
	sign: AmountSign,
	fromCurrency: string | null,
	toCurrency: string | null,
): string {
	let signed: string;
	switch (sign) {
		case 'minus':
			signed = `−${formatted}`;
			break;
		case 'plus':
			signed = `+${formatted}`;
			break;
		case 'none':
			signed = formatted;
			break;
		default: {
			const unexpected: never = sign;
			return unexpected;
		}
	}

	if (fromCurrency && toCurrency && fromCurrency !== toCurrency) {
		return `${signed} ${fromCurrency} · ${toCurrency}`;
	}

	const single = fromCurrency ?? toCurrency;
	if (single) {
		return `${signed} ${single}`;
	}

	return signed;
}

function formatTransactionAmount(
	transaction: ITransaction,
	accountsById: Map<number, JournalAccount>,
): string {
	const formatted = formatBalance(transaction.amount);
	if (transaction.transferId === null) {
		return isExpenseType(transaction.type) ? `−${formatted}` : formatted;
	}

	const currencies = transferEndpointCurrencies(transaction, accountsById);
	return formatTransferAmount(
		formatted,
		transferLegSign(transaction.type),
		currencies.from,
		currencies.to,
	);
}

function accountEndpointLabel(
	accountId: number,
	accountsById: Map<number, JournalAccount>,
	fallbackLabel: string | null | undefined,
): string {
	const fromList = accountsById.get(accountId)?.label?.trim();
	if (fromList) {
		return fromList;
	}
	const fallback = fallbackLabel?.trim();
	if (fallback) {
		return fallback;
	}
	return `Счёт #${accountId}`;
}

function showsItemBreakdown(transaction: ITransaction): boolean {
	return (
		isExpenseType(transaction.type) &&
		transaction.transferId === null &&
		transaction.items.length > 0
	);
}

function itemLabel(item: ITransactionItem): string {
	const name = item.itemName?.trim();
	if (name) {
		return name;
	}
	return `Товар #${item.itemId}`;
}

function formatPositionCount(count: number): string {
	const mod10 = count % 10;
	const mod100 = count % 100;
	if (mod10 === 1 && mod100 !== 11) {
		return `${count} позиция`;
	}
	if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
		return `${count} позиции`;
	}
	return `${count} позиций`;
}

function formatItemsSummary(items: ITransactionItem[]): string {
	const head = items.slice(0, 2).map(itemLabel);
	const hidden = items.length - head.length;
	const names = hidden > 0 ? `${head.join(', ')}…` : head.join(', ');
	return `${formatPositionCount(items.length)}: ${names}`;
}

function formatItemLineSum(item: ITransactionItem): string {
	if (item.sum != null && item.sum !== '') {
		return formatBalance(item.sum);
	}
	const quantity = Number(item.quantity);
	const price = Number(item.price);
	const line =
		(Number.isFinite(quantity) ? quantity : 0) *
		(Number.isFinite(price) ? price : 0);
	return formatBalance(line);
}

function localCalendarDay(value: string): { key: string; label: string } | null {
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) {
		return null;
	}
	const key = [
		date.getFullYear(),
		String(date.getMonth() + 1).padStart(2, '0'),
		String(date.getDate()).padStart(2, '0'),
	].join('-');
	const label = date.toLocaleDateString('ru-RU', {
		day: 'numeric',
		month: 'long',
		year: 'numeric',
	});
	return { key, label };
}

function compareLaterFirst(left: ITransaction, right: ITransaction): number {
	const leftTime = new Date(left.date).getTime();
	const rightTime = new Date(right.date).getTime();
	if (
		Number.isNaN(leftTime) ||
		Number.isNaN(rightTime) ||
		leftTime === rightTime
	) {
		return 0;
	}
	return rightTime - leftTime;
}

function collapseSameDayTransfers(items: ITransaction[]): JournalEntry[] {
	const legsByTransfer = new Map<number, ITransaction[]>();
	for (const item of items) {
		if (item.transferId === null) {
			continue;
		}
		const legs = legsByTransfer.get(item.transferId);
		if (legs) {
			legs.push(item);
		} else {
			legsByTransfer.set(item.transferId, [item]);
		}
	}

	const consumed = new Set<number>();
	const entries: JournalEntry[] = [];

	for (const item of items) {
		if (consumed.has(item.id)) {
			continue;
		}
		if (item.transferId === null) {
			entries.push({ kind: 'transaction', transaction: item });
			continue;
		}

		const legs = legsByTransfer.get(item.transferId) ?? [];
		const outgoing = legs.find((leg) => leg.type === 'expense');
		const incoming = legs.find((leg) => leg.type === 'income');
		if (
			outgoing &&
			incoming &&
			outgoing.id !== incoming.id &&
			!consumed.has(outgoing.id) &&
			!consumed.has(incoming.id)
		) {
			entries.push({ kind: 'transfer-pair', outgoing, incoming });
			consumed.add(outgoing.id);
			consumed.add(incoming.id);
			continue;
		}

		entries.push({ kind: 'transaction', transaction: item });
		consumed.add(item.id);
	}

	return entries;
}

function toJournalEntries(
	items: ITransaction[],
	collapseTransfers: boolean,
): JournalEntry[] {
	if (!collapseTransfers) {
		return items.map((transaction) => ({ kind: 'transaction', transaction }));
	}
	return collapseSameDayTransfers(items);
}

function groupTransactionsByLocalDay(
	transactions: ITransaction[],
	collapseTransfers: boolean,
): TransactionDayGroup[] {
	const groups = new Map<string, { key: string; label: string; items: ITransaction[] }>();
	const undated: ITransaction[] = [];

	for (const transaction of transactions) {
		const day = localCalendarDay(transaction.date);
		if (!day) {
			undated.push(transaction);
			continue;
		}
		const group = groups.get(day.key);
		if (group) {
			group.items.push(transaction);
			continue;
		}
		groups.set(day.key, {
			key: day.key,
			label: day.label,
			items: [transaction],
		});
	}

	const dated = [...groups.values()]
		.filter((group) => group.items.length > 0)
		.sort((left, right) => right.key.localeCompare(left.key));

	for (const group of dated) {
		group.items.sort(compareLaterFirst);
	}

	const result: TransactionDayGroup[] = dated.map((group) => ({
		key: group.key,
		label: group.label,
		entries: toJournalEntries(group.items, collapseTransfers),
	}));

	if (undated.length === 0) {
		return result;
	}

	return [
		...result,
		{
			key: 'undated',
			label: 'Без даты',
			entries: toJournalEntries(undated, collapseTransfers),
		},
	];
}

function TransactionAmountCell({
	transaction,
	amountText,
}: {
	transaction: ITransaction;
	amountText: string;
}) {
	const [opened, setOpened] = useState(false);
	const showItems = showsItemBreakdown(transaction);
	const debit = isExpenseType(transaction.type);

	return (
		<Stack gap={4} align="flex-end">
			<Group gap={6} justify="flex-end" wrap="wrap">
				{transaction.hasReceipt ? (
					<Badge size="xs" variant="light" color="green">
						Чек
					</Badge>
				) : null}
				<Anchor
					component={Link}
					to={getTransactionEditPath(transaction)}
					c={debit ? 'red' : undefined}
					fw={debit ? 600 : undefined}
				>
					{amountText}
				</Anchor>
			</Group>
			{showItems ? (
				<>
					<UnstyledButton
						type="button"
						aria-expanded={opened}
						onClick={() => setOpened((value) => !value)}
					>
						<Text size="xs" c="blue" ta="right">
							{formatItemsSummary(transaction.items)}
							{opened ? ' · свернуть' : ''}
						</Text>
					</UnstyledButton>
					<Collapse in={opened}>
						<Stack gap={2} align="stretch">
							{transaction.items.map((item, index) => (
								<Text
									key={item.id ?? `${item.itemId}-${index}`}
									size="xs"
									ta="left"
								>
									{itemLabel(item)}
									{' · '}
									{item.quantity}
									{' · '}
									{formatBalance(item.price)}
									{' · '}
									{formatItemLineSum(item)}
								</Text>
							))}
						</Stack>
					</Collapse>
				</>
			) : null}
		</Stack>
	);
}

function categoryLabelFor(
	transaction: ITransaction,
	categoryMap: Map<number, string>,
): string | null {
	if (transaction.categoryId == null) {
		return null;
	}
	const fromAccount = categoryMap.get(transaction.categoryId);
	if (fromAccount) {
		return fromAccount;
	}
	const fromTransaction = transaction.categoryName?.trim();
	if (fromTransaction) {
		return fromTransaction;
	}
	return String(transaction.categoryId);
}

function TransactionJournalRow({
	transaction,
	categoryLabel,
	accountColor,
	accountLabel,
	accountsById,
	currentUserId,
	findTypeLabel,
}: {
	transaction: ITransaction;
	categoryLabel: string | null;
	accountColor?: string;
	accountLabel?: string | null;
	accountsById: Map<number, JournalAccount>;
	currentUserId?: number;
	findTypeLabel: (type: string) => string;
}) {
	const isTransfer = transaction.transferId !== null;
	const debit = isExpenseType(transaction.type);
	const title = isTransfer
		? formatTransferActionLabel(transaction.type)
		: operationKindLabel(transaction.type);
	const counterpartyLine = isTransfer
		? formatTransferCounterpartyLine(
				transaction.transferCounterparty,
				currentUserId,
				findTypeLabel,
			)
		: null;
	const comment = transaction.comment?.trim() ?? '';

	return (
		<Group justify="space-between" align="flex-start" wrap="nowrap" gap="sm" py={6}>
			<Group
				gap={8}
				wrap="nowrap"
				align="flex-start"
				style={{ flex: 1, minWidth: 0 }}
			>
				{accountColor ? (
					<Box mt={4}>
						<AccountColorDot color={accountColor} size={10} />
					</Box>
				) : null}
				<Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
					{accountLabel ? (
						<Text size="xs" fw={500}>
							{accountLabel}
						</Text>
					) : null}
					<Text size="sm" c={isTransfer && debit ? 'red' : undefined}>
						{title}
						{categoryLabel ? ` · ${categoryLabel}` : ''}
					</Text>
					{counterpartyLine ? (
						<Group gap={6} wrap="nowrap">
							<AccountColorDot
								color={transaction.transferCounterparty?.accountColor}
								size={8}
							/>
							<Text size="xs" c="dimmed">
								{counterpartyLine}
							</Text>
						</Group>
					) : null}
					{comment ? (
						<Text size="xs" c="dimmed">
							{comment}
						</Text>
					) : null}
				</Stack>
			</Group>
			<TransactionAmountCell
				transaction={transaction}
				amountText={formatTransactionAmount(transaction, accountsById)}
			/>
		</Group>
	);
}

function journalEntryKey(entry: JournalEntry): string {
	switch (entry.kind) {
		case 'transaction':
			return `tx-${entry.transaction.id}`;
		case 'transfer-pair':
			return `transfer-${entry.outgoing.transferId ?? entry.outgoing.id}`;
		default: {
			const unexpected: never = entry;
			return unexpected;
		}
	}
}

function JournalEntryRow({
	entry,
	categoryMap,
	accountsById,
	accountColor,
	showAccountLabel,
	currentUserId,
	findTypeLabel,
}: {
	entry: JournalEntry;
	categoryMap: Map<number, string>;
	accountsById: Map<number, JournalAccount>;
	accountColor?: string;
	showAccountLabel: boolean;
	currentUserId?: number;
	findTypeLabel: (type: string) => string;
}) {
	switch (entry.kind) {
		case 'transaction':
			return (
				<TransactionJournalRow
					transaction={entry.transaction}
					categoryLabel={categoryLabelFor(entry.transaction, categoryMap)}
					accountColor={
						showAccountLabel
							? accountsById.get(entry.transaction.accountId)?.color
							: accountColor
					}
					accountLabel={
						showAccountLabel
							? (accountsById.get(entry.transaction.accountId)?.label ??
								null)
							: null
					}
					accountsById={accountsById}
					currentUserId={currentUserId}
					findTypeLabel={findTypeLabel}
				/>
			);
		case 'transfer-pair':
			return (
				<TransferPairJournalRow
					outgoing={entry.outgoing}
					incoming={entry.incoming}
					accountsById={accountsById}
					outgoingCategory={categoryLabelFor(entry.outgoing, categoryMap)}
					incomingCategory={categoryLabelFor(entry.incoming, categoryMap)}
				/>
			);
		default: {
			const unexpected: never = entry;
			return unexpected;
		}
	}
}

function pairCategoryLine(
	outgoingLabel: string | null,
	incomingLabel: string | null,
): string | null {
	if (outgoingLabel && incomingLabel && outgoingLabel !== incomingLabel) {
		return `${outgoingLabel} · ${incomingLabel}`;
	}
	return outgoingLabel ?? incomingLabel;
}

function pairComment(outgoing: ITransaction, incoming: ITransaction): string {
	const left = outgoing.comment?.trim() ?? '';
	const right = incoming.comment?.trim() ?? '';
	if (left && right && left !== right) {
		return `${left} · ${right}`;
	}
	return left || right;
}

function TransferPairJournalRow({
	outgoing,
	incoming,
	accountsById,
	outgoingCategory,
	incomingCategory,
}: {
	outgoing: ITransaction;
	incoming: ITransaction;
	accountsById: Map<number, JournalAccount>;
	outgoingCategory: string | null;
	incomingCategory: string | null;
}) {
	const fromAccount = accountsById.get(outgoing.accountId);
	const toAccount = accountsById.get(incoming.accountId);
	const fromLabel = accountEndpointLabel(
		outgoing.accountId,
		accountsById,
		incoming.transferCounterparty?.accountLabel,
	);
	const toLabel = accountEndpointLabel(
		incoming.accountId,
		accountsById,
		outgoing.transferCounterparty?.accountLabel,
	);
	const currencies = {
		from: resolveAccountCurrency(
			accountsById,
			outgoing.accountId,
			incoming.transferCounterparty?.currency,
		),
		to: resolveAccountCurrency(
			accountsById,
			incoming.accountId,
			outgoing.transferCounterparty?.currency,
		),
	};
	const categoryLine = pairCategoryLine(outgoingCategory, incomingCategory);
	const comment = pairComment(outgoing, incoming);
	const transferId = outgoing.transferId ?? incoming.transferId;
	const editPath = transferId
		? `/transfers/${transferId}/edit`
		: getTransactionEditPath(outgoing);

	return (
		<Group justify="space-between" align="flex-start" wrap="nowrap" gap="sm" py={6}>
			<Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
				<Group gap={6} wrap="wrap">
					<AccountColorDot color={fromAccount?.color} size={10} />
					<Text size="sm">{fromLabel}</Text>
					<Text size="sm">→</Text>
					<AccountColorDot color={toAccount?.color} size={10} />
					<Text size="sm">{toLabel}</Text>
				</Group>
				{categoryLine ? (
					<Text size="xs" c="dimmed">
						{categoryLine}
					</Text>
				) : null}
				{comment ? (
					<Text size="xs" c="dimmed">
						{comment}
					</Text>
				) : null}
			</Stack>
			<Group gap={6} justify="flex-end" wrap="wrap">
				{outgoing.hasReceipt || incoming.hasReceipt ? (
					<Badge size="xs" variant="light" color="green">
						Чек
					</Badge>
				) : null}
				<Anchor component={Link} to={editPath}>
					{formatTransferAmount(
						formatBalance(outgoing.amount),
						'none',
						currencies.from,
						currencies.to,
					)}
				</Anchor>
			</Group>
		</Group>
	);
}

export function TransactionTableWidget({
	accountId,
	filters = {},
}: TransactionTableWidgetProps) {
	const hasAccount = accountId !== undefined && accountId > 0;
	const queryParams = useMemo(() => {
		const params: {
			accountId?: number;
			limit: number;
			offset: number;
		} & Omit<ITransactionFilters, 'accountId'> = {
			limit: 100,
			offset: 0,
			...filters,
		};
		if (hasAccount) {
			params.accountId = accountId;
		}
		return params;
	}, [accountId, filters, hasAccount]);

	const { data, isLoading } = useTransactionsQuery(queryParams);
	const { userData } = useStoreUserProfile();
	const accountTypes = useEnumsTypeAccount();
	const { data: accountsData } = useAccountsQuery();
	const { data: categoriesData } = useTransactionCategoriesQuery(
		{
			accountId: hasAccount ? accountId : 0,
			limit: 100,
			offset: 0,
		},
		{ enabled: hasAccount },
	);

	const categoryMap = useMemo(() => {
		const map = new Map<number, string>();
		for (const category of categoriesData?.items ?? []) {
			map.set(category.id, category.label);
		}
		return map;
	}, [categoriesData?.items]);

	const accountsById = useMemo(() => {
		const map = new Map<number, JournalAccount>();
		for (const account of accountsData?.items ?? []) {
			map.set(account.id, {
				label: account.label,
				color: account.color || undefined,
				currency: normalizeCurrency(account.currency),
			});
		}
		return map;
	}, [accountsData?.items]);

	const scopedAccountColor =
		accountId !== undefined ? accountsById.get(accountId)?.color : undefined;

	const dayGroups = useMemo(
		() => groupTransactionsByLocalDay(data?.items ?? [], !hasAccount),
		[data?.items, hasAccount],
	);

	if (isLoading) {
		return (
			<Center p="md">
				<Loader size="sm" />
			</Center>
		);
	}

	if (dayGroups.length === 0) {
		return <Text c="dimmed">Транзакций нет</Text>;
	}

	return (
		<ScrollArea type="auto" offsetScrollbars>
			<Stack gap="lg" miw={360}>
				{dayGroups.map((group) => (
					<Stack key={group.key} gap={0}>
						<Text fw={600} size="sm">
							{group.label}
						</Text>
						{group.entries.map((entry, index) => (
							<Box
								key={journalEntryKey(entry)}
								style={{
									borderTop:
										index === 0
											? undefined
											: '1px solid var(--mantine-color-gray-3)',
								}}
							>
								<JournalEntryRow
									entry={entry}
									categoryMap={categoryMap}
									accountsById={accountsById}
									accountColor={
										hasAccount ? scopedAccountColor : undefined
									}
									showAccountLabel={!hasAccount}
									currentUserId={userData?.id}
									findTypeLabel={accountTypes.findLabelByCode}
								/>
							</Box>
						))}
					</Stack>
				))}
			</Stack>
		</ScrollArea>
	);
}
