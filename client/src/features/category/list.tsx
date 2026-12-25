import {
	buildTransactionCategoriesQueryParams,
	useTransactionCategoriesQuery,
	useTransactionCategoryReorder,
} from '@/entities/transaction-category';
import { useAccountQuery } from '@/entities/account';
import { useStoreUserProfile } from '@/entities/user';
import { notification } from '@/shared/notification';
import { getErrorMessage } from '@/shared/utils/error';
import { filterCategoryTreeNodes } from '@/shared/lib/category-tree-filter';
import {
	DndContext,
	DragOverlay,
	PointerSensor,
	closestCenter,
	pointerWithin,
	useDroppable,
	useSensor,
	useSensors,
	type CollisionDetection,
	type DragEndEvent,
	type DragMoveEvent,
	type DragOverEvent,
	type DragStartEvent,
	type UniqueIdentifier,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ActionIcon, Box, Button, Group, Loader, Stack, Text, type StackProps } from '@mantine/core';
import { useDebouncedCallback } from '@mantine/hooks';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes } from 'react';
import { TbChevronDown, TbChevronRight, TbGripVertical, TbSortAscending, TbArrowDown, TbArrowUp } from 'react-icons/tb';
import { CategotyItem } from './item';
import {
	applySiblingOrder,
	buildReorderPayload,
	moveSibling,
	normalizeParentId,
	siblingsOf,
	sortTreeAlphabetically,
} from './order';
import classes from './category-list.module.css';

const INDENT = 16;
const ROOT_DROP_ID = 'category-root-drop';
const REORDER_DEBOUNCE_MS = 400;

type FlatRow = { category: ICategory; depth: number };

interface CategoryRowViewProps {
	category: ICategory;
	depth: number;
	hasChildren: boolean;
	expanded: boolean;
	canDrag: boolean;
	canMoveUp?: boolean;
	canMoveDown?: boolean;
	isDragging?: boolean;
	isOverlay?: boolean;
	onToggle: (categoryId: number) => void;
	onMove?: (categoryId: number, direction: -1 | 1) => void;
	handleProps?: HTMLAttributes<HTMLDivElement>;
	style?: CSSProperties;
	setNodeRef?: (node: HTMLElement | null) => void;
}

const CategoryRowView = memo(function CategoryRowView({
	category,
	depth,
	hasChildren,
	expanded,
	canDrag,
	canMoveUp = false,
	canMoveDown = false,
	isDragging = false,
	isOverlay = false,
	onToggle,
	onMove,
	handleProps,
	style,
	setNodeRef,
}: CategoryRowViewProps) {
	return (
		<Box
			ref={setNodeRef}
			style={style}
			className={`${isOverlay ? classes['rowOverlay'] : classes['row']} ${isDragging ? classes['rowDragging'] : ''}`}
		>
			<Group wrap="nowrap" gap={4} style={{ paddingLeft: depth * INDENT }}>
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
					<Box
						className={classes['dragHandle']}
						aria-label="Переместить"
						{...handleProps}
					>
						<TbGripVertical size={16} />
					</Box>
				)}
				{canDrag && !isOverlay ? (
					<Group gap={0} wrap="nowrap" className={classes['sortButton']}>
						<ActionIcon
							size="sm"
							variant="subtle"
							aria-label="Выше"
							disabled={!canMoveUp}
							onClick={() => onMove?.(category.id, -1)}
						>
							<TbArrowUp size={14} />
						</ActionIcon>
						<ActionIcon
							size="sm"
							variant="subtle"
							aria-label="Ниже"
							disabled={!canMoveDown}
							onClick={() => onMove?.(category.id, 1)}
						>
							<TbArrowDown size={14} />
						</ActionIcon>
					</Group>
				) : null}
				<Box style={{ flex: 1, minWidth: 0 }}>
					<CategotyItem category={category} canManage={canDrag && !isOverlay} />
				</Box>
			</Group>
		</Box>
	);
});

const SortableCategoryRow = memo(function SortableCategoryRow({
	category,
	depth,
	hasChildren,
	expanded,
	canDrag,
	canMoveUp,
	canMoveDown,
	onToggle,
	onMove,
}: {
	category: ICategory;
	depth: number;
	hasChildren: boolean;
	expanded: boolean;
	canDrag: boolean;
	canMoveUp: boolean;
	canMoveDown: boolean;
	onToggle: (categoryId: number) => void;
	onMove: (categoryId: number, direction: -1 | 1) => void;
}) {
	const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
		id: category.id,
		disabled: !canDrag,
	});

	return (
		<CategoryRowView
			category={category}
			depth={depth}
			hasChildren={hasChildren}
			expanded={expanded}
			canDrag={canDrag}
			canMoveUp={canMoveUp}
			canMoveDown={canMoveDown}
			isDragging={isDragging}
			onToggle={onToggle}
			onMove={onMove}
			setNodeRef={setNodeRef}
			handleProps={{ ...attributes, ...listeners }}
			style={{
				transform: CSS.Transform.toString(transform),
				transition,
			}}
		/>
	);
});

function RootDropZone() {
	const { setNodeRef, isOver } = useDroppable({ id: ROOT_DROP_ID });
	return (
		<Box
			ref={setNodeRef}
			className={`${classes['rootDrop']} ${isOver ? classes['rootDropActive'] : ''}`}
		>
			В корень
		</Box>
	);
}

function asCategoryId(id: UniqueIdentifier | null | undefined): number | null {
	if (typeof id === 'number') {
		return id;
	}
	if (typeof id === 'string' && /^\d+$/.test(id)) {
		return Number(id);
	}
	return null;
}

function getProjection(
	items: FlatRow[],
	activeId: number,
	overId: number,
	offsetX: number,
	categories: ICategory[],
): { depth: number; parentId: number | null } {
	const activeIndex = items.findIndex((row) => row.category.id === activeId);
	const overIndex = items.findIndex((row) => row.category.id === overId);
	const active = items[activeIndex];
	if (!active || activeIndex < 0 || overIndex < 0) {
		return {
			depth: active?.depth ?? 0,
			parentId: active ? normalizeParentId(active.category, categories) : null,
		};
	}

	const moved = arrayMove(items, activeIndex, overIndex);
	const previous = moved[overIndex - 1];
	const next = moved[overIndex + 1];
	const projectedDepth = active.depth + Math.round(offsetX / INDENT);
	const maxDepth = previous ? previous.depth + 1 : 0;
	const minDepth = next ? next.depth : 0;
	const depth = Math.max(minDepth, Math.min(projectedDepth, maxDepth));

	let parentId: number | null = null;
	if (depth === 0 || !previous) {
		parentId = null;
	} else if (depth === previous.depth) {
		parentId = normalizeParentId(previous.category, categories);
	} else if (depth > previous.depth) {
		parentId = previous.category.isDefault ? null : previous.category.id;
	} else {
		parentId =
			moved
				.slice(0, overIndex)
				.reverse()
				.find((row) => row.depth === depth)?.category.parentId ?? null;
		if (parentId !== null) {
			const parent = categories.find((category) => category.id === parentId);
			if (!parent || parent.isDefault) {
				parentId = null;
			}
		}
	}

	return { depth: parentId === null ? 0 : depth, parentId };
}

const collisionDetection: CollisionDetection = (args) => {
	const pointerHits = pointerWithin(args);
	const rootHit = pointerHits.find((hit) => hit.id === ROOT_DROP_ID);
	if (rootHit) {
		return [rootHit];
	}
	return closestCenter(args);
};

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
	const [expandedIds, setExpandedIds] = useState<Set<number>>(() => new Set());
	const [activeId, setActiveId] = useState<number | null>(null);
	const [overId, setOverId] = useState<UniqueIdentifier | null>(null);
	const [offsetX, setOffsetX] = useState(0);
	const [draftItems, setDraftItems] = useState<ICategory[] | null>(null);
	const draftRef = useRef<ICategory[] | null>(null);
	const overIdRef = useRef<UniqueIdentifier | null>(null);
	const indentStepRef = useRef(0);
	const { userData } = useStoreUserProfile();
	const { data: account } = useAccountQuery(account_id);
	const { data, isLoading } = useTransactionCategoriesQuery(
		buildTransactionCategoriesQueryParams(account_id),
		{ enabled: Boolean(account_id) && !Number.isNaN(account_id) },
	);
	const reorderMutation = useTransactionCategoryReorder();
	const sensors = useSensors(
		useSensor(PointerSensor, {
			activationConstraint: { distance: 5 },
		}),
	);

	const sourceItems = draftItems ?? data?.items ?? [];
	const accessRef = useRef({ account, userId: userData?.id });
	accessRef.current = { account, userId: userData?.id };

	function canReorderCategory(category: ICategory): boolean {
		if (category.isDefault) {
			return false;
		}
		if (accessRef.current.account?.isMaster) {
			return true;
		}
		return category.owner_id === accessRef.current.userId;
	}

	const persistOrder = useDebouncedCallback(() => {
		const items = draftRef.current;
		if (!items) {
			return;
		}
		const snapshot = items;
		reorderMutation.mutate(
			{
				accountId: account_id,
				items: buildReorderPayload(items, type).filter((item) => {
					const category = items.find((entry) => entry.id === item.id);
					return Boolean(category && canReorderCategory(category));
				}),
			},
			{
				onSuccess: () => {
					if (draftRef.current === snapshot) {
						draftRef.current = null;
						setDraftItems(null);
					}
				},
				onError: (error) => {
					if (draftRef.current === snapshot) {
						draftRef.current = null;
						setDraftItems(null);
					}
					notification.error('Ошибка', getErrorMessage(error));
				},
			},
		);
	}, REORDER_DEBOUNCE_MS);

	useEffect(() => {
		draftRef.current = draftItems;
	}, [draftItems]);

	const persistOrderRef = useRef(persistOrder);
	persistOrderRef.current = persistOrder;

	useEffect(() => {
		return () => {
			persistOrderRef.current.flush();
		};
	}, []);

	useEffect(() => {
		persistOrderRef.current.flush();
		draftRef.current = null;
		setDraftItems(null);
	}, [account_id, type]);

	function commitDraft(nextItems: ICategory[]) {
		draftRef.current = nextItems;
		setDraftItems(nextItems);
		persistOrder();
	}

	const categories = useMemo(() => {
		const items = sourceItems.filter((category) => category.type === type);
		const defaults = items.filter((category) => category.isDefault);
		const custom = items.filter((category) => !category.isDefault);
		const byParent = new Map<number | null, ICategory[]>();
		for (const category of custom) {
			const parentId = normalizeParentId(category, items);
			const list = byParent.get(parentId) ?? [];
			list.push(category);
			byParent.set(parentId, list);
		}
		for (const list of byParent.values()) {
			list.sort(
				(a, b) => a.sort - b.sort || a.label.localeCompare(b.label, 'ru'),
			);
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
	}, [sourceItems, type]);

	const parentIds = useMemo(() => {
		const ids = new Set<number>();
		for (const { category } of categories) {
			const parentId = normalizeParentId(category, sourceItems);
			if (parentId) {
				ids.add(parentId);
			}
		}
		return ids;
	}, [categories, sourceItems]);

	const filterResult = useMemo(
		() =>
			filterCategoryTreeNodes(
				categories.map(({ category }) => ({
					id: String(category.id),
					label: category.label,
					keywords: category.keywords,
					parentId: normalizeParentId(category, sourceItems)
						? String(normalizeParentId(category, sourceItems))
						: null,
				})),
				search ?? '',
			),
		[categories, search, sourceItems],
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
			let parentId = normalizeParentId(category, sourceItems);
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
				parentId = normalizeParentId(parent, sourceItems);
			}
			return true;
		});
	}, [categories, expandedIds, filterResult, sourceItems]);

	const toggleExpanded = useCallback((categoryId: number) => {
		setExpandedIds((current) => {
			const next = new Set(current);
			if (next.has(categoryId)) {
				next.delete(categoryId);
			} else {
				next.add(categoryId);
			}
			return next;
		});
	}, []);

	function isDescendant(ancestorId: number, nodeId: number): boolean {
		let current = categories.find((row) => row.category.id === nodeId)?.category;
		const seen = new Set<number>();
		while (current) {
			const parentId = normalizeParentId(current, sourceItems);
			if (!parentId) {
				return false;
			}
			if (parentId === ancestorId) {
				return true;
			}
			if (seen.has(parentId)) {
				return false;
			}
			seen.add(parentId);
			current = categories.find((row) => row.category.id === parentId)?.category;
		}
		return false;
	}

	function siblingIndex(category: ICategory): { index: number; total: number } {
		const siblings = siblingsOf(sourceItems.filter((item) => item.type === type), normalizeParentId(category, sourceItems));
		return {
			index: siblings.findIndex((item) => item.id === category.id),
			total: siblings.length,
		};
	}

	const handleMove = useCallback((categoryId: number, direction: -1 | 1) => {
		const next = moveSibling(sourceItems, categoryId, direction);
		if (next) {
			commitDraft(next);
		}
	}, [sourceItems]);

	function handleSortAlphabetically() {
		commitDraft(sortTreeAlphabetically(sourceItems, type));
	}

	const dndEnabled = !filterResult.isSearching;
	const defaultRows = visible.filter(({ category }) => category.isDefault);
	const customVisible = visible.filter(({ category }) => !category.isDefault);
	const draggedDescendantIds = useMemo(() => {
		if (activeId === null) {
			return null;
		}
		const ids = new Set<number>();
		for (const { category } of categories) {
			if (isDescendant(activeId, category.id)) {
				ids.add(category.id);
			}
		}
		return ids;
	}, [activeId, categories, sourceItems]);

	const sortableRows = customVisible.filter((row) => {
		if (activeId === null || draggedDescendantIds === null) {
			return true;
		}
		return row.category.id === activeId || !draggedDescendantIds.has(row.category.id);
	});

	const overCategoryId = asCategoryId(overId);
	const projection = (() => {
		if (activeId === null) {
			return null;
		}
		if (overId === ROOT_DROP_ID) {
			return { depth: 0, parentId: null };
		}
		if (overCategoryId === null) {
			const active = sortableRows.find((row) => row.category.id === activeId);
			return {
				depth: active?.depth ?? 0,
				parentId: active ? normalizeParentId(active.category, sourceItems) : null,
			};
		}
		return getProjection(sortableRows, activeId, overCategoryId, offsetX, sourceItems);
	})();

	const activeRow = activeId === null
		? null
		: categories.find((row) => row.category.id === activeId) ?? null;
	const showRootDrop = Boolean(activeRow && normalizeParentId(activeRow.category, sourceItems) !== null);
	const canSortAlphabetically = customVisible.some(({ category }) => canReorderCategory(category));

	function resetDrag() {
		overIdRef.current = null;
		indentStepRef.current = 0;
		setActiveId(null);
		setOverId(null);
		setOffsetX(0);
	}

	function handleDragStart(event: DragStartEvent) {
		const id = asCategoryId(event.active.id);
		overIdRef.current = event.active.id;
		indentStepRef.current = 0;
		setActiveId(id);
		setOverId(event.active.id);
		setOffsetX(0);
	}

	function handleDragMove(event: DragMoveEvent) {
		const nextOver = event.over?.id ?? null;
		const nextStep = Math.round(event.delta.x / INDENT);
		if (nextOver === overIdRef.current && nextStep === indentStepRef.current) {
			return;
		}
		overIdRef.current = nextOver;
		indentStepRef.current = nextStep;
		setOffsetX(nextStep * INDENT);
		setOverId(nextOver);
	}

	function handleDragOver(event: DragOverEvent) {
		const nextOver = event.over?.id ?? null;
		if (nextOver === overIdRef.current) {
			return;
		}
		overIdRef.current = nextOver;
		setOverId(nextOver);
	}

	function handleDragEnd(event: DragEndEvent) {
		const draggedId = asCategoryId(event.active.id);
		const dropOverId = event.over?.id ?? null;
		const dropOffsetX = indentStepRef.current * INDENT;
		resetDrag();
		if (draggedId === null || dropOverId === null) {
			return;
		}
		const dragged = categories.find((row) => row.category.id === draggedId)?.category;
		if (!dragged || !canReorderCategory(dragged)) {
			return;
		}

		const rows = customVisible.filter(
			(row) => row.category.id === draggedId || !isDescendant(draggedId, row.category.id),
		);
		const typeItems = sourceItems.filter((item) => item.type === type);

		let parentId: number | null;
		let ordered: ICategory[];

		if (dropOverId === ROOT_DROP_ID) {
			parentId = null;
			ordered = [...siblingsOf(typeItems, null, dragged.id), dragged];
		} else {
			const targetId = asCategoryId(dropOverId);
			if (targetId === null) {
				return;
			}
			const target = sourceItems.find((item) => item.id === targetId);
			if (target?.isDefault) {
				return;
			}
			const projected = getProjection(rows, draggedId, targetId, dropOffsetX, sourceItems);
			parentId = projected.parentId;
			if (
				parentId === dragged.id ||
				(parentId !== null && isDescendant(dragged.id, parentId)) ||
				(parentId !== null && sourceItems.find((item) => item.id === parentId)?.isDefault)
			) {
				return;
			}
			const fromIndex = rows.findIndex((row) => row.category.id === draggedId);
			const toIndex = rows.findIndex((row) => row.category.id === targetId);
			if (fromIndex < 0 || toIndex < 0) {
				return;
			}
			const moved = arrayMove(rows, fromIndex, toIndex);
			ordered = moved
				.filter((row) => {
					const rowParent =
						row.category.id === dragged.id
							? parentId
							: normalizeParentId(row.category, sourceItems);
					return rowParent === parentId;
				})
				.map((row) => row.category);
			if (!ordered.some((category) => category.id === dragged.id)) {
				ordered = [...siblingsOf(typeItems, parentId, dragged.id), dragged];
			}
		}

		if (
			parentId === dragged.id ||
			(parentId !== null && isDescendant(dragged.id, parentId)) ||
			(parentId !== null && sourceItems.find((item) => item.id === parentId)?.isDefault)
		) {
			return;
		}

		commitDraft(applySiblingOrder(sourceItems, dragged.id, parentId, ordered));
		if (parentId !== null) {
			setExpandedIds((current) => new Set(current).add(parentId));
		}
	}

	function hasVisibleChildren(categoryId: number): boolean {
		if (sourceItems.find((item) => item.id === categoryId)?.isDefault) {
			return false;
		}
		return filterResult.isSearching
			? categories.some(
					(row) =>
						normalizeParentId(row.category, sourceItems) === categoryId &&
						filterResult.includedIds.has(String(row.category.id)),
				)
			: parentIds.has(categoryId);
	}

	function isExpanded(categoryId: number): boolean {
		return filterResult.isSearching
			? filterResult.autoExpandedIds.has(String(categoryId))
			: expandedIds.has(categoryId);
	}

	if (isLoading) {
		return <Loader size="sm" />;
	}

	const list = (
		<Stack gap={2} {...props}>
			{canSortAlphabetically && !filterResult.isSearching ? (
				<Group justify="flex-end">
					<Button
						size="compact-xs"
						variant="subtle"
						leftSection={<TbSortAscending size={14} />}
						onClick={handleSortAlphabetically}
					>
						По алфавиту
					</Button>
				</Group>
			) : null}
			{filterResult.isSearching && visible.length === 0 ? (
				<Text size="sm" c="dimmed">
					Ничего не найдено
				</Text>
			) : null}
			{defaultRows.map(({ category, depth }) => (
				<CategoryRowView
					key={category.id}
					category={category}
					depth={depth}
					hasChildren={false}
					expanded={false}
					canDrag={false}
					onToggle={toggleExpanded}
				/>
			))}
			{showRootDrop ? <RootDropZone /> : null}
			<SortableContext
				items={sortableRows.map((row) => row.category.id)}
				strategy={verticalListSortingStrategy}
			>
				{sortableRows.map(({ category, depth }) => {
					const position = siblingIndex(category);
					return (
						<SortableCategoryRow
							key={category.id}
							category={category}
							depth={
								category.id === activeId && projection ? projection.depth : depth
							}
							hasChildren={hasVisibleChildren(category.id)}
							expanded={isExpanded(category.id)}
							onToggle={toggleExpanded}
							onMove={handleMove}
							canDrag={dndEnabled && canReorderCategory(category)}
							canMoveUp={position.index > 0}
							canMoveDown={position.index >= 0 && position.index < position.total - 1}
						/>
					);
				})}
			</SortableContext>
		</Stack>
	);

	return (
		<DndContext
			sensors={sensors}
			collisionDetection={collisionDetection}
			onDragStart={handleDragStart}
			onDragMove={handleDragMove}
			onDragOver={handleDragOver}
			onDragEnd={handleDragEnd}
			onDragCancel={resetDrag}
		>
			{list}
			<DragOverlay>
				{activeRow ? (
					<CategoryRowView
						category={activeRow.category}
						depth={projection?.depth ?? activeRow.depth}
						hasChildren={hasVisibleChildren(activeRow.category.id)}
						expanded={isExpanded(activeRow.category.id)}
						canDrag
						isOverlay
						onToggle={() => undefined}
					/>
				) : null}
			</DragOverlay>
		</DndContext>
	);
}
