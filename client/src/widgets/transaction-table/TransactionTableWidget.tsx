import { useEnumsTypeAccount } from '@/entities/account';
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
import { DataColumn, TableData } from '@/shared/ui/table';
import { formatBalance } from '@/shared/utils/number-format';
import {
	Anchor,
	Badge,
	Collapse,
	Group,
	ScrollArea,
	Stack,
	Text,
	UnstyledButton,
} from '@mantine/core';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

interface TransactionTableWidgetProps {
	accountId: number;
	filters?: Omit<ITransactionFilters, 'accountId'>;
}

const TYPE_LABELS: Record<string, string> = {
	income: 'Доход',
	expense: 'Расход',
};

function getTransactionEditPath(transaction: ITransaction): string {
	if (transaction.transferId) {
		return `/transfers/${transaction.transferId}/edit`;
	}
	return `/transactions/${transaction.id}/edit`;
}

function formatDate(value: string): string {
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) {
		return value;
	}
	return date.toLocaleString('ru-RU');
}

function isTransferDebit(transaction: ITransaction): boolean {
	return transaction.transferId !== null && transaction.type === 'expense';
}

function formatTransactionAmount(transaction: ITransaction): string {
	const formatted = formatBalance(transaction.amount);
	if (isTransferDebit(transaction)) {
		return `−${formatted}`;
	}
	return formatted;
}

function showsItemBreakdown(transaction: ITransaction): boolean {
	return (
		transaction.type === 'expense' &&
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

function TransactionAmountCell({ transaction }: { transaction: ITransaction }) {
	const [opened, setOpened] = useState(false);
	const showItems = showsItemBreakdown(transaction);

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
					c={isTransferDebit(transaction) ? 'red' : undefined}
					fw={isTransferDebit(transaction) ? 600 : undefined}
				>
					{formatTransactionAmount(transaction)}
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

export function TransactionTableWidget({
	accountId,
	filters = {},
}: TransactionTableWidgetProps) {
	const queryParams = useMemo(
		() => ({
			accountId,
			limit: 100,
			offset: 0,
			...filters,
		}),
		[accountId, filters],
	);

	const { data, isLoading } = useTransactionsQuery(queryParams);
	const { userData } = useStoreUserProfile();
	const accountTypes = useEnumsTypeAccount();
	const { data: categoriesData } = useTransactionCategoriesQuery({
		accountId,
		limit: 100,
		offset: 0,
	});

	const categoryMap = useMemo(() => {
		const map = new Map<number, string>();
		for (const category of categoriesData?.items ?? []) {
			map.set(category.id, category.label);
		}
		return map;
	}, [categoriesData?.items]);

	const transactions = data?.items ?? [];

	return (
		<ScrollArea type="auto" offsetScrollbars>
			<TableData<ITransaction>
				data={transactions}
				loading={isLoading}
				withPagination={false}
				withTableBorder
				storage={`transactions.list.${accountId}`}
				noDataText="Транзакций нет"
				miw={600}
				w="100%"
			>
				<DataColumn<ITransaction>
					field="date"
					header="Дата"
					sortable
					resizable
					body={(transaction) => formatDate(transaction.date)}
				/>
				<DataColumn<ITransaction>
					field="type"
					header="Тип"
					sortable
					resizable
					body={(transaction) => {
						if (!transaction.transferId) {
							return TYPE_LABELS[transaction.type] ?? transaction.type;
						}

						const actionLabel = formatTransferActionLabel(transaction.type);
						const counterpartyLine = formatTransferCounterpartyLine(
							transaction.transferCounterparty,
							userData?.id,
							accountTypes.findLabelByCode,
						);

						return (
							<>
								{isTransferDebit(transaction) ? (
									<Text c="red" size="sm">
										{actionLabel}
									</Text>
								) : (
									<Text size="sm">{actionLabel}</Text>
								)}
								{counterpartyLine && (
									<Group gap={6} wrap="nowrap">
										<AccountColorDot
											color={
												transaction.transferCounterparty?.accountColor
											}
											size={8}
										/>
										<Text size="xs" c="dimmed">
											{counterpartyLine}
										</Text>
									</Group>
								)}
							</>
						);
					}}
				/>
				<DataColumn<ITransaction>
					field="amount"
					header="Сумма"
					sortable
					align="right"
					resizable
					body={(transaction) => (
						<TransactionAmountCell transaction={transaction} />
					)}
				/>
				<DataColumn<ITransaction>
					field="comment"
					header="Комментарий"
					sortable
					resizable
					ellipsis
					body={(transaction) => transaction.comment ?? '—'}
				/>
				<DataColumn<ITransaction>
					field="categoryId"
					header="Категория"
					sortable
					resizable
					body={(transaction) =>
						transaction.categoryId
							? (categoryMap.get(transaction.categoryId) ??
								transaction.categoryId)
							: '—'
					}
				/>
			</TableData>
		</ScrollArea>
	);
}
