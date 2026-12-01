import { Link } from 'expo-router';
import { ArrowRight, Mail } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { authApi, getApiErrorMessage } from '@/api';
import { AuthShell } from '@/components/AuthShell';
import { DetailHeader } from '@/components/DetailHeader';
import { Button, ErrorState, FormField, InlineSuccess } from '@/components/ui';
import { Palette } from '@/constants/theme';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [sent, setSent] = useState(false);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  const submitEmail = async () => {
    if (!email.trim()) return;
    setWorking(true);
    setMessage('');
    try {
      const result = await authApi.forgotPassword(email.trim());
      setMessage(result.detail);
      setIsError(false);
      setSent(true);
    } catch (error) {
      setMessage(getApiErrorMessage(error));
      setIsError(true);
    } finally {
      setWorking(false);
    }
  };

  const submitReset = async () => {
    if (!email.trim() || otp.length !== 6 || newPassword.length < 8) return;
    setWorking(true);
    setMessage('');
    try {
      const result = await authApi.resetPassword({
        email: email.trim(),
        otp,
        new_password: newPassword,
      });
      setMessage(result.detail);
      setIsError(false);
    } catch (error) {
      setMessage(getApiErrorMessage(error));
      setIsError(true);
    } finally {
      setWorking(false);
    }
  };

  return (
    <AuthShell
      description={
        sent
          ? 'Enter the verification code sent to your email and choose a new password.'
          : 'We’ll send a reset code to your registered email address.'
      }
      eyebrow="Account recovery"
      footer={
        <View style={styles.footer}>
          <Link asChild href="/(auth)/login">
            <Pressable>
              <Text style={styles.footerLink}>Back to sign in</Text>
            </Pressable>
          </Link>
        </View>
      }
      header={<DetailHeader title="Reset Password" />}
      stickyFooter={
        !sent ? (
          <Button
            disabled={!email.trim()}
            fullWidth
            iconRight={<Mail color={Palette.white} size={16} />}
            loading={working}
            onPress={() => void submitEmail()}>
            {working ? 'Sending…' : 'Send reset code'}
          </Button>
        ) : (
          <Button
            disabled={otp.length !== 6 || newPassword.length < 8}
            fullWidth
            iconRight={<ArrowRight color={Palette.white} size={16} />}
            loading={working}
            onPress={() => void submitReset()}>
            {working ? 'Updating…' : 'Update password'}
          </Button>
        )
      }
      title={sent ? 'Set a new password' : 'Reset your password'}>
      {message ? (
        isError ? (
          <ErrorState message={message} />
        ) : (
          <InlineSuccess>{message}</InlineSuccess>
        )
      ) : null}

      {!sent ? (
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
      ) : (
        <>
          <FormField
            keyboardType="number-pad"
            label="Verification code"
            maxLength={6}
            onChangeText={(text) => setOtp(text.replace(/\D/g, '').slice(0, 6))}
            placeholder="000000"
            required
            value={otp}
          />
          <FormField
            autoCapitalize="none"
            label="New password"
            onChangeText={setNewPassword}
            placeholder="At least 8 characters"
            required
            secureTextEntry
            value={newPassword}
          />
        </>
      )}
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  footer: {
    alignItems: 'center',
  },
  footerLink: {
    color: Palette.forest,
    fontSize: 13,
    fontWeight: '700',
  },
});
