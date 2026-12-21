import { useStoreAuth } from '@/entities/user';
import { Navigate } from 'react-router-dom';

export const SignOutPage = () => {
	const storeAuth = useStoreAuth();
	storeAuth.logout();
	return <Navigate to="/" />;
};
