import type { KeyboardTypeOptions } from 'react-native';

import type { Role } from '@/api/types';

export interface RoleProfileField {
  name: string;
  label: string;
  required: boolean;
  keyboardType?: KeyboardTypeOptions;
  multiline?: boolean;
  maxLength?: number;
  placeholder?: string;
}

/** True when a profile field represents a 10-digit phone or contact number. */
export function isPhoneField(fieldName: string): boolean {
  return fieldName === 'phone_number' || fieldName === 'contact_number';
}

export const ROLE_PROFILE_FIELDS: Record<
  Exclude<Role, 'ADMIN'>,
  RoleProfileField[]
> = {
  FARMER: [
    { name: 'farmer_name', label: 'Farmer name', required: true },
    {
      name: 'phone_number',
      label: 'Phone number',
      required: true,
      keyboardType: 'phone-pad',
      maxLength: 10,
      placeholder: '10-digit mobile number',
    },
    {
      name: 'address',
      label: 'Farm address',
      required: true,
      multiline: true,
    },
    { name: 'village', label: 'Village', required: true },
    { name: 'district', label: 'District', required: true },
    { name: 'state', label: 'State', required: true },
    {
      name: 'pincode',
      label: 'Pincode',
      required: true,
      keyboardType: 'number-pad',
    },
    {
      name: 'land_area',
      label: 'Land area (optional)',
      required: false,
      keyboardType: 'decimal-pad',
    },
    {
      name: 'land_record_reference',
      label: 'Land record reference (optional)',
      required: false,
    },
  ],
  COLLECTOR: [
    { name: 'collector_name', label: 'Collector name', required: true },
    {
      name: 'phone_number',
      label: 'Phone number',
      required: true,
      keyboardType: 'phone-pad',
      maxLength: 10,
      placeholder: '10-digit mobile number',
    },
    {
      name: 'address',
      label: 'Collection office address',
      required: true,
      multiline: true,
    },
  ],
  LAB: [
    { name: 'laboratory_name', label: 'Laboratory name', required: true },
    {
      name: 'registration_number',
      label: 'Lab registration number',
      required: true,
    },
    {
      name: 'address',
      label: 'Laboratory address',
      required: true,
      multiline: true,
    },
    {
      name: 'contact_number',
      label: 'Contact number',
      required: true,
      keyboardType: 'phone-pad',
      maxLength: 10,
      placeholder: '10-digit mobile number',
    },
  ],
  FACTORY: [
    { name: 'factory_name', label: 'Factory name', required: true },
    {
      name: 'registration_number',
      label: 'Factory registration number',
      required: true,
    },
    {
      name: 'address',
      label: 'Factory address',
      required: true,
      multiline: true,
    },
    {
      name: 'contact_number',
      label: 'Contact number',
      required: true,
      keyboardType: 'phone-pad',
      maxLength: 10,
      placeholder: '10-digit mobile number',
    },
  ],
};

export function getProfileInitialValues(
  role: Role,
  userName: string,
): Record<string, string> {
  if (role === 'ADMIN') return {};
  const fields = ROLE_PROFILE_FIELDS[role] ?? [];
  const defaults: Record<string, string> = {};
  fields.forEach(({ name }) => {
    defaults[name] = name.endsWith('_name') ? userName : '';
  });
  return defaults;
}
