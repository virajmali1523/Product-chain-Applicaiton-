import { zodResolver } from '@hookform/resolvers/zod';
import { Link, router } from 'expo-router';
import { ArrowRight, QrCode } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { z } from 'zod';

import { authApi, getApiErrorMessage } from '@/api';
import { roleHome, useAuth } from '@/auth/AuthProvider';
import { AuthShell } from '@/components/AuthShell';
import { useToast } from '@/components/ToastProvider';
import { Button, FormField } from '@/components/ui';
import { Palette } from '@/constants/theme';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});

type LoginValues = z.infer<typeof loginSchema>;

function routeAfterLogin(
  status: Awaited<ReturnType<typeof authApi.onboarding>>,
  user: Awaited<ReturnType<ReturnType<typeof useAuth>['login']>>,
) {
  if (status.next_step === 'CREATE_PROFILE') return '/onboarding';
  const isExistingVerifiedAccount =
    Boolean(user.profile_edit) ||
    Boolean(status.business_identity_approved) ||
    status.role_profile_status === 'VERIFIED';
  if (status.next_step === 'WAIT_FOR_APPROVAL' && !isExistingVerifiedAccount) {
    return '/pending';
  }
  return roleHome(user.role);
}

export default function LoginScreen() {
  const { login, sessionError } = useAuth();
  const { notify } = useToast();
  const [working, setWorking] = useState(false);

  useEffect(() => {
    if (sessionError) {
      notify(sessionError, 'error', 'Session ended');
    }
  }, [notify, sessionError]);

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const submit = async (values: LoginValues) => {
    setWorking(true);
    try {
      const user = await login(values.email.trim(), values.password);
      if (!user.is_email_verified) {
        router.replace({
          pathname: '/(auth)/verify',
          params: {
            email: user.email || values.email.trim().toLowerCase(),
            unverified: '1',
          },
        });
        return;
      }
      if (user.role === 'ADMIN') {
        router.replace('/admin');
        return;
      }
      const status = await authApi.onboarding();
      if (status.next_step === 'VERIFY_EMAIL') {
        router.replace({
          pathname: '/(auth)/verify',
          params: {
            email: user.email || values.email.trim().toLowerCase(),
            unverified: '1',
          },
        });
        return;
      }
      router.replace(routeAfterLogin(status, user) as never);
    } catch (error) {
      notify(getApiErrorMessage(error), 'error', 'Sign in failed');
    } finally {
      setWorking(false);
    }
  };

  return (
    <AuthShell
      description="Use your registered email and password to continue."
      eyebrow="Welcome back"
      footer={
        <>
          <Button
            iconLeft={<QrCode color={Palette.forest} size={16} />}
            onPress={() => router.push('/scan')}
            variant="secondary">
            Scan Product QR Code
          </Button>
          <View style={styles.footerLinks}>
            <Text style={styles.footerText}>New to MoolTrace? </Text>
            <Link asChild href="/(auth)/register">
              <Pressable>
                <Text style={styles.footerLink}>Create an account</Text>
              </Pressable>
            </Link>
          </View>
          <View style={styles.footerLinks}>
            <Link asChild href="/(auth)/welcome">
              <Pressable>
                <Text style={styles.tourLink}>View MoolTrace app tour</Text>
              </Pressable>
            </Link>
          </View>
        </>
      }
      title="Sign in to your workspace">

      <Controller
        control={form.control}
        name="email"
        render={({ field: { onChange, onBlur, value } }) => (
          <FormField
            autoCapitalize="none"
            autoComplete="email"
            error={form.formState.errors.email?.message}
            keyboardType="email-address"
            label="Email address"
            onBlur={onBlur}
            onChangeText={onChange}
            placeholder="you@example.com"
            value={value}
          />
        )}
      />

      <Controller
        control={form.control}
        name="password"
        render={({ field: { onChange, onBlur, value } }) => (
          <FormField
            autoCapitalize="none"
            autoComplete="password"
            error={form.formState.errors.password?.message}
            label="Password"
            onBlur={onBlur}
            onChangeText={onChange}
            placeholder="Enter your password"
            secureTextEntry
            value={value}
          />
        )}
      />

      <View style={styles.forgotRow}>
        <Link asChild href="/(auth)/forgot-password">
          <Pressable>
            <Text style={styles.inlineLink}>Forgot password?</Text>
          </Pressable>
        </Link>
      </View>

      <Button
        fullWidth
        iconRight={<ArrowRight color={Palette.white} size={16} />}
        loading={working}
        onPress={() => void form.handleSubmit(submit)()}>
        {working ? 'Signing in…' : 'Sign in'}
      </Button>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  forgotRow: {
    alignItems: 'flex-end',
    marginTop: -4,
  },
  inlineLink: {
    color: '#2F7B50',
    fontSize: 13,
    fontWeight: '700',
  },
  footerLinks: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 4,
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
  tourLink: {
    color: Palette.muted,
    fontSize: 12,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});
