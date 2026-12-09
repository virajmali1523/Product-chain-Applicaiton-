import { useQuery } from '@tanstack/react-query';
import { Redirect, router } from 'expo-router';
import {
  AlertCircle,
  Clock3,
  Edit3,
  RefreshCw,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { authApi } from '@/api';
import { roleHome, useAuth } from '@/auth/AuthProvider';
import { AuthShell } from '@/components/AuthShell';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  InlineNotice,
  PendingStatusSkeleton,
  StatusBadge,
} from '@/components/ui';
import { Palette, Radii } from '@/constants/theme';
import { useFocusRefetch } from '@/hooks/useFocusRefetch';

export default function PendingApprovalScreen() {
  const { user, logout, refreshProfile } = useAuth();
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const onboardingQuery = useQuery({
    queryKey: ['auth', 'onboarding'],
    queryFn: authApi.onboarding,
    enabled: Boolean(user && user.role !== 'ADMIN'),
    retry: false,
  });

  const checkStatus = () => {
    void onboardingQuery.refetch();
    void refreshProfile();
  };

  useFocusRefetch(checkStatus, Boolean(user && user.role !== 'ADMIN'));

  const status = onboardingQuery.data;
  const isVerifiedAccount =
    status?.next_step === 'READY' ||
    Boolean(status?.business_identity_approved) ||
    status?.role_profile_status === 'VERIFIED' ||
    Boolean(user?.profile_edit);

  useEffect(() => {
    if (!user || user.role === 'ADMIN') return;
    if (!user.is_email_verified || status?.next_step === 'VERIFY_EMAIL') {
      router.replace({
        pathname: '/(auth)/verify',
        params: { email: user.email, unverified: '1' },
      });
      return;
    }
    if (status?.next_step === 'CREATE_PROFILE') {
      router.replace('/onboarding');
      return;
    }
    if (isVerifiedAccount) {
      router.replace(roleHome(user.role) as never);
    }
  }, [isVerifiedAccount, status?.next_step, user]);

  if (!user) {
    return <Redirect href="/(auth)/login" />;
  }

  if (user.role === 'ADMIN') {
    return <Redirect href="/admin" />;
  }

  const profileStatus = status?.role_profile_status ?? 'PENDING';
  const isRejected = profileStatus === 'REJECTED';
  const showInitialSkeleton = onboardingQuery.isLoading && !status;

  return (
    <>
      <AuthShell
        description={
          isRejected
            ? 'Your initial business profile submission requires corrections before your account can be activated.'
            : 'Your new account and business details are under administrator verification. Portal access unlocks once approved.'
        }
        eyebrow="Account verification"
        footer={
          <Button onPress={() => setConfirmSignOut(true)} variant="quiet">
            Sign out
          </Button>
        }
        stickyFooter={
          <View style={styles.footerActions}>
            {isRejected ? (
              <Button
                fullWidth
                iconLeft={<Edit3 color={Palette.white} size={16} />}
                onPress={() =>
                  router.push({
                    pathname: '/onboarding',
                    params: { resubmit: '1' },
                  })
                }>
                Edit & resubmit profile
              </Button>
            ) : null}
            <Button
              fullWidth
              iconLeft={<RefreshCw color={isRejected ? Palette.ink : Palette.white} size={16} />}
              loading={onboardingQuery.isRefetching}
              onPress={checkStatus}
              variant={isRejected ? 'secondary' : 'primary'}>
              {onboardingQuery.isRefetching
                ? 'Checking status…'
                : 'Check approval status'}
            </Button>
          </View>
        }
        title={
          isRejected
            ? 'Application needs updates'
            : 'Pending administrator approval'
        }>
        {showInitialSkeleton ? (
          <PendingStatusSkeleton />
        ) : onboardingQuery.error && !status ? (
          <EmptyState
            action={
              <Button onPress={checkStatus} variant="secondary">
                Refresh
              </Button>
            }
            badge="Status unavailable"
            message="Could not retrieve your verification status right now."
            title="Unable to load status"
            variant="notFound"
          />
        ) : (
          <View style={styles.stack}>
            <Card>
              <View style={styles.statusRow}>
                <View style={styles.statusLeft}>
                  <View
                    style={[
                      styles.iconWrap,
                      isRejected ? styles.iconWrapDanger : styles.iconWrapAmber,
                    ]}>
                    {isRejected ? (
                      <AlertCircle color={Palette.red} size={18} />
                    ) : (
                      <Clock3 color={Palette.amber} size={18} />
                    )}
                  </View>
                  <View style={styles.statusCopy}>
                    <Text style={styles.statusLabel}>Review status</Text>
                    <Text style={styles.statusEmail} numberOfLines={1}>
                      {user.email}
                    </Text>
                  </View>
                </View>
                <StatusBadge value={profileStatus} />
              </View>
            </Card>

            {isRejected ? (
              <View style={styles.rejectedBanner}>
                <AlertCircle color={Palette.redText} size={18} />
                <Text style={styles.rejectedText}>
                  Your business profile was not approved. Update your registration
                  details and resubmit for administrator review.
                </Text>
              </View>
            ) : (
              <InlineNotice>
                Administrators review new registrations before enabling batch,
                transfer, lab, or factory operations. Tap &ldquo;Check approval
                status&rdquo; anytime to refresh.
              </InlineNotice>
            )}
          </View>
        )}
      </AuthShell>

      <ConfirmDialog
        cancelLabel="Stay"
        confirmLabel="Sign out"
        message="You will be returned to the sign-in screen and can check approval status later."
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

const styles = StyleSheet.create({
  stack: {
    gap: 14,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  statusLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  iconWrapAmber: {
    backgroundColor: Palette.amberBg,
  },
  iconWrapDanger: {
    backgroundColor: Palette.redBg,
  },
  statusCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  statusLabel: {
    color: Palette.forest,
    fontSize: 14,
    fontWeight: '700',
  },
  statusEmail: {
    color: Palette.muted,
    fontSize: 12,
  },
  rejectedBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: Palette.redBg,
    borderWidth: 1,
    borderColor: Palette.redBorder,
    borderRadius: Radii.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  rejectedText: {
    flex: 1,
    color: Palette.redText,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500',
  },
  footerActions: {
    gap: 10,
  },
});
