import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';

import { authApi, getApiErrorMessage, profileApi } from '@/api';
import type { Role } from '@/api/types';
import { roleHome, useAuth } from '@/auth/AuthProvider';
import { AuthShell } from '@/components/AuthShell';
import { DetailHeader } from '@/components/DetailHeader';
import { useToast } from '@/components/ToastProvider';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  FormField,
  OnboardingFormSkeleton,
  ScreenLayout,
} from '@/components/ui';
import {
  ROLE_PROFILE_FIELDS,
  getProfileInitialValues,
  isPhoneField,
  type RoleProfileField,
} from '@/constants/profileFields';
import { Palette } from '@/constants/theme';
import {
  TEN_DIGIT_PHONE_REGEX,
  normalizePrefillPhone,
  sanitizePhoneInput,
} from '@/utils/format';

function buildInitialValues(
  role: Role,
  userName: string,
  existing?: Record<string, unknown> | null,
): Record<string, string> {
  const base = getProfileInitialValues(role, userName);
  if (!existing) return base;
  Object.keys(base).forEach((key) => {
    const val = existing[key];
    if (val !== undefined && val !== null) {
      const raw = String(val);
      base[key] = isPhoneField(key) ? normalizePrefillPhone(raw) : raw;
    }
  });
  return base;
}

export default function OnboardingScreen() {
  const { user, logout } = useAuth();
  const { resubmit } = useLocalSearchParams<{ resubmit?: string }>();
  const role: Role = user?.role ?? 'FARMER';
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const allRoleFields = useMemo(
    () => (role === 'ADMIN' ? [] : (ROLE_PROFILE_FIELDS[role] ?? [])),
    [role],
  );
  const roleFields = useMemo(
    () => allRoleFields.filter((field) => !isPhoneField(field.name)),
    [allRoleFields],
  );

  const onboardingQuery = useQuery({
    queryKey: ['auth', 'onboarding'],
    queryFn: authApi.onboarding,
    enabled: Boolean(user),
    retry: false,
  });

  const isRejected = onboardingQuery.data?.role_profile_status === 'REJECTED';
  const isResubmitting = resubmit === '1' || isRejected;

  const existingProfileQuery = useQuery({
    queryKey: ['profile', role, 'onboarding-prefill'],
    queryFn: () => profileApi.get(role),
    enabled: Boolean(user && role !== 'ADMIN' && isResubmitting),
    retry: false,
  });

  useEffect(() => {
    const data = onboardingQuery.data;
    const step = data?.next_step;
    const isExistingVerifiedAccount =
      Boolean(user?.profile_edit) ||
      Boolean(data?.business_identity_approved) ||
      data?.role_profile_status === 'VERIFIED';
    if (step === 'READY' || isExistingVerifiedAccount) {
      router.replace(roleHome(role) as never);
    } else if (step === 'WAIT_FOR_APPROVAL' && !isResubmitting) {
      router.replace('/pending');
    }
  }, [
    isResubmitting,
    onboardingQuery.data,
    role,
    user?.profile_edit,
  ]);

  if (!user) {
    return <Redirect href="/(auth)/login" />;
  }

  if (
    onboardingQuery.isLoading ||
    onboardingQuery.isFetching ||
    (isResubmitting &&
      (existingProfileQuery.isLoading || existingProfileQuery.isFetching))
  ) {
    return (
      <ScreenLayout header={<DetailHeader title="Business Profile Setup" />}>
        <OnboardingFormSkeleton />
      </ScreenLayout>
    );
  }

  if (onboardingQuery.error) {
    return (
      <ScreenLayout header={<DetailHeader title="Business Profile Setup" />}>
        <EmptyState
          action={
            <Button
              onPress={() => void onboardingQuery.refetch()}
              variant="secondary">
              Refresh
            </Button>
          }
          badge="No data found"
          message="Onboarding details could not be loaded right now."
          title="Setup details unavailable"
          variant="notFound"
        />
      </ScreenLayout>
    );
  }

  const prefillSource =
    existingProfileQuery.data ?? onboardingQuery.data?.role_profile ?? null;
  const formKey = `${role}-${JSON.stringify(prefillSource ?? {})}`;

  return (
    <>
      <OnboardingForm
        allRoleFields={allRoleFields}
        initialValues={buildInitialValues(role, user.name, prefillSource)}
        isResubmitting={isResubmitting}
        key={formKey}
        onRequestSignOut={() => setConfirmSignOut(true)}
        registeredPhone={user.phone_number}
        role={role}
        roleFields={roleFields}
      />

      <ConfirmDialog
        cancelLabel="Stay"
        confirmLabel="Sign out"
        message="You will be returned to the sign-in screen and can finish your business profile later."
        onCancel={() => setConfirmSignOut(false)}
        onConfirm={() => {
          setConfirmSignOut(false);
          void logout().then(() => router.replace('/(auth)/login'));
        }}
        title="Sign out of MoolTrace?"
        tone="danger"
        visible={confirmSignOut}
      />
    </>
  );
}

function OnboardingForm({
  allRoleFields,
  role,
  roleFields,
  initialValues,
  isResubmitting,
  onRequestSignOut,
  registeredPhone,
}: {
  allRoleFields: RoleProfileField[];
  role: Role;
  roleFields: RoleProfileField[];
  initialValues: Record<string, string>;
  isResubmitting: boolean;
  onRequestSignOut: () => void;
  registeredPhone?: string;
}) {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [working, setWorking] = useState(false);
  const [profileValues, setProfileValues] =
    useState<Record<string, string>>(initialValues);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const submitProfile = async () => {
    setWorking(true);
    setFieldErrors({});
    try {
      const data: Record<string, string | number | null> = {};
      const nextErrors: Record<string, string> = {};
      const cleanAccountPhone = registeredPhone
        ? normalizePrefillPhone(registeredPhone)
        : '';
      allRoleFields.forEach(({ name }) => {
        if (isPhoneField(name) && cleanAccountPhone) {
          data[name] = cleanAccountPhone;
        }
      });
      roleFields.forEach(({ name, label, required }) => {
        const value = profileValues[name]?.trim() ?? '';
        if (required && !value) {
          nextErrors[name] = `${label} is required.`;
          return;
        }
        if (value && isPhoneField(name) && !TEN_DIGIT_PHONE_REGEX.test(value)) {
          nextErrors[name] = `${label} must be exactly 10 digits.`;
          return;
        }
        if (value) {
          data[name] = value;
        }
      });
      if (Object.keys(nextErrors).length > 0) {
        setFieldErrors(nextErrors);
        const firstError = Object.values(nextErrors)[0];
        throw new Error(firstError);
      }
      await profileApi.update(role, data);
      await queryClient.invalidateQueries({ queryKey: ['auth', 'onboarding'] });
      await queryClient.invalidateQueries({ queryKey: ['profile'] });
      notify(
        isResubmitting
          ? 'Business profile updated and resubmitted for review.'
          : 'Business profile submitted for review.',
      );
      router.replace('/pending');
    } catch (error) {
      notify(getApiErrorMessage(error), 'error');
    } finally {
      setWorking(false);
    }
  };

  return (
    <AuthShell
      description="Provide your organization details. Operational features unlock after administrator verification."
      eyebrow={isResubmitting ? 'Profile update' : 'Account setup'}
      footer={
        <Button onPress={onRequestSignOut} variant="quiet">
          Sign out
        </Button>
      }
      header={
        isResubmitting ? (
          <DetailHeader
            onBack={() => router.replace('/pending')}
            title="Edit Business Profile"
          />
        ) : undefined
      }
      stickyFooter={
        <Button
          fullWidth
          iconRight={<ArrowRight color={Palette.white} size={16} />}
          loading={working}
          onPress={() => void submitProfile()}>
          {working
            ? 'Saving profile…'
            : isResubmitting
              ? 'Save & Resubmit'
              : 'Submit for review'}
        </Button>
      }
      title={
        isResubmitting
          ? 'Update your business profile'
          : 'Complete your business profile'
      }>
      {roleFields.map(
        ({ name, label, required, keyboardType, multiline, maxLength, placeholder }) => (
          <FormField
            error={fieldErrors[name]}
            key={name}
            keyboardType={keyboardType}
            label={label}
            maxLength={maxLength}
            multiline={multiline}
            onChangeText={(text) => {
              const nextValue = isPhoneField(name)
                ? sanitizePhoneInput(text)
                : text;
              setProfileValues((current) => ({ ...current, [name]: nextValue }));
              if (fieldErrors[name]) {
                setFieldErrors((current) => {
                  const copy = { ...current };
                  delete copy[name];
                  return copy;
                });
              }
            }}
            placeholder={placeholder}
            required={required}
            value={profileValues[name] ?? ''}
          />
        ),
      )}
    </AuthShell>
  );
}
