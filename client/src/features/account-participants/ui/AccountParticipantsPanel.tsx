import {
	useAccountAddUser,
	useAccountRemoveUser,
} from '@/entities/account';
import { useStoreUserProfile } from '@/entities/user';
import type { IAccountParticipant } from '@/entities/account';
import {
	ActionIcon,
	Button,
	Group,
	Stack,
	Text,
	TextInput,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { TbTrash } from 'react-icons/tb';

interface AccountParticipantsPanelProps {
	accountId: number;
	participants: IAccountParticipant[];
	isMaster?: boolean;
}

function formatParticipantLabel(participant: IAccountParticipant): string {
	const name = participant.name?.trim() || participant.login || 'Пользователь';
	const email = participant.email?.trim();
	return email ? `${name} (${email})` : name;
}

export function AccountParticipantsPanel({
	accountId,
	participants,
	isMaster = true,
}: AccountParticipantsPanelProps) {
	const { userData } = useStoreUserProfile();
	const addMutation = useAccountAddUser();
	const removeMutation = useAccountRemoveUser();

	const form = useForm({
		initialValues: { email: '' },
		validate: {
			email: (value) => {
				const trimmed = value.trim();
				if (!trimmed) return 'Введите email';
				if (!trimmed.includes('@')) return 'Некорректный email';
				return null;
			},
		},
	});

	async function handleAdd(values: { email: string }) {
		await addMutation.mutateAsync({
			id: accountId,
			email: values.email.trim(),
		});
		form.reset();
	}

	async function handleRemove(userId: number) {
		await removeMutation.mutateAsync({ id: accountId, userId });
	}

	return (
		<Stack gap="md">
			<Text fw={600}>Участники счёта</Text>
			{participants.length ? (
				participants.map((participant) => (
					<Group key={participant.id} justify="space-between">
						<Text>{formatParticipantLabel(participant)}</Text>
						{isMaster ? (
							<ActionIcon
								color="red"
								variant="subtle"
								aria-label="Удалить участника"
								onClick={() => handleRemove(participant.id)}
								loading={removeMutation.isPending}
							>
								<TbTrash />
							</ActionIcon>
						) : null}
					</Group>
				))
			) : (
				<Text c="dimmed" size="sm">
					Участников пока нет
				</Text>
			)}
			{isMaster ? (
			<form onSubmit={form.onSubmit(handleAdd)}>
				<Group align="flex-end">
					<TextInput
						label="Добавить по email"
						placeholder="user@example.com"
						style={{ flex: 1 }}
						{...form.getInputProps('email')}
					/>
					<Button type="submit" loading={addMutation.isPending}>
						Добавить
					</Button>
				</Group>
			</form>
			) : userData?.id ? (
				<Button
					color="red"
					variant="light"
					onClick={() => handleRemove(userData.id)}
					loading={removeMutation.isPending}
				>
					Покинуть счёт
				</Button>
			) : null}
		</Stack>
	);
}
