import { CategotyAdd } from '@/features/category/add';
import { CategoryList } from '@/features/category/list';
import { CategoryCopyModal } from '@/features/category-copy';
import { Template } from '@/layouts';
import { Button, CloseButton, Group, SimpleGrid, Stack, Text, TextInput } from '@mantine/core';
import { useState } from 'react';
import { TbSearch } from 'react-icons/tb';
import { useParams } from 'react-router-dom';

export function CategoriesPage({
	embedded = false,
	accountId: propAccountId,
}: {
	embedded?: boolean;
	accountId?: number;
}) {
	const { id } = useParams();
	const accountId = propAccountId ?? Number(id);
	const [copyOpen, setCopyOpen] = useState(false);
	const [search, setSearch] = useState('');

	if (!accountId || Number.isNaN(accountId)) {
		return null;
	}

	return (
		<>
			{embedded ? null : <Template.Title>Статьи</Template.Title>}
			<Stack gap="md">
				<Group justify="space-between" align="center" wrap="wrap" gap="sm">
					<Button variant="default" w="fit-content" onClick={() => setCopyOpen(true)}>
						Копировать на другой счёт
					</Button>
					<TextInput
						placeholder="Поиск статьи по названию или ключевым словам"
						value={search}
						onChange={(event) => setSearch(event.currentTarget.value)}
						leftSection={<TbSearch size={16} />}
						rightSection={
							search ? (
								<CloseButton
									size="sm"
									aria-label="Очистить поиск"
									onClick={() => setSearch('')}
								/>
							) : null
						}
						w={{ base: '100%', sm: 360 }}
					/>
				</Group>
				<SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
					<Stack gap="sm">
						<Text fw={600}>Расходы</Text>
						<CategotyAdd account_id={accountId} type="expense" />
						<CategoryList account_id={accountId} type="expense" search={search} />
					</Stack>
					<Stack gap="sm">
						<Text fw={600}>Доходы</Text>
						<CategotyAdd account_id={accountId} type="income" />
						<CategoryList account_id={accountId} type="income" search={search} />
					</Stack>
				</SimpleGrid>
			</Stack>
			<CategoryCopyModal
				opened={copyOpen}
				onClose={() => setCopyOpen(false)}
				defaultSourceAccountId={accountId}
			/>
		</>
	);
}
