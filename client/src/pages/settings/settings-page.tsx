import { PersonalForm } from '@/features/lk/personal-form';
import { Template } from '@/layouts';
import { FnsSettingsPage } from '@/pages/fns/fns-settings-page';
import { SegmentedControl, Stack } from '@mantine/core';
import { useState } from 'react';

export function SettingsPage() {
	const [section, setSection] = useState('profile');

	if (section === 'fns') {
		return (
			<Stack gap="md">
				<SegmentedControl
					value={section}
					onChange={setSection}
					data={[
						{ value: 'profile', label: 'Профиль' },
						{ value: 'fns', label: 'Проверка чеков' },
					]}
				/>
				<FnsSettingsPage />
			</Stack>
		);
	}

	return (
		<>
			<Template.Title>Настройки</Template.Title>
			<Stack gap="md" maw={720}>
				<SegmentedControl
					value={section}
					onChange={setSection}
					data={[
						{ value: 'profile', label: 'Профиль' },
						{ value: 'fns', label: 'Проверка чеков' },
					]}
				/>
				<PersonalForm />
			</Stack>
		</>
	);
}
