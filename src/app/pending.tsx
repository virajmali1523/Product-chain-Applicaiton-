import { useQuery } from '@tanstack/react-query';
import { Redirect, router } from 'expo-router';
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Edit3,
  RefreshCw,
} from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { authApi, getApiErrorMessage } from '@/api';
import { roleHome, useAuth } from '@/auth/AuthProvider';
import { AuthShell } from '@/components/AuthShell';
import {
  Button,
  Card,
  ConfirmDialog,
  ErrorState,
  InlineNotice,
  PendingStatusSkeleton,
  StatusBadge,
} from '@/components/ui';
import { Palette, Radii } from '@/constants/theme';
import { useFocusRefetch } from '@/hooks/useFocusRefetch';

function extractRejectionReason(
  roleProfile?: Record<string, unknown> | null,
): string | null {
  if (!roleProfile) return null;
  const candidateKeys = [
    'rejection_reason',
    'review_notes',
    'admin_remarks',
    'remarks',
    'reason',
  ];
  for (const key of candidateKeys) {
    const val = roleProfile[key];
    if (typeof val === 'string' && val.trim()) {
      return val.trim();
    }
  }
  return null;
}

export default function PendingApprovalScreen() {
  const { user, logout } = useAuth();
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const statusQuery = useQuery({
    queryKey: ['auth', 'onboarding'],
    queryFn: authApi.onboarding,
    enabled: Boolean(user),
    retry: false,
  });

  useFocusRefetch(() => {
    void statusQuery.refetch();
  }, Boolean(user));

  if (!user) {
    return <Redirect href="/(auth)/login" />;
  }

  const onboarding = statusQuery.data;
  if (onboarding?.next_step === 'READY') {
    return <Redirect href={roleHome(user.role) as never} />;
  }
  if (onboarding?.next_step === 'CREATE_PROFILE') {
    return <Redirect href="/onboarding" />;
  }

  const isRejected = onboarding?.role_profile_status === 'REJECTED';
  const rejectionReason = extractRejectionReason(onboarding?.role_profile);

  return (
    <>
      <AuthShell
        description={
          isRejected
            ? 'Your business profile requires updates before verification can be approved.'
            : 'We’ll enable workspace actions once your business profile has been reviewed.'
        }
        eyebrow={isRejected ? 'Action required' : 'Verification in progress'}
        stickyFooter={
          isRejected ? (
            <Button
              fullWidth
              iconLeft={<Edit3 color={Palette.white} size={16} />}
              onPress={() =>
                router.push({
                  pathname: '/onboarding',
                  params: { resubmit: '1' },
                })
              }>
              Edit & Resubmit Profile
            </Button>
          ) : (
            <Button
              fullWidth
              iconLeft={<RefreshCw color={Palette.ink} size={15} />}
              loading={statusQuery.isRefetching}
              onPress={() => void statusQuery.refetch()}
              variant="secondary">
              Refresh status
            </Button>
          )
        }
        title={
          isRejected
            ? 'Profile updates requested'
            : 'Your account is under review'
        }>
        {statusQuery.isLoading || statusQuery.isFetching ? (
          <PendingStatusSkeleton />
        ) : (
          <>
            {statusQuery.error ? (
              <ErrorState
                message={getApiErrorMessage(statusQuery.error)}
                onRetry={() => void statusQuery.refetch()}
              />
            ) : null}

            <Card>
              <View style={styles.statusRow}>
                <View style={styles.statusLabelWrap}>
                  <BadgeCheck color={Palette.forest} size={18} />
                  <Text style={styles.statusLabel}>Business profile</Text>
                </View>
                <StatusBadge value={onboarding?.role_profile_status ?? 'PENDING'} />
              </View>
            </Card>

            {isRejected ? (
              <View style={styles.rejectedCard}>
                <View style={styles.rejectedHeader}>
                  <AlertCircle color={Palette.redText} size={18} />
                  <Text style={styles.rejectedTitle}>Reviewer Feedback</Text>
                </View>
                <Text style={styles.rejectedText}>
                  {rejectionReason ||
                    'An administrator has returned your application for review. Update your business details below and resubmit for verification.'}
                </Text>
              </View>
            ) : (
              <InlineNotice>
                Operational actions become available automatically after your
                business profile is approved.
              </InlineNotice>
            )}

            <View style={styles.secondaryActions}>
              {isRejected ? (
                <Button
                  iconLeft={<RefreshCw color={Palette.ink} size={15} />}
                  loading={statusQuery.isRefetching}
                  onPress={() => void statusQuery.refetch()}
                  style={styles.refreshBtn}
                  variant="secondary">
                  Refresh
                </Button>
              ) : null}
              <Button
                iconLeft={<ArrowLeft color={Palette.muted} size={15} />}
                onPress={() => setConfirmSignOut(true)}
                style={isRejected ? styles.signOutBtn : styles.fullSignOut}
                variant="quiet">
                Sign out
              </Button>
            </View>
          </>
        )}
      </AuthShell>

      <ConfirmDialog
        cancelLabel="Stay"
        confirmLabel="Sign out"
        message="You will be signed out of this device until you sign in again."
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
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  statusLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusLabel: {
    color: Palette.forest,
    fontSize: 14,
    fontWeight: '700',
  },
  rejectedCard: {
    padding: 16,
    borderRadius: Radii.md,
    backgroundColor: '#FFF7F6',
    borderWidth: 1,
    borderColor: Palette.redBorder,
    gap: 8,
  },
  rejectedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rejectedTitle: {
    color: Palette.redText,
    fontSize: 14,
    fontWeight: '700',
  },
  rejectedText: {
    color: Palette.redText,
    fontSize: 13,
    lineHeight: 19,
  },
  secondaryActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  refreshBtn: {
    flex: 1,
  },
  signOutBtn: {
    flex: 1,
  },
  fullSignOut: {
    flex: 1,
  },
});
