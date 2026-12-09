import { Link, router, useLocalSearchParams } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { authApi, getApiErrorMessage } from '@/api';
import { AuthShell } from '@/components/AuthShell';
import { DetailHeader } from '@/components/DetailHeader';
import { useToast } from '@/components/ToastProvider';
import { Button, FormField } from '@/components/ui';
import { Palette } from '@/constants/theme';

export default function VerifyOtpScreen() {
  const { notify } = useToast();
  const params = useLocalSearchParams<{
    email?: string;
    unverified?: string;
    timedOut?: string;
  }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [otp, setOtp] = useState('');
  const [working, setWorking] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (params.timedOut === '1') {
      notify(
        'Registration took longer than expected, but your account may have been created. Enter the 6-digit code from your email or request a new one.',
        'info',
        'Verify your email',
      );
    } else if (params.unverified === '1') {
      notify(
        'Your email address is not verified yet. Enter the 6-digit code sent to your inbox or tap Resend code.',
        'info',
        'Verify your email',
      );
    }
  }, [notify, params.timedOut, params.unverified]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((val) => val - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const submit = async () => {
    if (!email.trim() || otp.length !== 6) return;
    setWorking(true);
    try {
      const response = await authApi.verifyOtp(email.trim(), otp);
      notify(response.detail, 'success', 'Email verified');
      setTimeout(() => {
        router.replace('/(auth)/login');
      }, 900);
    } catch (error) {
      notify(getApiErrorMessage(error), 'error', 'Verification failed');
    } finally {
      setWorking(false);
    }
  };

  const resend = async () => {
    if (!email.trim()) {
      notify('Enter your email address first.', 'error');
      return;
    }
    setWorking(true);
    try {
      const response = await authApi.resendOtp(email.trim());
      notify(response.detail, 'success', 'Code sent');
      setCooldown(60);
    } catch (error) {
      notify(getApiErrorMessage(error), 'error');
    } finally {
      setWorking(false);
    }
  };

  return (
    <AuthShell
      description="Enter the six-digit code sent to your email address to verify your account."
      eyebrow="Email verification"
      footer={
        <View style={styles.footer}>
          <View style={styles.resendRow}>
            <Text style={styles.footerText}>Didn&apos;t receive the code? </Text>
            <Pressable
              disabled={working || cooldown > 0}
              onPress={() => void resend()}>
              <Text
                style={[
                  styles.footerLink,
                  (working || cooldown > 0) && styles.disabledLink,
                ]}>
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
              </Text>
            </Pressable>
          </View>
          <Link asChild href="/(auth)/login">
            <Pressable>
              <Text style={styles.footerLink}>Back to sign in</Text>
            </Pressable>
          </Link>
        </View>
      }
      header={<DetailHeader title="Verify Email" />}
      stickyFooter={
        <Button
          disabled={otp.length !== 6 || !email.trim()}
          fullWidth
          iconRight={<ArrowRight color={Palette.white} size={16} />}
          loading={working}
          onPress={() => void submit()}>
          {working ? 'Verifying…' : 'Verify email'}
        </Button>
      }
      title="Check your inbox">
      <FormField
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        label="Email address"
        onChangeText={setEmail}
        placeholder="you@example.com"
        required
        value={email}
      />

      <FormField
        autoComplete="one-time-code"
        keyboardType="number-pad"
        label="6-digit verification code"
        maxLength={6}
        onChangeText={(text) => setOtp(text.replace(/\D/g, '').slice(0, 6))}
        placeholder="000000"
        required
        value={otp}
      />
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  footer: {
    alignItems: 'center',
    gap: 10,
  },
  resendRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  footerText: {
    color: Palette.muted,
    fontSize: 13,
  },
  footerLink: {
    color: Palette.forest,
    fontSize: 13,
    fontWeight: '700',
  },
  disabledLink: {
    opacity: 0.5,
  },
});
