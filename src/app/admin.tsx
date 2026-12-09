import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import {
  ArrowLeft,
  ExternalLink,
  LogOut,
  ShieldCheck,
} from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { API_BASE_URL } from '@/api';
import { useAuth } from '@/auth/AuthProvider';
import { DetailHeader } from '@/components/DetailHeader';
import { DashboardHeroBanner } from '@/components/dashboard';
import { Button, ConfirmDialog, ScreenLayout } from '@/components/ui';
import { Palette } from '@/constants/theme';

export default function AdminEntryScreen() {
  const { user, logout } = useAuth();
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  return (
    <>
      <ScreenLayout
        header={<DetailHeader title="Administrator Access" />}>
        <View style={styles.wrap}>
          <DashboardHeroBanner
            actions={[
              {
                label: 'Open administrator panel',
                icon: <ExternalLink color={Palette.forest} size={15} />,
                onPress: () =>
                  void WebBrowser.openBrowserAsync(`${API_BASE_URL}/panel/login/`),
                variant: 'primary',
              },
            ]}
            badge="Governance & compliance"
            headline="MoolTrace Administration Console"
            metrics={[
              {
                label: 'Participants',
                value: 'KYC',
                hint: 'Approvals & edits',
              },
              {
                label: 'Quality',
                value: 'Lab QA',
                hint: 'CoA oversight',
              },
              {
                label: 'Ledger',
                value: 'Full',
                hint: 'Batch audit trail',
              },
            ]}
            rightIcon={<ShieldCheck color={Palette.white} size={18} />}
            summary={
              user
                ? `Signed in as ${user.email}. Administrator governance runs in the dedicated secure web console.`
                : 'Administrator sign-in uses the dedicated web administration panel.'
            }
          />

          <View style={styles.secondaryActions}>
            {user ? (
              <Button
                fullWidth
                iconLeft={<LogOut color={Palette.red} size={16} />}
                onPress={() => setConfirmSignOut(true)}
                variant="danger">
                Sign out
              </Button>
            ) : (
              <Button
                fullWidth
                iconLeft={<ArrowLeft color={Palette.ink} size={16} />}
                onPress={() => router.replace('/(auth)/login')}
                variant="secondary">
                Return to sign in
              </Button>
            )}
          </View>
        </View>
      </ScreenLayout>

      <ConfirmDialog
        cancelLabel="Stay"
        confirmLabel="Sign out"
        message="Sign out of this administrator session on this device?"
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
  wrap: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 14,
  },
  secondaryActions: {
    gap: 10,
  },
});
