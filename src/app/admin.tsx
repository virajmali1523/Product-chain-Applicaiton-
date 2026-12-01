import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { ArrowLeft, ExternalLink, Leaf, LogOut } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { API_BASE_URL } from '@/api';
import { useAuth } from '@/auth/AuthProvider';
import { DetailHeader } from '@/components/DetailHeader';
import { Button, Card, ConfirmDialog, ScreenLayout } from '@/components/ui';
import { Palette, Radii } from '@/constants/theme';

export default function AdminEntryScreen() {
  const { user, logout } = useAuth();
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  return (
    <>
      <ScreenLayout
        header={<DetailHeader title="Administrator Access" />}>
        <View style={styles.wrap}>
          <Card glass style={styles.card}>
            <View style={styles.brandMark}>
              <Leaf color={Palette.white} size={22} />
            </View>
            <Text style={styles.eyebrow}>Administrator portal</Text>
            <Text style={styles.title}>Continue to the secure admin panel</Text>
            <Text style={styles.description}>
              Administrator sign-in uses the dedicated web administration
              panel.
              {user ? ` Currently signed in as ${user.email}.` : ''}
            </Text>

            <View style={styles.actions}>
              <Button
                fullWidth
                iconRight={<ExternalLink color={Palette.white} size={16} />}
                onPress={() =>
                  void WebBrowser.openBrowserAsync(`${API_BASE_URL}/panel/login/`)
                }>
                Open administrator login
              </Button>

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
          </Card>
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
  },
  card: {
    padding: 4,
  },
  brandMark: {
    width: 48,
    height: 48,
    borderRadius: Radii.md,
    backgroundColor: Palette.forest,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  eyebrow: {
    color: Palette.sage,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  title: {
    color: Palette.forest,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.5,
    marginBottom: 8,
  },
  description: {
    color: Palette.muted,
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 20,
  },
  actions: {
    gap: 12,
  },
});
