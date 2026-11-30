import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
	deleteFnsCredentials,
	applyStoredReceiptItems,
	fetchTransactionReceipt,
	previewFnsReceipt,
	requestFnsCredentials,
	requestFnsPhoneCode,
	verifyFnsPhoneCode,
	type FnsReceiptPayload,
} from './fns';

export const fnsCredentialsQueryKey = ['inccom', 'fns', 'credentials'] as const;

export function useFnsCredentialsQuery() {
	return useQuery({
		queryKey: fnsCredentialsQueryKey,
		queryFn: requestFnsCredentials,
	});
}

export function useFnsAuthRequest() {
	return useMutation({
		mutationFn: (phone: string) => requestFnsPhoneCode(phone),
	});
}

export function useFnsAuthVerify() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (data: { phone: string; code: string }) =>
			verifyFnsPhoneCode(data.phone, data.code),
		onSuccess: (data) => {
			queryClient.setQueryData(fnsCredentialsQueryKey, data);
		},
	});
}

export function useFnsReceiptPreview() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (payload: FnsReceiptPayload) => previewFnsReceipt(payload),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: ['items'] });
		},
	});
}

export function useFnsReceiptApplyStored() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (transactionId: number) => applyStoredReceiptItems(transactionId),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: ['items'] });
			void queryClient.invalidateQueries({ queryKey: ['transactions'] });
		},
	});
}

export function useFnsReceiptFetch() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({
			transactionId,
			payload,
		}: {
			transactionId: number;
			payload: FnsReceiptPayload;
		}) => fetchTransactionReceipt(transactionId, payload),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: ['items'] });
			void queryClient.invalidateQueries({ queryKey: ['transactions'] });
		},
	});
}

export function useFnsCredentialsDelete() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: () => deleteFnsCredentials(),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: fnsCredentialsQueryKey });
		},
	});
}
