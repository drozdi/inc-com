import { api } from '@/shared/api';

export interface FnsCredentialsPublic {
	configured: boolean;
	phone: string | null;
}

export async function requestFnsCredentials(): Promise<FnsCredentialsPublic> {
	const res = await api.get<FnsCredentialsPublic>('/fns/credentials');
	return res.data;
}

export async function requestFnsPhoneCode(phone: string): Promise<void> {
	await api.post('/fns/auth/request', { phone });
}

export async function verifyFnsPhoneCode(
	phone: string,
	code: string,
): Promise<FnsCredentialsPublic> {
	const res = await api.post<FnsCredentialsPublic>('/fns/auth/verify', {
		phone,
		code,
	});
	return res.data;
}

export async function deleteFnsCredentials(): Promise<void> {
	await api.delete('/fns/credentials');
}

export interface FnsReceiptItem {
	itemId?: number;
	itemName?: string;
	name?: string;
	quantity: string;
	price: string;
	categoryId?: number;
	source?: 'receipt' | 'manual';
}

export interface FnsReceiptPayload {
	fn?: string | null;
	fd?: string | null;
	fp?: string | null;
	fpd?: string | null;
	amount?: string | null;
	date?: string | null;
	t?: string | null;
	n?: string | null;
	accountId?: number | null;
}

export interface FnsReceiptResult {
	check: { code: number | null; message: string | null };
	ticket: Record<string, unknown>;
	items: FnsReceiptItem[];
}

export async function previewFnsReceipt(
	payload: FnsReceiptPayload,
): Promise<FnsReceiptResult> {
	const res = await api.post<FnsReceiptResult>('/receipts/preview', payload);
	return res.data;
}

export async function applyStoredReceiptItems(
	transactionId: number,
): Promise<FnsReceiptItem[]> {
	const res = await api.post<{ items: FnsReceiptItem[] }>(
		`/transactions/${transactionId}/receipt/apply-items`,
	);
	return res.data.items ?? [];
}

export async function fetchTransactionReceipt(
	transactionId: number,
	payload: FnsReceiptPayload,
): Promise<FnsReceiptResult> {
	const res = await api.post<FnsReceiptResult>(
		`/transactions/${transactionId}/receipt/fetch`,
		payload,
	);
	return res.data;
}
