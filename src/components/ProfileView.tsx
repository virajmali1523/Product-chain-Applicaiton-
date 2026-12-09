import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Redirect, router } from 'expo-router';
import {
  AlertTriangle,
  KeyRound,
  Leaf,
  LogOut,
  Mail,
  Save,
  ShieldCheck,
  X,
} from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { z } from 'zod';

import { authApi, getApiErrorMessage, profileApi } from '@/api';
import type { Role } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { DetailHeader } from '@/components/DetailHeader';
import { AppKeyboardAwareScrollView } from '@/components/KeyboardShell';
import { ToastViewport, useToast } from '@/components/ToastProvider';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  FormField,
  ModalSafeView,
  PageHeader,
  ProfileSkeleton,
  ScreenLayout,
  StatusBadge,
} from '@/components/ui';
import { ROLE_PROFILE_FIELDS, isPhoneField } from '@/constants/profileFields';
import { formatStatusLabel } from '@/constants/status';
import { Palette, Radii } from '@/constants/theme';
import { useFocusRefetch } from '@/hooks/useFocusRefetch';
import {
  TEN_DIGIT_PHONE_REGEX,
  getInitials,
  normalizePrefillPhone,
  sanitizePhoneInput,
} from '@/utils/format';

type ProfileValues = Record<string, string>;

const changePasswordSchema = z
  .object({
    current_password: z
      .string()
      .min(1, 'Enter your current password.'),
    new_password: z
      .string()
      .min(8, 'New password must be at least 8 characters.'),
    confirm_password: z
      .string()
      .min(8, 'Confirm your new password.'),
  })
  .refine((val) => val.new_password === val.confirm_password, {
    message: 'Passwords do not match.',
    path: ['confirm_password'],
  });

type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

const resetPasswordSchema = z
  .object({
    otp: z.string().regex(/^\d{6}$/, 'Enter the 6-digit verification code.'),
    new_password: z
      .string()
      .min(8, 'New password must be at least 8 characters.'),
    confirm_password: z
      .string()
      .min(8, 'Confirm your new password.'),
  })
  .refine((val) => val.new_password === val.confirm_password, {
    message: 'Passwords do not match.',
    path: ['confirm_password'],
  });

type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

/** Account Profile view with fixed header/footer, password change modal, and sign-out guard. */
export function ProfileView({ showBack = false }: { showBack?: boolean }) {
  const { user, logout, refreshProfile } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const role: Role = user?.role ?? 'ADMIN';
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const fields = useMemo(
    () => (role === 'ADMIN' ? [] : (ROLE_PROFILE_FIELDS[role] ?? [])),
    [role],
  );

  const profileSchema = useMemo(
    () =>
      z.record(z.string(), z.string()).superRefine((values, ctx) => {
        fields.forEach(({ name, label, required }) => {
          const val = (values[name] ?? '').trim();
          if (required && !val) {
            ctx.addIssue({
              code: 'custom',
              path: [name],
              message: `${label} is required.`,
            });
          } else if (
            val &&
            isPhoneField(name) &&
            !TEN_DIGIT_PHONE_REGEX.test(val)
          ) {
            ctx.addIssue({
              code: 'custom',
              path: [name],
              message: `${label} must be exactly 10 digits.`,
            });
          }
        });
      }),
    [fields],
  );

  const query = useQuery({
    queryKey: ['profile', user?.role],
    queryFn: () => profileApi.get(role),
    enabled: Boolean(user && user.role !== 'ADMIN'),
  });
  const authProfileQuery = useQuery({
    queryKey: ['auth', 'profile'],
    queryFn: authApi.profile,
    enabled: Boolean(user && user.role !== 'ADMIN'),
  });

  useFocusRefetch(() => {
    void query.refetch();
    void authProfileQuery.refetch();
    void refreshProfile();
  }, Boolean(user && user.role !== 'ADMIN'));

  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {},
  });

  useEffect(() => {
    if (!query.data) return;
    const values: ProfileValues = {};
    fields.forEach(({ name }) => {
      const value = query.data[name];
      if (value == null) {
        values[name] = '';
      } else {
        const raw = String(value);
        values[name] = isPhoneField(name) ? normalizePrefillPhone(raw) : raw;
      }
    });
    form.reset(values);
  }, [fields, form, query.data]);

  const mutation = useMutation({
    mutationFn: (values: ProfileValues) =>
      profileApi.update(
        role,
        Object.fromEntries(
          Object.entries(values).map(([key, value]) => [key, value.trim()]),
        ),
      ),
    onSuccess: async (updatedProfile) => {
      queryClient.setQueryData(['profile', user?.role], updatedProfile);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['profile'] }),
        queryClient.invalidateQueries({ queryKey: ['auth', 'profile'] }),
        queryClient.invalidateQueries({ queryKey: ['auth', 'onboarding'] }),
        refreshProfile(),
      ]);
      if (
        updatedProfile?.verification_status === 'VERIFIED' ||
        query.data?.verification_status === 'VERIFIED'
      ) {
        notify(
          'Profile edits submitted for admin approval. Your verified account remains active.',
        );
      } else {
        notify('Profile information saved.');
      }
    },
    onError: (error) => notify(getApiErrorMessage(error), 'error'),
  });

  if (!user) {
    return <Redirect href="/(auth)/login" />;
  }

  if (user.role === 'ADMIN') {
    return <Redirect href="/admin" />;
  }

  const rawStatus = query.data?.verification_status;
  const profileStatus = typeof rawStatus === 'string' ? rawStatus : null;
  const isProfileEditPending = authProfileQuery.data
    ? Boolean(authProfileQuery.data.profile_edit)
    : Boolean(user.profile_edit);

  return (
    <>
      <ScreenLayout
        footer={
          !query.isLoading && !query.error ? (
            <Button
              fullWidth
              iconLeft={<Save color={Palette.white} size={16} />}
              loading={mutation.isPending}
              onPress={() =>
                void form.handleSubmit((values) => mutation.mutate(values))()
              }>
              {mutation.isPending ? 'Saving…' : 'Save profile'}
            </Button>
          ) : undefined
        }
        header={
          showBack ? (
            <DetailHeader
              status={profileStatus}
              subtitle={formatStatusLabel(user.role)}
              title="Account Profile"
            />
          ) : undefined
        }
        inTabs={!showBack}
        onRefresh={() => {
          void query.refetch();
          void authProfileQuery.refetch();
          void refreshProfile();
        }}
        refreshing={query.isRefetching || authProfileQuery.isRefetching}>
        <PageHeader
          description="Keep your contact and organization information current. Verification status is managed by administrators."
          eyebrow="Account settings"
          title="Account profile"
        />

        {query.isLoading && !query.data ? (
          <ProfileSkeleton />
        ) : query.error && !query.data ? (
          <EmptyState
            action={
              <Button onPress={() => void query.refetch()} variant="secondary">
                Refresh
              </Button>
            }
            badge="No data found"
            message="No business profile details are available to display right now."
            title="Profile data unavailable"
            variant="notFound"
          />
        ) : (
          <>
            <Card glass>
              <View style={styles.summaryRow}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{getInitials(user.name)}</Text>
                </View>
                <View style={styles.summaryCopy}>
                  <Text style={styles.summaryName}>{user.name}</Text>
                  <Text style={styles.summaryEmail}>{user.email}</Text>
                  <View style={styles.verifiedRow}>
                    <Leaf color={Palette.sage} size={13} />
                    <Text style={styles.verifiedText}>
                      Email:{' '}
                      {user.is_email_verified ? 'Verified' : 'Not verified'} ·{' '}
                      {formatStatusLabel(user.role)}
                    </Text>
                  </View>
                </View>
                <View style={styles.badgeStack}>
                  <StatusBadge value={profileStatus ?? 'Unknown'} />
                  {isProfileEditPending ? (
                    <StatusBadge value="Edit Pending" />
                  ) : null}
                </View>
              </View>
            </Card>

            {isProfileEditPending ? (
              <View style={styles.editWarningCard}>
                <View style={styles.editWarningHeader}>
                  <View style={styles.editWarningTitleRow}>
                    <View style={styles.editWarningIconBox}>
                      <AlertTriangle color="#B45309" size={16} />
                    </View>
                    <Text style={styles.editWarningTitle}>
                      Profile edit pending admin approval
                    </Text>
                  </View>
                  <StatusBadge value="Edit Pending" />
                </View>
                <Text style={styles.editWarningBody}>
                  Your proposed profile changes are awaiting review. Your
                  verified account stays active with your current live details
                  until an administrator approves or rejects the edit.
                </Text>
              </View>
            ) : null}

            <Card
              subtitle={
                profileStatus === 'VERIFIED'
                  ? 'Submitted edits are reviewed by Admin without blocking your active verified portal.'
                  : 'Update the editable details for your organization.'
              }
              title="Business profile">
              <View style={styles.formStack}>
                {fields.map(
                  ({ name, label, keyboardType, multiline, maxLength, placeholder, required }) => (
                    <Controller
                      control={form.control}
                      key={name}
                      name={name}
                      render={({ field: { onChange, onBlur, value } }) => (
                        <FormField
                          error={form.formState.errors[name]?.message}
                          keyboardType={keyboardType}
                          label={label}
                          maxLength={maxLength}
                          multiline={multiline}
                          onBlur={onBlur}
                          onChangeText={(text) =>
                            onChange(
                              isPhoneField(name)
                                ? sanitizePhoneInput(text)
                                : text,
                            )
                          }
                          placeholder={placeholder}
                          required={required}
                          value={value ?? ''}
                        />
                      )}
                    />
                  ),
                )}
              </View>
            </Card>

            <Card
              subtitle="Update your account password anytime or reset via email verification code."
              title="Password & security">
              <Button
                fullWidth
                iconLeft={<KeyRound color={Palette.ink} size={16} />}
                onPress={() => setShowPasswordModal(true)}
                variant="secondary">
                Change password
              </Button>
            </Card>

            <Button
              fullWidth
              iconLeft={<LogOut color={Palette.red} size={16} />}
              onPress={() => setConfirmSignOut(true)}
              variant="danger">
              Sign out
            </Button>
          </>
        )}
      </ScreenLayout>

      {showPasswordModal ? (
        <ChangePasswordModal
          email={user.email}
          onClose={() => setShowPasswordModal(false)}
        />
      ) : null}

      <ConfirmDialog
        cancelLabel="Stay signed in"
        confirmLabel="Sign out"
        message="You will need to sign in again with your email and password to access your workspace."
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

function ChangePasswordModal({
  email,
  onClose,
}: {
  email: string;
  onClose: () => void;
}) {
  const { notify } = useToast();
  const [useOtpFallback, setUseOtpFallback] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const directForm = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      current_password: '',
      new_password: '',
      confirm_password: '',
    },
  });

  const otpForm = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { otp: '', new_password: '', confirm_password: '' },
  });

  const submitDirectPassword = async (values: ChangePasswordValues) => {
    setSubmitting(true);
    try {
      const response = await authApi.changePassword({
        current_password: values.current_password,
        new_password: values.new_password,
      });
      notify(response.detail || 'Password updated successfully.');
      onClose();
    } catch (error) {
      notify(getApiErrorMessage(error), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const requestCode = async () => {
    setSendingCode(true);
    try {
      const response = await authApi.forgotPassword(email);
      setCodeSent(true);
      notify(response.detail, 'success', 'Code sent');
    } catch (error) {
      notify(getApiErrorMessage(error), 'error');
    } finally {
      setSendingCode(false);
    }
  };

  const submitNewPassword = async (values: ResetPasswordValues) => {
    setSubmitting(true);
    try {
      const response = await authApi.resetPassword({
        email,
        otp: values.otp,
        new_password: values.new_password,
      });
      notify(response.detail || 'Password updated successfully.');
      onClose();
    } catch (error) {
      notify(getApiErrorMessage(error), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      animationType="slide"
      navigationBarTranslucent
      onRequestClose={onClose}
      presentationStyle="pageSheet"
      statusBarTranslucent
      visible>
      <ModalSafeView backgroundColor={Palette.paper}>
        <View style={styles.modalHeader}>
          <View style={styles.modalCopy}>
            <Text style={styles.modalTitle}>Change password</Text>
            <Text style={styles.modalSub}>{email}</Text>
          </View>
          <Pressable
            accessibilityLabel="Close password dialog"
            onPress={onClose}
            style={styles.closeBtn}>
            <X color={Palette.ink} size={20} />
          </Pressable>
        </View>

        <AppKeyboardAwareScrollView
          bottomOffset={24}
          contentContainerStyle={styles.modalBody}
          style={styles.modalRoot}>
          {!useOtpFallback ? (
            <Card
              subtitle="Enter your current password and choose a new password (at least 8 characters)."
              title="Update account password">
              <View style={styles.formStack}>
                <Controller
                  control={directForm.control}
                  name="current_password"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormField
                      autoCapitalize="none"
                      error={
                        directForm.formState.errors.current_password?.message
                      }
                      label="Current password"
                      onBlur={onBlur}
                      onChangeText={onChange}
                      placeholder="Enter current password"
                      required
                      secureTextEntry
                      value={value}
                    />
                  )}
                />

                <Controller
                  control={directForm.control}
                  name="new_password"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormField
                      autoCapitalize="none"
                      error={directForm.formState.errors.new_password?.message}
                      label="New password"
                      onBlur={onBlur}
                      onChangeText={onChange}
                      placeholder="At least 8 characters"
                      required
                      secureTextEntry
                      value={value}
                    />
                  )}
                />

                <Controller
                  control={directForm.control}
                  name="confirm_password"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormField
                      autoCapitalize="none"
                      error={
                        directForm.formState.errors.confirm_password?.message
                      }
                      label="Confirm new password"
                      onBlur={onBlur}
                      onChangeText={onChange}
                      placeholder="Re-enter new password"
                      required
                      secureTextEntry
                      value={value}
                    />
                  )}
                />

                <Button
                  fullWidth
                  iconLeft={<ShieldCheck color={Palette.white} size={16} />}
                  loading={submitting}
                  onPress={() =>
                    void directForm.handleSubmit((vals) =>
                      submitDirectPassword(vals),
                    )()
                  }>
                  {submitting ? 'Updating…' : 'Update password'}
                </Button>

                <Button
                  fullWidth
                  onPress={() => setUseOtpFallback(true)}
                  variant="secondary">
                  Forgot current password? Reset via email code
                </Button>
              </View>
            </Card>
          ) : !codeSent ? (
            <Card
              subtitle="We will send a 6-digit verification code to your registered email before updating your password."
              title="Verify your identity">
              <View style={styles.formStack}>
                <Button
                  fullWidth
                  iconRight={<Mail color={Palette.white} size={16} />}
                  loading={sendingCode}
                  onPress={() => void requestCode()}>
                  {sendingCode ? 'Sending code…' : 'Send verification code'}
                </Button>
                <Button
                  fullWidth
                  onPress={() => setUseOtpFallback(false)}
                  variant="secondary">
                  Back to current password
                </Button>
              </View>
            </Card>
          ) : (
            <Card
              subtitle="Enter the 6-digit code from your email and choose a new password."
              title="Set new password">
              <View style={styles.formStack}>
                <Controller
                  control={otpForm.control}
                  name="otp"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormField
                      error={otpForm.formState.errors.otp?.message}
                      keyboardType="number-pad"
                      label="Verification code"
                      maxLength={6}
                      onBlur={onBlur}
                      onChangeText={(text) =>
                        onChange(text.replace(/\D/g, '').slice(0, 6))
                      }
                      placeholder="000000"
                      required
                      value={value}
                    />
                  )}
                />

                <Controller
                  control={otpForm.control}
                  name="new_password"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormField
                      autoCapitalize="none"
                      error={otpForm.formState.errors.new_password?.message}
                      label="New password"
                      onBlur={onBlur}
                      onChangeText={onChange}
                      placeholder="At least 8 characters"
                      required
                      secureTextEntry
                      value={value}
                    />
                  )}
                />

                <Controller
                  control={otpForm.control}
                  name="confirm_password"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormField
                      autoCapitalize="none"
                      error={otpForm.formState.errors.confirm_password?.message}
                      label="Confirm new password"
                      onBlur={onBlur}
                      onChangeText={onChange}
                      placeholder="Re-enter new password"
                      required
                      secureTextEntry
                      value={value}
                    />
                  )}
                />

                <Button
                  fullWidth
                  iconLeft={<ShieldCheck color={Palette.white} size={16} />}
                  loading={submitting}
                  onPress={() =>
                    void otpForm.handleSubmit((vals) => submitNewPassword(vals))()
                  }>
                  {submitting ? 'Updating…' : 'Update password'}
                </Button>
              </View>
            </Card>
          )}
        </AppKeyboardAwareScrollView>
        <ToastViewport />
      </ModalSafeView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: Radii.lg,
    backgroundColor: Palette.sageSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: Palette.forest,
    fontSize: 16,
    fontWeight: '700',
  },
  summaryCopy: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  badgeStack: {
    alignItems: 'flex-end',
    gap: 4,
    flexShrink: 0,
  },
  editWarningCard: {
    backgroundColor: '#FEF9C3',
    borderWidth: 1,
    borderColor: '#FACC15',
    borderRadius: Radii.lg,
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 8,
  },
  editWarningHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  editWarningTitleRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editWarningIconBox: {
    width: 28,
    height: 28,
    borderRadius: Radii.sm,
    backgroundColor: '#FEF08A',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  editWarningTitle: {
    flex: 1,
    color: '#92400E',
    fontSize: 13.5,
    fontWeight: '700',
  },
  editWarningBody: {
    color: '#854D0E',
    fontSize: 12.5,
    lineHeight: 18,
  },
  summaryName: {
    color: Palette.forest,
    fontSize: 15,
    fontWeight: '700',
  },
  summaryEmail: {
    color: Palette.muted,
    fontSize: 12,
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  verifiedText: {
    color: Palette.muted,
    fontSize: 11,
  },
  formStack: {
    gap: 16,
  },
  modalRoot: {
    flex: 1,
    backgroundColor: Palette.canvas,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: Palette.paper,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  modalCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  modalTitle: {
    color: Palette.forest,
    fontSize: 17,
    fontWeight: '700',
  },
  modalSub: {
    color: Palette.muted,
    fontSize: 12,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.md,
    backgroundColor: Palette.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    padding: 16,
    paddingBottom: 24,
    gap: 16,
  },
});
