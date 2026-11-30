import { useItemsQuery } from '@/entities/item';
import type { ITransactionCreateItem } from '@/entities/transaction';
import { formatBalance } from '@/shared/utils/number-format';
import {
	ActionIcon,
	Box,
	Button,
	Group,
	NumberInput,
	Select,
	SimpleGrid,
	Stack,
	Text,
	TextInput,
} from '@mantine/core';
import { keepPreviousData } from '@tanstack/react-query';
import { useMemo, useRef, useState } from 'react';
import { FiPlus, FiTrash2 } from 'react-icons/fi';

interface TransactionItemsEditorProps {
	items: ITransactionCreateItem[];
	onChange: (items: ITransactionCreateItem[]) => void;
	disabled?: boolean;
}

interface TransactionItemRowProps {
	item: ITransactionCreateItem;
	search: string;
	disabled: boolean;
	onSearchChange: (value: string) => void;
	onUpdate: (patch: Partial<ITransactionCreateItem>) => void;
	onRemove: () => void;
}

const emptyItem = (): ITransactionCreateItem => ({
	itemId: 0,
	quantity: '1',
	price: '0',
});

function roundMoney(value: number): number {
	return Math.round(value * 100) / 100;
}

function lineAmount(quantity: string, price: string): number {
	return roundMoney((Number(quantity) || 0) * (Number(price) || 0));
}

function catalogLabel(item: { name: string; unit: string | null }): string {
	return item.unit ? `${item.name} (${item.unit})` : item.name;
}

function TransactionItemRow({
	item,
	search,
	disabled,
	onSearchChange,
	onUpdate,
	onRemove,
}: TransactionItemRowProps) {
	const trimmedSearch = search.trim();
	const listParams = useMemo(
		() => ({
			limit: 100,
			offset: 0,
			...(trimmedSearch ? { search: trimmedSearch } : {}),
		}),
		[trimmedSearch],
	);
	const { data: itemsData } = useItemsQuery(listParams, {
		placeholderData: keepPreviousData,
	});

	const itemOptions = useMemo(() => {
		const options = (itemsData?.items ?? []).map((catalogItem) => ({
			value: String(catalogItem.id),
			label: catalogLabel(catalogItem),
		}));
		if (!item.itemId || !item.itemName) {
			return options;
		}
		const value = String(item.itemId);
		if (!options.some((option) => option.value === value)) {
			options.push({ value, label: item.itemName });
		}
		return options;
	}, [itemsData?.items, item.itemId, item.itemName]);

	const selectedLabel = item.itemId
		? (itemOptions.find((option) => option.value === String(item.itemId))
				?.label ?? item.itemName)
		: undefined;

	function handleSearchChange(value: string) {
		if (selectedLabel && value === selectedLabel) {
			onSearchChange('');
			return;
		}
		onSearchChange(value);
	}

	return (
		<SimpleGrid
			cols={{ base: 2, sm: 4 }}
			spacing="sm"
			verticalSpacing="xs"
			style={{ alignItems: 'end' }}
		>
			<Box miw={0} style={{ gridColumn: '1 / -1' }}>
				<Select
					label="Товар"
					data={itemOptions}
					value={item.itemId ? String(item.itemId) : null}
					onChange={(value, option) =>
						onUpdate({
							itemId: value ? Number(value) : 0,
							...(value && option?.label ? { itemName: option.label } : {}),
						})
					}
					onSearchChange={handleSearchChange}
					placeholder="Выберите товар"
					searchable
					filter={({ options }) => options}
					nothingFoundMessage="Товары не найдены"
					disabled={disabled}
				/>
			</Box>
			<NumberInput
				miw={0}
				label="Кол-во"
				value={Number(item.quantity)}
				onChange={(value) =>
					onUpdate({
						quantity: String(value ?? 0),
					})
				}
				min={0}
				decimalScale={3}
				disabled={disabled}
			/>
			<NumberInput
				miw={0}
				label="Цена"
				value={Number(item.price)}
				onChange={(value) =>
					onUpdate({
						price: String(value ?? 0),
					})
				}
				min={0}
				decimalScale={2}
				disabled={disabled}
			/>
			<TextInput
				miw={0}
				label="Сумма"
				value={formatBalance(lineAmount(item.quantity, item.price))}
				readOnly
				tabIndex={-1}
				variant="filled"
			/>
			<ActionIcon
				variant="subtle"
				color="red"
				onClick={onRemove}
				disabled={disabled}
				aria-label="Удалить позицию"
				mb={4}
			>
				<FiTrash2 size={16} />
			</ActionIcon>
		</SimpleGrid>
	);
}

export function TransactionItemsEditor({
	items,
	onChange,
	disabled = false,
}: TransactionItemsEditorProps) {
	const [searches, setSearches] = useState<string[]>([]);
	const rowIdsRef = useRef<string[]>([]);
	const rowSeqRef = useRef(0);

	if (rowIdsRef.current.length > items.length) {
		rowIdsRef.current.splice(items.length);
	}

	function rowKey(index: number): string {
		const existing = rowIdsRef.current[index];
		if (existing) {
			return existing;
		}
		rowSeqRef.current += 1;
		const id = `item-row-${rowSeqRef.current}`;
		rowIdsRef.current[index] = id;
		return id;
	}

	function updateItem(index: number, patch: Partial<ITransactionCreateItem>) {
		onChange(
			items.map((item, itemIndex) =>
				itemIndex === index ? { ...item, ...patch } : item,
			),
		);
	}

	function changeSearch(index: number, value: string) {
		setSearches((current) => {
			const next = Array.from(
				{ length: items.length },
				(_, itemIndex) => current[itemIndex] ?? '',
			);
			if (next[index] === value) {
				return current;
			}
			next[index] = value;
			return next;
		});
	}

	function addItem() {
		onChange([...items, emptyItem()]);
		setSearches((current) => [...current.slice(0, items.length), '']);
	}

	function removeItem(index: number) {
		rowIdsRef.current.splice(index, 1);
		onChange(items.filter((_, itemIndex) => itemIndex !== index));
		setSearches((current) =>
			current.filter((_, itemIndex) => itemIndex !== index),
		);
	}

	return (
		<Stack gap="sm">
			<Group justify="space-between">
				<Text fw={500}>Позиции чека</Text>
				<Button
					size="xs"
					variant="light"
					leftSection={<FiPlus size={14} />}
					onClick={addItem}
					disabled={disabled}
				>
					Добавить
				</Button>
			</Group>
			{items.length === 0 ? (
				<Text size="sm" c="dimmed">
					Добавьте товары или включите ручной ввод суммы
				</Text>
			) : (
				items.map((item, index) => (
					<TransactionItemRow
						key={rowKey(index)}
						item={item}
						search={searches[index] ?? ''}
						disabled={disabled}
						onSearchChange={(value) => changeSearch(index, value)}
						onUpdate={(patch) => updateItem(index, patch)}
						onRemove={() => removeItem(index)}
					/>
				))
			)}
		</Stack>
	);
}
