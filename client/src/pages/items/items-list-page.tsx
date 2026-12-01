import {
	useItemDelete,
	useItemsQuery,
} from '@/entities/item';
import type { IItem } from '@/entities/item/model/types';
import {
	ITEM_CATEGORIES_ALL_PARAMS,
	useItemCategoriesQuery,
} from '@/entities/item-category';
import {
	buildCategoriesById,
	buildCategoryLabel,
} from '@/entities/item-category/lib/category-options';
import { ItemCategoryFilterSelect } from '@/features/item-filter';
import { Template } from '@/layouts';
import { notification } from '@/shared/notification';
import classes from '@/shared/ui/light-card.module.css';
import { TableSearch } from '@/shared/ui/table';
import { getErrorMessage } from '@/shared/utils/error';
import { ActionIcon, Anchor, Button, Group, Stack, Text } from '@mantine/core';
import { modals } from '@mantine/modals';
import { useCallback, useMemo, useState } from 'react';
import { TbPencil, TbTrash } from 'react-icons/tb';
import { Link } from 'react-router-dom';

function formatEmptyValue(value: string | null | undefined): string {
	return value?.trim() ? value : '—';
}

export function ItemsListPage() {
	const [categoryId, setCategoryId] = useState<number | null>(null);
	const [search, setSearch] = useState('');
	const queryParams = useMemo(
		() => ({
			limit: 100,
			offset: 0,
			...(categoryId !== null ? { category: categoryId } : {}),
			...(search.trim() ? { search: search.trim() } : {}),
		}),
		[categoryId, search],
	);
	const { data, isLoading } = useItemsQuery(queryParams);
	const { data: categoriesData } = useItemCategoriesQuery(ITEM_CATEGORIES_ALL_PARAMS);
	const deleteMutation = useItemDelete();
	const items = data?.items ?? [];

	const categoryLabelsById = useMemo(() => {
		const categories = categoriesData?.items ?? [];
		const categoriesById = buildCategoriesById(categories);
		const labels = new Map<number, string>();

		for (const category of categories) {
			labels.set(category.id, buildCategoryLabel(category, categoriesById));
		}

		return labels;
	}, [categoriesData?.items]);

	const formatItemCategories = useCallback(
		(categoryIds: number[]) => {
			if (!categoryIds.length) {
				return '—';
			}

			return categoryIds
				.map((id) => categoryLabelsById.get(id))
				.filter(Boolean)
				.join(', ');
		},
		[categoryLabelsById],
	);

	const handleDelete = useCallback(
		(item: IItem) => {
			modals.openConfirmModal({
				title: 'Удалить товар',
				children: <Text size="sm">{item.name}</Text>,
				labels: { confirm: 'Удалить', cancel: 'Отмена' },
				confirmProps: { color: 'red' },
				onConfirm: () => {
					void deleteMutation.mutateAsync(item.id).catch((error: unknown) => {
						notification.error('Ошибка', getErrorMessage(error));
					});
				},
			});
		},
		[deleteMutation],
	);

	const hasFilters = categoryId !== null || search.trim().length > 0;
	const emptyText = hasFilters ? 'Товары не найдены' : 'Товаров нет';

	return (
		<>
			<Template.Title>Товары</Template.Title>
			<Stack gap="md">
				<Group justify="space-between" align="flex-end" wrap="wrap">
					<Group align="flex-end" wrap="wrap">
						<TableSearch
							label="Название"
							placeholder="Введите название товара"
							onChange={setSearch}
							maw={320}
							w="100%"
						/>
						<ItemCategoryFilterSelect
							value={categoryId}
							onChange={setCategoryId}
						/>
					</Group>
					<Button component={Link} to="/items/new">
						Создать товар
					</Button>
				</Group>
				{isLoading ? (
					<Text size="sm" c="dimmed">
						Загрузка…
					</Text>
				) : null}
				{!isLoading && items.length === 0 ? (
					<Text size="sm" c="dimmed">
						{emptyText}
					</Text>
				) : null}
				<Stack gap={8} maw={720}>
					{items.map((item) => (
						<Group
							key={item.id}
							className={classes['card']}
							justify="space-between"
							align="flex-start"
							wrap="nowrap"
							gap="sm"
							px="sm"
							py={10}
						>
							<Stack gap={2} style={{ minWidth: 0 }}>
								<Anchor component={Link} to={`/items/${item.id}`} fw={500} size="sm">
									{item.name}
								</Anchor>
								<Text size="xs" c="dimmed" lineClamp={1}>
									{formatItemCategories(item.categoryIds)}
									{' · '}
									{formatEmptyValue(item.unit)}
								</Text>
								{item.description?.trim() ? (
									<Text size="xs" c="dimmed" lineClamp={2}>
										{item.description}
									</Text>
								) : null}
							</Stack>
							<Group gap={4} wrap="nowrap">
								<ActionIcon
									component={Link}
									to={`/items/${item.id}`}
									variant="subtle"
									color="gray"
									aria-label="Изменить товар"
								>
									<TbPencil size={16} />
								</ActionIcon>
								<ActionIcon
									variant="subtle"
									color="red"
									aria-label="Удалить товар"
									onClick={() => handleDelete(item)}
								>
									<TbTrash size={16} />
								</ActionIcon>
							</Group>
						</Group>
					))}
				</Stack>
			</Stack>
		</>
	);
}
