import { Select, type SelectProps } from '@mantine/core';
import {
	AccountColorDot,
	getAccountOptionColor,
	renderAccountSelectOption,
	type AccountSelectOption,
} from '@/shared/lib/format-account-select-label';

export function AccountSelect({
	data,
	value,
	placeholder = 'Счёт',
	nothingFoundMessage = 'Счета не найдены',
	searchable = true,
	...props
}: Omit<SelectProps, 'data' | 'renderOption'> & {
	data: AccountSelectOption[];
}) {
	const selected = typeof value === 'string' ? value : null;

	return (
		<Select
			aria-label={props['aria-label'] ?? (typeof props.label === 'string' ? props.label : 'Счёт')}
			placeholder={placeholder}
			nothingFoundMessage={nothingFoundMessage}
			searchable={searchable}
			data={data}
			value={value}
			renderOption={renderAccountSelectOption}
			leftSection={
				<AccountColorDot color={getAccountOptionColor(data, selected)} />
			}
			leftSectionPointerEvents="none"
			{...props}
		/>
	);
}
