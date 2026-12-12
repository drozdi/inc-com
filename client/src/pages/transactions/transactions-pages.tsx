import {
	ACCOUNTS_LIST_PARAMS,
	useAccountsQuery,
	useEnumsTypeAccount,
} from '@/entities/account';
import type { TransactionType } from '@/entities/transaction';
import { TransactionForm } from '@/features/transaction-form';
import { TransferForm } from '@/features/transfer-form';
import { Template } from '@/layouts';
import { userDataApi } from '@/shared/api';
import {
	DEFAULT_ACCOUNT_CODE,
	parseDefaultAccountId,
	resolveCreateAccountId,
} from '@/shared/lib/default-account';
import {
	AccountColorDot,
	buildAccountSelectOptions,
	getAccountOptionColor,
	renderAccountSelectOption,
} from '@/shared/lib/format-account-select-label';
import {
	parseAccountIdParam,
	parseTransactionType,
	transactionNewUrl,
	transferNewUrl,
} from '@/shared/lib/transaction-url';
import { TransactionTableWidget } from '@/widgets';
import { Group, SegmentedControl, Select, Stack, Text } from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import dayjs from 'dayjs';
import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';

export function TransactionsListPage() {
	const { id } = useParams();
	const [searchParams, setSearchParams] = useSearchParams();
	const routeAccountId = parseAccountIdParam(id ?? null);
	const showAccountSelect = routeAccountId === undefined;

	const { data: accountsData, isLoading: isAccountsLoading } = useAccountsQuery();
	const accountTypes = useEnumsTypeAccount();
	const accounts = accountsData?.items ?? [];

	const accountOptions = useMemo(
		() => buildAccountSelectOptions(accounts, accountTypes.findLabelByCode),
		[accounts, accountTypes.findLabelByCode],
	);

	const queryAccountId = parseAccountIdParam(
		searchParams.get('account') ?? searchParams.get('accountId'),
	);
	const selectedAccountId =
		showAccountSelect && queryAccountId !== undefined
			? String(queryAccountId)
			: null;

	const onAccountFilterChange = (value: string | null) => {
		const next = new URLSearchParams(searchParams);
		next.delete('accountId');
		if (value && Number(value) > 0) {
			next.set('account', value);
		} else {
			next.delete('account');
		}
		setSearchParams(next, { replace: true });
	};

	const accountId = routeAccountId ?? queryAccountId;

	const [typeFilter, setTypeFilter] = useState<string | null>(null);
	const [view, setView] = useState<'goods' | 'categories'>('goods');
	const [dateFrom, setDateFrom] = useState<Date | null>(null);
	const [dateTo, setDateTo] = useState<Date | null>(null);

	const filters = useMemo(() => {
		const result: {
			type?: TransactionType | 'transfer';
			dateFrom?: string;
			dateTo?: string;
		} = {};
		if (typeFilter === 'income' || typeFilter === 'expense' || typeFilter === 'transfer') {
			result.type = typeFilter;
		}
		if (dateFrom) {
			result.dateFrom = dateFrom.toISOString();
		}
		if (dateTo) {
			result.dateTo = dateTo.toISOString();
		}
		return result;
	}, [typeFilter, dateFrom, dateTo]);

	const accountSelect = showAccountSelect ? (
		<Select
			label="Счёт"
			data={accountOptions}
			value={selectedAccountId}
			onChange={onAccountFilterChange}
			searchable
			clearable
			disabled={isAccountsLoading || accountOptions.length === 0}
			renderOption={renderAccountSelectOption}
			leftSection={
				<AccountColorDot
					color={getAccountOptionColor(accountOptions, selectedAccountId)}
				/>
			}
			leftSectionPointerEvents="none"
			placeholder={isAccountsLoading ? 'Загрузка…' : 'Все счета'}
			w={{ base: '100%', sm: 320 }}
		/>
	) : null;

	return (
		<>
			<Template.Title>Журнал</Template.Title>
			<Stack gap="md" maw={960} mx="auto">
				<Stack gap="md" hiddenFrom="sm">
					{accountSelect}
					<Select
						label="Тип"
						placeholder="Все"
						clearable
						data={[
							{ value: 'income', label: 'Доход' },
							{ value: 'expense', label: 'Расход' },
							{ value: 'transfer', label: 'Переводы' },
						]}
						value={typeFilter}
						onChange={setTypeFilter}
					/>
					<DatePickerInput
						label="С"
						clearable
						value={dateFrom}
						onChange={(value) =>
							setDateFrom(value && dayjs(value).isValid() ? dayjs(value).toDate() : null)
						}
					/>
					<DatePickerInput
						label="По"
						clearable
						value={dateTo}
						onChange={(value) =>
							setDateTo(value && dayjs(value).isValid() ? dayjs(value).toDate() : null)
						}
					/>
				</Stack>
				<Group wrap="wrap" align="flex-end" visibleFrom="sm">
					{accountSelect}
					<Select
						label="Тип"
						placeholder="Все"
						clearable
						data={[
							{ value: 'income', label: 'Доход' },
							{ value: 'expense', label: 'Расход' },
							{ value: 'transfer', label: 'Переводы' },
						]}
						value={typeFilter}
						onChange={setTypeFilter}
						w={160}
					/>
					<DatePickerInput
						label="С"
						clearable
						value={dateFrom}
						onChange={(value) =>
							setDateFrom(value && dayjs(value).isValid() ? dayjs(value).toDate() : null)
						}
						w={160}
					/>
					<DatePickerInput
						label="По"
						clearable
						value={dateTo}
						onChange={(value) =>
							setDateTo(value && dayjs(value).isValid() ? dayjs(value).toDate() : null)
						}
						w={160}
					/>
				</Group>
				<SegmentedControl
					value={view}
					onChange={(value) => setView(value as 'goods' | 'categories')}
					data={[
						{ value: 'goods', label: 'По товарам' },
						{ value: 'categories', label: 'По статьям' },
					]}
				/>
				<TransactionTableWidget accountId={accountId} filters={filters} view={view} />
			</Stack>
		</>
	);
}

export function TransactionCreatePage() {
	const [searchParams] = useSearchParams();
	const navigate = useNavigate();
	const type = parseTransactionType(searchParams.get('type'));
	const urlAccountId = parseAccountIdParam(searchParams.get('accountId'));
	const isIncome = type === 'income';
	const accountsQuery = useAccountsQuery(ACCOUNTS_LIST_PARAMS);
	const [storedAccountId, setStoredAccountId] = useState<number | undefined>();
	const [storedSettled, setStoredSettled] = useState(urlAccountId !== undefined);

	useEffect(() => {
		if (urlAccountId !== undefined) {
			setStoredSettled(true);
			return;
		}

		let cancelled = false;
		setStoredSettled(false);
		void userDataApi
			.getOptional(DEFAULT_ACCOUNT_CODE)
			.then((row) => {
				if (cancelled) {
					return;
				}
				setStoredAccountId(parseDefaultAccountId(row?.value));
				setStoredSettled(true);
			})
			.catch(() => {
				if (cancelled) {
					return;
				}
				setStoredAccountId(undefined);
				setStoredSettled(true);
			});

		return () => {
			cancelled = true;
		};
	}, [urlAccountId]);

	const accountsReady = accountsQuery.isSuccess || accountsQuery.isError;
	const defaultAccountId = useMemo(
		() =>
			resolveCreateAccountId(
				urlAccountId,
				accountsQuery.isSuccess ? storedAccountId : undefined,
				(accountsQuery.data?.items ?? []).map((account) => account.id),
			),
		[urlAccountId, storedAccountId, accountsQuery.isSuccess, accountsQuery.data?.items],
	);
	const formReady = urlAccountId !== undefined || (storedSettled && accountsReady);

	return (
		<>
			<Template.Title>{isIncome ? 'Новый доход' : 'Новый расход'}</Template.Title>
			{formReady ? (
				<TransactionForm
					type={type}
					defaultAccountId={defaultAccountId}
					onSuccess={(transaction) =>
						navigate(`/accounts/${transaction.accountId}/transactions`)
					}
				/>
			) : (
				<Text c="dimmed">Загрузка…</Text>
			)}
		</>
	);
}

export function LegacyTransactionCreateRedirect() {
	const { id } = useParams();
	const [searchParams] = useSearchParams();
	const type = parseTransactionType(searchParams.get('type'));
	const accountId = parseAccountIdParam(id ?? null);

	return (
		<Navigate
			to={transactionNewUrl(type, accountId)}
			replace
		/>
	);
}

export function TransactionEditPage() {
	const { id } = useParams();
	const navigate = useNavigate();
	const transactionId = Number(id);

	return (
		<>
			<Template.Title>Редактирование транзакции</Template.Title>
			<TransactionForm
				id={transactionId}
				onSuccess={(transaction) =>
					navigate(`/accounts/${transaction.accountId}/transactions`)
				}
			/>
		</>
	);
}

export function TransferCreatePage() {
	const { id: routeAccountId } = useParams();
	const [searchParams] = useSearchParams();
	const navigate = useNavigate();
	const defaultFromAccountId =
		parseAccountIdParam(searchParams.get('fromAccountId')) ??
		parseAccountIdParam(routeAccountId ?? null);

	return (
		<>
			<Template.Title>Новый перевод</Template.Title>
			<TransferForm
				defaultFromAccountId={defaultFromAccountId}
				onSuccess={(transfer) =>
					navigate(`/accounts/${transfer.fromAccountId}/transactions`)
				}
			/>
		</>
	);
}

export function LegacyTransferCreateRedirect() {
	const { id } = useParams();
	const accountId = parseAccountIdParam(id ?? null);

	return <Navigate to={transferNewUrl(accountId)} replace />;
}

export function TransferEditPage() {
	const { id } = useParams();
	const navigate = useNavigate();
	const transferId = Number(id);

	return (
		<>
			<Template.Title>Редактирование перевода</Template.Title>
			<TransferForm
				id={transferId}
				onSuccess={(transfer) =>
					navigate(`/accounts/${transfer.fromAccountId}/transactions`)
				}
			/>
		</>
	);
}
