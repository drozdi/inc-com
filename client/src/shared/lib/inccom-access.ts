/** Roles allowed to use IncCom standalone app. */
const INCCOM_ACCESS_ROLES = [
	'ROLE_ROOT',
	'ROLE_INCCOM_ROOT',
	'ROLE_INCCOM',
] as const;

export function canAccessInccomFromRoles(roles: string[] | undefined): boolean {
	if (!roles?.length) {
		return false;
	}
	return INCCOM_ACCESS_ROLES.some((role) => roles.includes(role));
}
