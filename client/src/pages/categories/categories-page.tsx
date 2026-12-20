import { CategotyAdd } from '@/features/category/add';
import { CategoryList } from '@/features/category/list';
import { CategoryCopyModal } from '@/features/category-copy';
import { Template } from '@/layouts';
import { Button, SimpleGrid, Stack, Text } from '@mantine/core';
import { useState } from 'react';
import { useParams } from 'react-router-dom';

export function CategoriesPage({ embedded = false }: { embedded?: boolean }) {
	const { id } = useParams();
	const accountId = Number(id);
	const [copyOpen, setCopyOpen] = useState(false);

	return (
		<>
			{embedded ? null : <Template.Title>Статьи</Template.Title>}
			<Stack gap="md">
				<Button variant="default" w="fit-content" onClick={() => setCopyOpen(true)}>
					Копировать на другой счёт
				</Button>
				<SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
					<Stack gap="sm">
						<Text fw={600}>Расходы</Text>
						<CategotyAdd account_id={accountId} type="expense" />
						<CategoryList account_id={accountId} type="expense" />
					</Stack>
					<Stack gap="sm">
						<Text fw={600}>Доходы</Text>
						<CategotyAdd account_id={accountId} type="income" />
						<CategoryList account_id={accountId} type="income" />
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
