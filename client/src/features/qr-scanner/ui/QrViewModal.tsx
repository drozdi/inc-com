import { Button, Group, Modal, Stack, Text } from '@mantine/core';
import { toDataURL } from 'qrcode';
import { useEffect, useState } from 'react';

interface QrViewModalProps {
	opened: boolean;
	onClose: () => void;
	payload: string | null;
}

export function QrViewModal({ opened, onClose, payload }: QrViewModalProps) {
	const [src, setSrc] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (!opened || !payload) {
			setSrc(null);
			setError(null);
			return;
		}

		let cancelled = false;
		void toDataURL(payload, {
			width: 280,
			margin: 2,
			errorCorrectionLevel: 'M',
		})
			.then((url) => {
				if (!cancelled) {
					setSrc(url);
					setError(null);
				}
			})
			.catch(() => {
				if (!cancelled) {
					setSrc(null);
					setError('Не удалось сгенерировать QR-код');
				}
			});

		return () => {
			cancelled = true;
		};
	}, [opened, payload]);

	return (
		<Modal opened={opened} onClose={onClose} title="QR-код чека" size="sm">
			<Stack align="center" gap="sm">
				{src ? (
					<img src={src} alt="QR-код чека" width={280} height={280} />
				) : (
					<Text size="sm" c="dimmed">
						{error ?? 'Генерация QR-кода…'}
					</Text>
				)}
				{payload ? (
					<Text size="xs" c="dimmed" ta="center" style={{ wordBreak: 'break-all' }}>
						{payload}
					</Text>
				) : null}
				<Group justify="flex-end" w="100%">
					<Button variant="default" onClick={onClose}>
						Закрыть
					</Button>
				</Group>
			</Stack>
		</Modal>
	);
}
