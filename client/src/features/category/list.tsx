import {
	buildTransactionCategoriesQueryParams,
	useTransactionCategoriesQuery,
	useTransactionCategoryUpdate,
} from '@/entities/transaction-category';
import { useAccountQuery } from '@/entities/account';
import { useStoreUserProfile } from '@/entities/user';
import { notification } from '@/shared/notification';
import { getErrorMessage } from '@/shared/utils/error';
import { filterCategoryTreeNodes } from '@/shared/lib/category-tree-filter';
import { Box, Group, Loader, Stack, Text, Tooltip, type StackProps } from '@mantine/core';
import { useEffect, useMemo, useState, type DragEvent } from 'react';
import { TbChevronDown, TbChevronRight, TbGripVertical } from 'react-icons/tb';
import { CategotyItem } from './item';
import classes from './category-list.module.css';

interface SortableCategoryRowProps {
	category: ICategory;
	index: number;
	canDrag: boolean;
	draggedId: number | null;
	dropTargetIndex: number | null;
	isSaving: boolean;
	onDragStart: (categoryId: number) => void;
	onDragEnd: () => void;
	onDragOver: (index: number) => void;
	onDragLeave: (index: number) => void;
	depth: number;
	hasChildren: boolean;
	expanded: boolean;
	onToggle: (categoryId: number) => void;
	onDropSibling: (index: number) => void;
	onDropChild: (categoryId: number) => void;
}

function SortableCategoryRow({
	category,
	index,
	canDrag,
	draggedId,
	dropTargetIndex,
	isSaving,
	onDragStart,
	onDragEnd,
	onDragOver,
	onDragLeave,
	depth,
	hasChildren,
	expanded,
	onToggle,
	onDropSibling,
	onDropChild,
}: SortableCategoryRowProps) {
	const isDragging = draggedId === category.id;
	const isDropTarget = dropTargetIndex === index && draggedId !== category.id;

	function handleDragStart(event: DragEvent<HTMLDivElement>) {
		if (!canDrag || isSaving) {
			event.preventDefault();
			return;
		}
		event.dataTransfer.effectAllowed = 'move';
		event.dataTransfer.setData('text/plain', String(category.id));
		onDragStart(category.id);
	}

	function handleDragOver(event: DragEvent<HTMLDivElement>) {
		if (draggedId === null || draggedId === category.id) {
			return;
		}
		event.preventDefault();
		event.dataTransfer.dropEffect = 'move';
		onDragOver(index);
	}

	function handleDrop(event: DragEvent<HTMLDivElement>) {
		event.preventDefault();
		event.stopPropagation();
		onDropChild(category.id);
	}

	return (
		<Box
			className={`${classes['row']} ${isDragging ? classes['rowDragging'] : ''} ${isDropTarget ? classes['rowDropTarget'] : ''}`}
			draggable={canDrag && !isSaving}
			onDragStart={handleDragStart}
			onDragEnd={onDragEnd}
			onDragOver={handleDragOver}
			onDragLeave={() => onDragLeave(index)}
			onDrop={handleDrop}
		>
			<Group wrap="nowrap" gap={4} style={{ paddingLeft: depth * 16 }}>
				{hasChildren ? (
					<Box
						component="button"
						type="button"
						className={classes['toggle']}
						aria-label={expanded ? 'Свернуть' : 'Развернуть'}
						onClick={(event) => {
							event.stopPropagation();
							onToggle(category.id);
						}}
					>
						{expanded ? <TbChevronDown size={14} /> : <TbChevronRight size={14} />}
					</Box>
				) : (
					<Box className={classes['toggleSpacer']} />
				)}
				{canDrag && (
					<Tooltip label="На значок — рядом, на строку — вложить">
						<Box
							className={classes['dragHandle']}
							aria-hidden
							onDragOver={handleDragOver}
							onDrop={(event) => {
								event.preventDefault();
								event.stopPropagation();
								onDropSibling(index);
							}}
						>
							<TbGripVertical size={16} />
						</Box>
					</Tooltip>
				)}
				<Box style={{ flex: 1, minWidth: 0 }}>
					<CategotyItem category={category} canManage={canDrag} />
				</Box>
			</Group>
		</Box>
	);
}

export function CategoryList({
	account_id,
	type,
	search,
	...props
}: StackProps & {
	account_id: ICategory['account_id'];
	type: string;
	search?: string;
}) {
	const [draggedId, setDraggedId] = useState<number | null>(null);
	const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);
	const [expandedIds, setExpandedIds] = useState<Set<number>>(() => new Set());
	const { userData } = useStoreUserProfile();
	const { data: account } = useAccountQuery(account_id);
	const { data, isLoading } = useTransactionCategoriesQuery(
		buildTransactionCategoriesQueryParams(account_id),
		{ enabled: Boolean(account_id) && !Number.isNaN(account_id) },
	);
	const updateMutation = useTransactionCategoryUpdate();

	const categories = useMemo(() => {
		const items = (data?.items ?? []).filter((category) => category.type === type);
		const defaults = items.filter((category) => category.isDefault);
		const custom = items.filter((category) => !category.isDefault);
		const byParent = new Map<number | null, ICategory[]>();
		for (const category of custom) {
			const parentId = category.parentId ?? null;
			const list = byParent.get(parentId) ?? [];
			list.push(category);
			byParent.set(parentId, list);
		}
		for (const list of byParent.values()) {
			list.sort((a, b) => a.label.localeCompare(b.label, 'ru'));
		}
		const ordered: Array<{ category: ICategory; depth: number }> = [];
		const seen = new Set<number>();
		function walk(parentId: number | null, depth: number) {
			for (const category of byParent.get(parentId) ?? []) {
				if (seen.has(category.id)) {
					continue;
				}
				seen.add(category.id);
				ordered.push({ category, depth });
				walk(category.id, depth + 1);
			}
		}
		walk(null, 0);
		for (const category of custom) {
			if (!seen.has(category.id)) {
				ordered.push({ category, depth: 0 });
			}
		}
		return [...defaults.map((category) => ({ category, depth: 0 })), ...ordered];
	}, [data?.items, type]);

	const parentIds = useMemo(() => {
		const ids = new Set<number>();
		for (const { category } of categories) {
			if (category.parentId) {
				ids.add(category.parentId);
			}
		}
		return ids;
	}, [categories]);

	const filterResult = useMemo(
		() =>
			filterCategoryTreeNodes(
				categories.map(({ category }) => ({
					id: String(category.id),
					label: category.label,
					keywords: category.keywords,
					parentId: category.parentId ? String(category.parentId) : null,
				})),
				search ?? '',
			),
		[categories, search],
	);

	useEffect(() => {
		if (!(search ?? '').trim()) {
			setExpandedIds(new Set());
		}
	}, [search]);

	const visible = useMemo(() => {
		const byId = new Map(categories.map((row) => [row.category.id, row.category]));
		return categories.filter(({ category }) => {
			if (filterResult.isSearching && !filterResult.includedIds.has(String(category.id))) {
				return false;
			}
			let parentId = category.parentId ?? null;
			const seen = new Set<number>();
			while (parentId) {
				const parent = byId.get(parentId);
				if (!parent) {
					return true;
				}
				const expanded = filterResult.isSearching
					? filterResult.autoExpandedIds.has(String(parentId))
					: expandedIds.has(parentId);
				if (!expanded) {
					return false;
				}
				if (seen.has(parentId)) {
					return true;
				}
				seen.add(parentId);
				parentId = parent.parentId ?? null;
			}
			return true;
		});
	}, [categories, expandedIds, filterResult]);

	function toggleExpanded(categoryId: number) {
		setExpandedIds((current) => {
			const next = new Set(current);
			if (next.has(categoryId)) {
				next.delete(categoryId);
			} else {
				next.add(categoryId);
			}
			return next;
		});
	}

	function canReorderCategory(category: ICategory): boolean {
		if (category.isDefault) {
			return false;
		}
		if (account?.isMaster) {
			return true;
		}
		return category.owner_id === userData?.id;
	}

	function isDescendant(ancestorId: number, nodeId: number): boolean {
		let current = categories.find((row) => row.category.id === nodeId)?.category;
		const seen = new Set<number>();
		while (current?.parentId) {
			if (current.parentId === ancestorId) {
				return true;
			}
			if (seen.has(current.parentId)) {
				return false;
			}
			seen.add(current.parentId);
			current = categories.find((row) => row.category.id === current?.parentId)?.category;
		}
		return false;
	}

	async function savePlacement(category: ICategory, parentId: number | null, sort: number) {
		try {
			await updateMutation.mutateAsync({
				id: category.id,
				account_id: category.account_id,
				parentId,
				sort,
			});
		} catch (error) {
			notification.error('Ошибка', getErrorMessage(error));
		}
	}

	async function handleDropSibling(toIndex: number) {
		if (draggedId === null) {
			return;
		}
		const fromIndex = visible.findIndex((row) => row.category.id === draggedId);
		const target = visible[toIndex];
		setDraggedId(null);
		setDropTargetIndex(null);
		if (!target || fromIndex < 0 || fromIndex === toIndex) {
			return;
		}
		const dragged = visible[fromIndex]?.category;
		if (!dragged || !canReorderCategory(dragged)) {
			return;
		}
		await savePlacement(dragged, target.category.parentId ?? null, dragged.sort);
	}

	async function handleDropChild(targetId: number) {
		if (draggedId === null || draggedId === targetId || isDescendant(draggedId, targetId)) {
			setDraggedId(null);
			setDropTargetIndex(null);
			return;
		}
		const dragged = categories.find((row) => row.category.id === draggedId)?.category;
		setDraggedId(null);
		setDropTargetIndex(null);
		if (!dragged || !canReorderCategory(dragged)) {
			return;
		}
		await savePlacement(dragged, targetId, dragged.sort);
	}

	if (isLoading) {
		return <Loader size="sm" />;
	}

	return (
		<Stack gap={2} {...props}>
			{filterResult.isSearching && visible.length === 0 ? (
				<Text size="sm" c="dimmed">
					Ничего не найдено
				</Text>
			) : null}
			{visible.map(({ category, depth }, index) => (
				<SortableCategoryRow
					key={category.id}
					category={category}
					index={index}
					depth={depth}
					hasChildren={
						filterResult.isSearching
							? categories.some(
									(row) =>
										row.category.parentId === category.id &&
										filterResult.includedIds.has(String(row.category.id)),
								)
							: parentIds.has(category.id)
					}
					expanded={
						filterResult.isSearching
							? filterResult.autoExpandedIds.has(String(category.id))
							: expandedIds.has(category.id)
					}
					onToggle={toggleExpanded}
					canDrag={canReorderCategory(category) && !filterResult.isSearching}
					draggedId={draggedId}
					dropTargetIndex={dropTargetIndex}
					isSaving={updateMutation.isPending}
					onDragStart={setDraggedId}
					onDragEnd={() => {
						setDraggedId(null);
						setDropTargetIndex(null);
					}}
					onDragOver={setDropTargetIndex}
					onDragLeave={(index) => {
						if (dropTargetIndex === index) {
							setDropTargetIndex(null);
						}
					}}
					onDropSibling={handleDropSibling}
					onDropChild={handleDropChild}
				/>
			))}
		</Stack>
	);
}
