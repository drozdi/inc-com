import { useAccountsQuery, useEnumsTypeAccount } from '@/entities/account';
import {
	useTransactionCreate,
	useTransactionQuery,
	useTransactionUpdate,
	type ITransaction,
	type ITransactionPayload,
	type TransactionType,
} from '@/entities/transaction';
import { useTransactionCategoriesQuery } from '@/entities/transaction-category';
import {
	useFnsCredentialsQuery,
	useFnsReceiptApplyStored,
	useFnsReceiptFetch,
	useFnsReceiptPreview,
	type FnsReceiptPayload,
} from '@/entities/fns';
import { QrScannerModal } from '@/features/qr-scanner';
import type { ParsedFiscalQr } from '@/shared/lib/parse-fiscal-qr';
import {
	AccountColorDot,
	buildAccountSelectOptions,
	getAccountOptionColor,
	renderAccountSelectOption,
} from '@/shared/lib/format-account-select-label';
import {
	calculateExpenseAmount,
	confirmNegativeBalance,
	getBalanceAfterDebit,
	getManualAmountDiscrepancy,
	sumExpenseLineAmounts,
	willBalanceGoNegative,
} from '@/shared/lib/negative-balance';
import { notification } from '@/shared/notification';
import { getErrorMessage } from '@/shared/utils/error';
import { formatBalance } from '@/shared/utils/number-format';
import {
	Alert,
	Button,
	Code,
	Group,
	Modal,
	NumberInput,
	Select,
	SimpleGrid,
	Stack,
	Switch,
	Text,
	TextInput,
} from '@mantine/core';
import { DateTimePicker } from '@mantine/dates';
import { isNotEmpty, useForm } from '@mantine/form';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Template } from '@/layouts';
import { TransactionItemsEditor } from './TransactionItemsEditor';
import classes from './transaction-form.module.css';

interface TransactionFormValues {
	type: TransactionType;
	accountId: string | null;
	categoryId: string | null;
	amount: number | string;
	date: Date | null;
	comment: string;
	isManualAmount: boolean;
	fn: string;
	fpd: string;
	fp: string;
	fd: string;
	fiscalT: string;
	fiscalN: string;
	mcc: string;
	items: Array<{
		itemId: number;
		name?: string;
		itemName?: string;
		categoryId?: number | null;
		source?: 'receipt' | 'manual';
		sum?: string;
		quantity: string;
		price: string;
	}>;
}

interface TransactionFormProps {
	id?: ITransaction['id'];
	type?: TransactionType;
	defaultAccountId?: number;
	onSuccess?: (transaction: ITransaction) => void;
}

function toIsoDate(value: Date | null): string {
	return (value ?? new Date()).toISOString();
}

function toFormDate(value?: string | null): Date | null {
	if (!value) {
		return new Date();
	}
	const parsed = new Date(value);
	return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

export function TransactionForm({
	id,
	type = 'expense',
	defaultAccountId,
	onSuccess,
}: TransactionFormProps) {
	const [qrOpened, setQrOpened] = useState(false);
	const [receiptJson, setReceiptJson] = useState<Record<string, unknown> | null>(null);
	const [receiptOpened, setReceiptOpened] = useState(false);
	const isExpense = type === 'expense';

	const form = useForm<TransactionFormValues>({
		initialValues: {
			type,
			accountId: defaultAccountId ? String(defaultAccountId) : null,
			categoryId: null,
			amount: 0,
			date: new Date(),
			comment: '',
			isManualAmount: false,
			fn: '',
			fpd: '',
			fp: '',
			fd: '',
			fiscalT: '',
			fiscalN: '1',
			mcc: '',
			items: [],
		},
		validate: {
			accountId: isNotEmpty('Выберите счёт'),
			categoryId: (value, values) =>
				values.type === 'expense' || value ? null : 'Выберите статью',
			date: (value) => (value ? null : 'Укажите дату'),
			amount: (value, values) => {
				if (!isExpense || values.isManualAmount) {
					return Number(value) > 0 ? null : 'Укажите сумму';
				}
				return null;
			},
		},
	});

	const accountId = form.values.accountId ? Number(form.values.accountId) : 0;

	const { data: accountsData, isLoading: isAccountsLoading } = useAccountsQuery();
	const accountTypes = useEnumsTypeAccount();
	const { data: categoriesData, isFetching: isCategoriesFetching } =
		useTransactionCategoriesQuery(
		{ accountId, limit: 100, offset: 0 },
		{ enabled: accountId > 0 },
	);
	const { data: transactionData } = useTransactionQuery(id);
	const fnsCredentialsQuery = useFnsCredentialsQuery();
	const previewReceiptMutation = useFnsReceiptPreview();
	const fetchReceiptMutation = useFnsReceiptFetch();
	const applyStoredMutation = useFnsReceiptApplyStored();
	const appliedStoredRef = useRef(false);
	const createMutation = useTransactionCreate();
	const updateMutation = useTransactionUpdate();

	const accountOptions = useMemo(
		() =>
			buildAccountSelectOptions(
				accountsData?.items ?? [],
				accountTypes.findLabelByCode,
			),
		[accountsData?.items, accountTypes.findLabelByCode],
	);

	const categoryOptions = useMemo(
		() =>
			(categoriesData?.items ?? [])
				.filter((category) => category.type === type)
				.sort((a, b) => a.sort - b.sort || a.label.localeCompare(b.label))
				.map((category) => ({
					value: String(category.id),
					label: category.label,
				})),
		[categoriesData?.items, type],
	);

	useEffect(() => {
		if (accountId <= 0) {
			if (form.values.categoryId !== null) {
				form.setFieldValue('categoryId', null);
			}
			return;
		}

		if (isCategoriesFetching) {
			return;
		}

		const currentCategoryId = form.values.categoryId;
		if (currentCategoryId === null) {
			return;
		}

		const isCurrentValid = categoryOptions.some(
			(option) => option.value === currentCategoryId,
		);

		if (!isCurrentValid) {
			form.setFieldValue('categoryId', null);
		}
	}, [accountId, categoryOptions, form.values.categoryId, isCategoriesFetching]);

	useEffect(() => {
		if (transactionData?.id && id) {
			form.setValues({
				type: transactionData.type,
				accountId: String(transactionData.accountId),
				categoryId: transactionData.categoryId
					? String(transactionData.categoryId)
					: null,
				amount: Number(transactionData.amount),
				date: toFormDate(transactionData.date),
				comment: transactionData.comment ?? '',
				isManualAmount: transactionData.isManualAmount,
				fn: transactionData.fn ?? '',
				fpd: transactionData.fpd ?? '',
				fp: transactionData.fp ?? '',
				fd: transactionData.fd ?? '',
				fiscalT: '',
				fiscalN: '1',
				mcc: transactionData.mcc ?? '',
				items: transactionData.items.map((item) => ({
					itemId: item.itemId ?? 0,
					name: item.name ?? item.itemName,
					itemName: item.itemName || item.name,
					categoryId: item.categoryId ?? null,
					source: item.source === 'receipt' ? 'receipt' : 'manual',
					quantity: item.quantity ?? '1',
					price: item.price ?? item.sum ?? '0',
				})),
			});
			setReceiptJson(transactionData.receiptJson ?? null);
			return;
		}

		if (!id && defaultAccountId) {
			form.setFieldValue('accountId', String(defaultAccountId));
		}
	}, [transactionData, id, defaultAccountId]);

	useEffect(() => {
		if (!id || appliedStoredRef.current) {
			return;
		}
		if (!transactionData?.hasReceipt || (transactionData.items?.length ?? 0) > 0) {
			return;
		}
		appliedStoredRef.current = true;
		void applyStoredMutation.mutateAsync(id).then((items) => {
			if (!items.length) {
				return;
			}
			form.setFieldValue(
				'items',
				items.map((item) => ({
					itemId: item.itemId,
					name: item.itemName,
					itemName: item.itemName,
					source: 'receipt' as const,
					quantity: item.quantity,
					price: item.price,
				})),
			);
		});
	}, [id, transactionData?.hasReceipt, transactionData?.items?.length]);

	function applyQrData(data: ParsedFiscalQr) {
		if (data.fn) form.setFieldValue('fn', data.fn);
		if (data.fpd) form.setFieldValue('fpd', data.fpd);
		if (data.fp) form.setFieldValue('fp', data.fp);
		if (data.fd) form.setFieldValue('fd', data.fd);
		if (data.t) form.setFieldValue('fiscalT', data.t);
		if (data.n) form.setFieldValue('fiscalN', data.n);
		if (data.date) form.setFieldValue('date', toFormDate(data.date));
		if (data.amount) form.setFieldValue('amount', Number(data.amount));
		form.setFieldValue('isManualAmount', true);
	}

	function buildReceiptPayload(): FnsReceiptPayload {
		const values = form.values;
		const amount = Number(values.amount);
		return {
			fn: values.fn || null,
			fd: values.fd || null,
			fp: values.fp || null,
			fpd: values.fpd || null,
			amount: amount > 0 ? amount.toFixed(2) : null,
			date: toIsoDate(values.date),
			t: values.fiscalT || null,
			n: values.fiscalN || '1',
			accountId: Number(values.accountId) > 0 ? Number(values.accountId) : null,
		};
	}

	function applyReceiptItems(
		items: Array<{
			itemId: number;
			itemName: string;
			quantity: string;
			price: string;
			categoryId?: number;
		}>,
		ticket: Record<string, unknown>,
	) {
		if (items.length) {
			form.setFieldValue(
				'items',
				items.map((item) => ({
					itemId: item.itemId,
					name: item.itemName,
					itemName: item.itemName,
					categoryId: item.categoryId,
					source: 'receipt' as const,
					quantity: item.quantity,
					price: item.price,
				})),
			);
		}
		setReceiptJson(ticket);
		setReceiptOpened(true);
	}

	async function handleCheckReceipt() {
		if (receiptJson || transactionData?.hasReceipt) {
			return;
		}
		if (!fnsCredentialsQuery.data?.configured) {
			notification.error('ФНС', 'Сначала подтвердите телефон в настройках ФНС');
			return;
		}
		try {
			const payload = buildReceiptPayload();
			const result = id
				? await fetchReceiptMutation.mutateAsync({ transactionId: id, payload })
				: await previewReceiptMutation.mutateAsync(payload);
			applyReceiptItems(result.items, result.ticket);
			notification.success('Чек', 'Чек получен, товары заполнены');
		} catch (error) {
			notification.error('Ошибка ФНС', getErrorMessage(error));
		}
	}

	function buildPayload(values: TransactionFormValues): ITransactionPayload {
		const payload: ITransactionPayload = {
			type,
			accountId: Number(values.accountId),
			categoryId: values.categoryId ? Number(values.categoryId) : null,
			date: toIsoDate(values.date),
			comment: values.comment || null,
		};

		if (isExpense) {
			payload.isManualAmount = values.isManualAmount;
			payload.fn = values.fn || null;
			payload.fpd = values.fpd || null;
			payload.fp = values.fp || null;
			payload.fd = values.fd || null;
			payload.mcc = values.mcc.trim() || null;

			payload.items = values.items
				.filter(
					(item) =>
						item.categoryId ||
						item.itemId > 0 ||
						Boolean(item.name?.trim() || item.itemName?.trim()),
				)
				.map((item) => ({
					itemId: item.itemId,
					categoryId: item.categoryId,
					source: item.source ?? 'manual',
					name: item.name?.trim() || item.itemName?.trim() || '',
					itemName: item.itemName,
					quantity: item.quantity,
					price: Number(item.price).toFixed(2),
					sum: item.sum ?? Number(item.price || 0).toFixed(2),
				}));
			if (values.isManualAmount) {
				payload.amount = Number(values.amount).toFixed(2);
			}
			if (receiptJson && !transactionData?.hasReceipt) {
				payload.receiptJson = receiptJson;
			}
		} else {
			payload.amount = Number(values.amount).toFixed(2);
		}

		return payload;
	}

	async function handleSubmit(values: TransactionFormValues) {
		const payload = buildPayload(values);

		if (isExpense) {
			const account = (accountsData?.items ?? []).find(
				(item) => item.id === Number(values.accountId),
			);

			if (account) {
				const debitAmount = calculateExpenseAmount(
					values.amount,
					values.isManualAmount,
					values.items,
				);
				const previousDebit =
					id &&
					transactionData?.accountId === Number(values.accountId)
						? Number(transactionData.amount)
						: 0;

				if (
					willBalanceGoNegative(account.balance, debitAmount, previousDebit)
				) {
					const projectedBalance = getBalanceAfterDebit(
						account.balance,
						debitAmount,
						previousDebit,
					);
					const confirmed = await confirmNegativeBalance({
						accountLabel: account.label,
						projectedBalance,
					});
					if (!confirmed) {
						return;
					}
				}
			}
		}

		try {
			const result = id
				? await updateMutation.mutateAsync({ id, ...payload })
				: await createMutation.mutateAsync(payload);

			notification.success(
				id ? 'Транзакция обновлена' : 'Транзакция создана',
			);
			onSuccess?.(result);
		} catch (e: unknown) {
			const error = getErrorMessage(e, 'Не удалось сохранить транзакцию');
			notification.error('Ошибка', error);
		}
	}

	const loading = createMutation.isPending || updateMutation.isPending;
	const receiptLoading =
		previewReceiptMutation.isPending || fetchReceiptMutation.isPending;
	const isManualAmount = form.values.isManualAmount;
	const fnsConfigured = Boolean(fnsCredentialsQuery.data?.configured);
	const hasReceipt = Boolean(receiptJson) || Boolean(transactionData?.hasReceipt);
	const lineTotal = sumExpenseLineAmounts(form.values.items);
	const amountDiscrepancy = getManualAmountDiscrepancy(
		form.values.amount,
		form.values.items,
	);

	const accountIdProps = form.getInputProps('accountId');
	const categoryIdProps = form.getInputProps('categoryId');

	const operationFields = (
		<Stack gap="xs">
			<Text fw={600} size="sm">Операция</Text>
			<Select
				label="Счёт"
				data={accountOptions}
				{...accountIdProps}
				searchable
				required
				renderOption={renderAccountSelectOption}
				leftSection={
					<AccountColorDot
						color={getAccountOptionColor(accountOptions, form.values.accountId)}
					/>
				}
				leftSectionPointerEvents="none"
				placeholder={
					isAccountsLoading && !accountOptions.length ? 'Загрузка…' : 'Выберите счёт'
				}
				nothingFoundMessage="Счета не найдены"
				w="100%"
			/>
			{isExpense ? null : (
				<Select
					label="Статья"
					data={categoryOptions}
					key={`category-${accountId}`}
					{...categoryIdProps}
					searchable
					required
					disabled={accountId <= 0}
					placeholder={accountId <= 0 ? 'Сначала выберите счёт' : 'Выберите статью'}
					nothingFoundMessage="Статьи не найдены"
					w="100%"
				/>
			)}
			<DateTimePicker
				label="Дата"
				{...form.getInputProps('date')}
				required
				w="100%"
			/>
			{isExpense ? (
				<>
					<Switch
						label="Ручной ввод суммы"
						{...form.getInputProps('isManualAmount', { type: 'checkbox' })}
					/>
					{isManualAmount ? (
						<NumberInput
							label="Сумма"
							decimalScale={2}
							min={0}
							{...form.getInputProps('amount')}
							required
							w="100%"
						/>
					) : (
						<Text size="sm" c="dimmed">
							Итог берётся из суммы позиций
						</Text>
					)}
				</>
			) : (
				<NumberInput
					label="Сумма"
					decimalScale={2}
					min={0}
					{...form.getInputProps('amount')}
					required
					w="100%"
				/>
			)}
			{isExpense ? (
				<>
					<Text size="sm">Сумма строк: {formatBalance(lineTotal)}</Text>
					{isManualAmount ? (
						<>
							<Text size="sm">Расхождение: {formatBalance(amountDiscrepancy)}</Text>
							<Text size="sm">
								В учёт пойдёт ручная сумма {formatBalance(Number(form.values.amount) || 0)}
							</Text>
						</>
					) : null}
				</>
			) : null}
		</Stack>
	);

	const receiptFields = (
		<Stack gap="xs">
			<Text fw={600} size="sm">Чек</Text>
			<SimpleGrid cols={2} spacing="xs">
				<TextInput label="ФН" {...form.getInputProps('fn')} />
				<TextInput label="ФПД" {...form.getInputProps('fpd')} />
				<TextInput label="ФП" {...form.getInputProps('fp')} />
				<TextInput label="ФД" {...form.getInputProps('fd')} />
			</SimpleGrid>
			<TextInput
				label="MCC"
				placeholder="Код категории мерчанта"
				{...form.getInputProps('mcc')}
			/>
			{!fnsConfigured ? (
				<Text size="sm" c="dimmed">
					Чтобы проверять чеки, подтвердите телефон в{' '}
					<Text span component={Link} to="/fns" c="blue">
						настройках
					</Text>
					.
				</Text>
			) : null}
			{hasReceipt ? (
				<Alert color="green" py={6}>
					Чек загружен, повторный запрос в ФНС недоступен
				</Alert>
			) : null}
		</Stack>
	);

	return (
		<>
			<form id="transaction-form" className={classes['form']} onSubmit={form.onSubmit(handleSubmit)}>
				<Stack>
					{isExpense ? (
						<div className={classes['columns']}>
							{operationFields}
							{receiptFields}
						</div>
					) : (
						operationFields
					)}
					{isExpense ? (
						<TransactionItemsEditor
							items={form.values.items}
							categories={categoryOptions}
							accountId={accountId}
							onChange={(items) => form.setFieldValue('items', items)}
							disabled={loading}
						/>
					) : null}
					<TextInput label="Комментарий" {...form.getInputProps('comment')} w="100%" />
				</Stack>
			</form>
			{isExpense ? (
				<Template slot="footer-center">
					<Group gap="xs" wrap="nowrap" justify="center">
						<Button type="button" size="sm" variant="light" onClick={() => setQrOpened(true)}>
							Сканировать
						</Button>
						<Button
							type="button"
							size="sm"
							variant="light"
							onClick={() => void handleCheckReceipt()}
							loading={receiptLoading}
							disabled={!fnsConfigured || hasReceipt}
						>
							Получить
						</Button>
						<Button
							type="button"
							size="sm"
							variant="default"
							onClick={() => setReceiptOpened(true)}
							disabled={!hasReceipt}
						>
							Ответ
						</Button>
					</Group>
				</Template>
			) : null}
			<Template.Footer>
				<Button type="submit" form="transaction-form" size="sm" loading={loading} color="green">
					{id ? 'Сохранить' : 'Создать'}
				</Button>
			</Template.Footer>
			<QrScannerModal
				opened={qrOpened}
				onClose={() => setQrOpened(false)}
				onParsed={applyQrData}
			/>
			<Modal
				opened={receiptOpened}
				onClose={() => setReceiptOpened(false)}
				title="Ответ ФНС"
				size="lg"
			>
				<Code block style={{ maxHeight: 480, overflow: 'auto' }}>
					{receiptJson ? JSON.stringify(receiptJson, null, 2) : ''}
				</Code>
			</Modal>
		</>
	);
}
