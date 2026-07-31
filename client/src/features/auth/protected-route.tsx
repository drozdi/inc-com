import { useStoreAuth } from '@/entities/user';
import { api } from '@/shared/api';
import { Center, Loader } from '@mantine/core';
import { Navigate } from 'react-router-dom';

export const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
	const isAuthenticated = useStoreAuth((s) => s.isAuthenticated);
	const isLoading = useStoreAuth((s) => s.isLoading);
	const hasTokens = !!api.getRefreshToken() && !!api.getAccessToken();

	if (isLoading || (hasTokens && !isAuthenticated)) {
		return (
			<Center h="100%" mih={240}>
				<Loader size="lg" />
			</Center>
		);
	}

	if (!isAuthenticated) {
		return <Navigate to="/auth/sign-in" replace />;
	}

	return children;
};
