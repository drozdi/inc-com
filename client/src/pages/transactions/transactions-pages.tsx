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
	parseOperationKind,
	parseTransactionType,
	transactionNewUrl,
	transferNewUrl,
	type OperationDraft,
} from '@/shared/lib/transaction-url';
import { useTransactionCategoriesQuery } from '@/entities/transaction-category';
import { requestTransactionExport } from '@/entities/transaction';
import { useStoreUserProfile } from '@/entities/user';
import { useBreakpoint } from '@/shared/hooks';
import { TransactionTableWidget } from '@/widgets';
import {
	Button,
	CloseButton,
	Collapse,
	Group,
	SegmentedControl,
	Select,
	Stack,
	Text,
	TextInput,
} from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import dayjs from 'dayjs';
import { useEffect, useMemo, useState } from 'react';
import { TbFilter, TbSearch } from 'react-icons/tb';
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

	const [view, setView] = useState<'goods' | 'categories'>('goods');
	const { userData } = useStoreUserProfile();
	const typeFilter = searchParams.get('kind') ?? searchParams.get('type');
	const queryText = searchParams.get('q') ?? '';
	const authorFilter = searchParams.get('author');
	const categoryFilter = searchParams.get('category');
	const dateFrom = searchParams.get('from');
	const dateTo = searchParams.get('to');
	const todayStr = dayjs().format('YYYY-MM-DD');
	const monthStart = dayjs().startOf('month').format('YYYY-MM-DD');
	const monthEnd = dayjs().endOf('month').format('YYYY-MM-DD');
	const previousMonth = dayjs().subtract(1, 'month');
	const prevStart = previousMonth.startOf('month').format('YYYY-MM-DD');
	const prevEnd = previousMonth.endOf('month').format('YYYY-MM-DD');
	const presetParam = searchParams.get('preset');
	const activePreset = (() => {
		if (!dateFrom && !dateTo && presetParam !== 'custom') {
			return 'all';
		}
		if (presetParam) {
			return presetParam;
		}
		if (dateFrom === todayStr && dateTo === todayStr) {
			return 'today';
		}
		if (dateFrom === monthStart && dateTo === monthEnd) {
			return 'month';
		}
		if (dateFrom === prevStart && dateTo === prevEnd) {
			return 'prev';
		}
		return 'custom';
	})();
	const [extraOpen, setExtraOpen] = useState(false);
	const isMobile = useBreakpoint('sm');

	const setJournalParams = (patch: Record<string, string | null>) => {
		const next = new URLSearchParams(searchParams);
		for (const [key, value] of Object.entries(patch)) {
			if (value) {
				next.set(key, value);
			} else {
				next.delete(key);
			}
		}
		setSearchParams(next, { replace: true });
	};

	const applyPreset = (value: string) => {
		const now = dayjs();
		let from: string | null = null;
		let to: string | null = null;
		if (value === 'today') {
			from = now.format('YYYY-MM-DD');
			to = now.format('YYYY-MM-DD');
		} else if (value === 'month') {
			from = now.startOf('month').format('YYYY-MM-DD');
			to = now.endOf('month').format('YYYY-MM-DD');
		} else if (value === 'prev') {
			const previous = now.subtract(1, 'month');
			from = previous.startOf('month').format('YYYY-MM-DD');
			to = previous.endOf('month').format('YYYY-MM-DD');
		} else if (value === '3m') {
			from = now.subtract(2, 'month').startOf('month').format('YYYY-MM-DD');
			to = now.endOf('month').format('YYYY-MM-DD');
		} else if (value === 'year') {
			from = now.startOf('year').format('YYYY-MM-DD');
			to = now.endOf('year').format('YYYY-MM-DD');
		} else if (value === 'custom') {
			setJournalParams({ preset: 'custom' });
			return;
		}
		setJournalParams({
			preset: value === 'all' ? null : value,
			from,
			to,
		});
	};

	const selectedAccount = accounts.find((account) => account.id === accountId);
	const isSharedAccount =
		(selectedAccount?.users ?? selectedAccount?.participants ?? []).length > 1;

	const filters = useMemo(() => {
		const result: {
			type?: TransactionType | 'transfer';
			dateFrom?: string;
			dateTo?: string;
			q?: string;
			author?: number | 'others';
			category?: number;
		} = {};
		if (typeFilter === 'income' || typeFilter === 'expense' || typeFilter === 'transfer') {
			result.type = typeFilter;
		}
		if (dateFrom) {
			result.dateFrom = dayjs(dateFrom).startOf('day').toISOString();
		}
		if (dateTo) {
			result.dateTo = dayjs(dateTo).endOf('day').toISOString();
		}
		if (queryText.trim()) {
			result.q = queryText.trim();
		}
		if (categoryFilter && Number(categoryFilter) > 0) {
			result.category = Number(categoryFilter);
		}
		if (isSharedAccount && authorFilter === 'me' && userData?.id) {
			result.author = userData.id;
		} else if (isSharedAccount && authorFilter === 'others') {
			result.author = 'others';
		}
		return result;
	}, [typeFilter, dateFrom, dateTo, queryText, authorFilter, categoryFilter, isSharedAccount, userData?.id]);

	const journalCategories = useTransactionCategoriesQuery(
		{ accountId: accountId ?? 0, limit: 2000, offset: 0 },
		{ enabled: (accountId ?? 0) > 0 },
	);
	const categoryOptions = (journalCategories.data?.items ?? []).map((category) => ({
		value: String(category.id),
		label: category.label,
	}));
	const filtersActive = Boolean(
		typeFilter || dateFrom || dateTo || queryText || authorFilter || categoryFilter,
	);
	const extraFiltersCount =
		Number(Boolean(typeFilter)) +
		Number(Boolean(categoryFilter)) +
		Number(Boolean(isSharedAccount && authorFilter));

	const accountSelect = showAccountSelect ? (
		<Select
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
			w={{ base: '100%', sm: 260 }}
		/>
	) : null;

	const viewControl = (
		<SegmentedControl
			size="xs"
			value={view}
			onChange={(value) => setView(value as 'goods' | 'categories')}
			data={[
				{ value: 'goods', label: 'По товарам' },
				{ value: 'categories', label: 'По статьям' },
			]}
		/>
	);

	return (
		<>
			<Template.Title>Журнал</Template.Title>
			<Stack gap="md" maw={960} mx="auto">
				<Stack gap="sm">
					<Group gap="sm" align="flex-end" wrap="wrap">
						<TextInput
							placeholder="Поиск по комментарию, магазину или товару"
							value={queryText}
							onChange={(event) =>
								setJournalParams({ q: event.currentTarget.value || null })
							}
							leftSection={<TbSearch size={16} />}
							rightSection={
								queryText ? (
									<CloseButton
										size="sm"
										aria-label="Очистить поиск"
										onClick={() => setJournalParams({ q: null })}
									/>
								) : null
							}
							style={{ flex: '1 1 240px' }}
						/>
						{accountSelect}
					</Group>
					<Group gap="xs" wrap="wrap">
						{[
							{ value: 'today', label: 'Сегодня' },
							{ value: 'month', label: 'Этот месяц' },
							{ value: 'prev', label: 'Прошлый месяц' },
							{ value: 'all', label: 'Всё время' },
							{ value: 'custom', label: 'Свой период' },
						].map((item) => (
							<Button
								key={item.value}
								size="xs"
								variant={activePreset === item.value ? 'filled' : 'default'}
								onClick={() => applyPreset(item.value)}
							>
								{item.label}
							</Button>
						))}
					</Group>
					{activePreset === 'custom' ? (
						<Group gap="xs" wrap="wrap">
							<DatePickerInput
								label="С"
								clearable
								value={dateFrom}
								onChange={(value) => setJournalParams({ from: value, preset: 'custom' })}
								w={{ base: 'calc(50% - 6px)', sm: 160 }}
							/>
							<DatePickerInput
								label="По"
								clearable
								value={dateTo}
								onChange={(value) => setJournalParams({ to: value, preset: 'custom' })}
								w={{ base: 'calc(50% - 6px)', sm: 160 }}
							/>
						</Group>
					) : null}
					{isMobile ? (
						<Group gap="xs" wrap="wrap">
							<Button
								variant="default"
								size="xs"
								leftSection={<TbFilter size={14} />}
								onClick={() => setExtraOpen((value) => !value)}
							>
								Фильтры{extraFiltersCount > 0 ? ` (${extraFiltersCount})` : ''}
							</Button>
							{viewControl}
						</Group>
					) : null}
					<Collapse expanded={!isMobile || extraOpen}>
						<Group gap="sm" wrap="wrap" align="flex-end">
							<SegmentedControl
								size="xs"
								value={typeFilter ?? 'all'}
								onChange={(value) =>
									setJournalParams({
										kind: value === 'all' ? null : value,
										type: null,
									})
								}
								data={[
									{ value: 'all', label: 'Все' },
									{ value: 'expense', label: 'Расходы' },
									{ value: 'income', label: 'Доходы' },
									{ value: 'transfer', label: 'Переводы' },
								]}
							/>
							{(accountId ?? 0) > 0 ? (
								<Select
									label="Статья"
									data={categoryOptions}
									value={categoryFilter}
									clearable
									searchable
									placeholder="Все статьи"
									onChange={(value) => setJournalParams({ category: value })}
									w={{ base: '100%', sm: 240 }}
								/>
							) : null}
							{isSharedAccount ? (
								<SegmentedControl
									size="xs"
									value={authorFilter ?? 'all'}
									onChange={(value) =>
										setJournalParams({ author: value === 'all' ? null : value })
									}
									data={[
										{ value: 'all', label: 'Все' },
										{ value: 'me', label: 'Я' },
										{ value: 'others', label: 'Другие' },
									]}
								/>
							) : null}
							<Button
								variant="default"
								size="xs"
								onClick={() => void requestTransactionExport(filters)}
							>
								Экспорт CSV
							</Button>
							{!isMobile ? viewControl : null}
						</Group>
					</Collapse>
				</Stack>
				<TransactionTableWidget
					accountId={accountId}
					filters={filters}
					view={view}
					hasFilters={filtersActive}
					onResetFilters={() =>
						setSearchParams(accountId ? { account: String(accountId) } : {}, { replace: true })
					}
				/>
			</Stack>
		</>
	);
}

export function TransactionCreatePage() {
	const [searchParams, setSearchParams] = useSearchParams();
	const navigate = useNavigate();
	const kind = parseOperationKind(searchParams.get('type'));
	const urlAccountId = parseAccountIdParam(
		searchParams.get('account') ?? searchParams.get('accountId'),
	);
	const [draft, setDraft] = useState<OperationDraft | null>(null);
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

	const seedAccountId = draft?.accountId ? Number(draft.accountId) : defaultAccountId;

	function switchKind(next: string) {
		const params = new URLSearchParams(searchParams);
		params.set('type', next);
		params.delete('scan');
		if (draft?.accountId) {
			params.set('account', draft.accountId);
		}
		setSearchParams(params);
	}

	return (
		<>
			<Template.Title>Новая операция</Template.Title>
			<Stack gap="md" maw={640}>
				<SegmentedControl
					value={kind}
					onChange={switchKind}
					fullWidth
					data={[
						{ value: 'expense', label: 'Расход' },
						{ value: 'income', label: 'Доход' },
						{ value: 'transfer', label: 'Перевод' },
					]}
				/>
				{kind === 'transfer' ? (
					<TransferForm
						key="transfer"
						defaultFromAccountId={seedAccountId}
						seed={draft}
						onDraft={setDraft}
						onSuccess={(transfer) =>
							navigate(`/journal?account=${transfer.fromAccountId}`)
						}
					/>
				) : formReady ? (
					<TransactionForm
						key={kind}
						type={kind === 'income' ? 'income' : 'expense'}
						defaultAccountId={seedAccountId}
						seed={draft}
						onDraft={setDraft}
						onSuccess={(transaction) =>
							navigate(`/journal?account=${transaction.accountId}`)
						}
					/>
				) : (
					<Text c="dimmed">Загрузка…</Text>
				)}
			</Stack>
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
			<Template.Title>Операция</Template.Title>
			<TransactionForm
				id={transactionId}
				onSuccess={(transaction) =>
					navigate(`/journal?account=${transaction.accountId}`)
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
			<Template.Title>Новая операция</Template.Title>
			<TransferForm
				defaultFromAccountId={defaultFromAccountId}
				onSuccess={(transfer) =>
					navigate(`/journal?account=${transfer.fromAccountId}`)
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
			<Template.Title>Перевод</Template.Title>
			<TransferForm
				id={transferId}
				onSuccess={(transfer) =>
					navigate(`/journal?account=${transfer.fromAccountId}`)
				}
			/>
		</>
	);
}
