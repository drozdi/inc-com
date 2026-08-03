import { PersonalForm } from '@/features/lk/personal-form';
import { Template } from '@/layouts';

export function LkPage() {
	return (
		<>
			<Template.Title>Настройки пользователя</Template.Title>
			<PersonalForm />
		</>
	);
}
