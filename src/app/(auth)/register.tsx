import { zodResolver } from '@hookform/resolvers/zod';
import { Link, router, useLocalSearchParams } from 'expo-router';
import {
  ArrowRight,
  Beaker,
  Factory,
  Sprout,
  Truck,
} from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { z } from 'zod';

import { authApi, getApiErrorMessage } from '@/api';
import { AuthShell } from '@/components/AuthShell';
import { DetailHeader } from '@/components/DetailHeader';
import { Button, ErrorState, FieldError, FormField } from '@/components/ui';
import { Palette, Radii } from '@/constants/theme';
import { TEN_DIGIT_PHONE_REGEX, sanitizePhoneInput } from '@/utils/format';

const REGISTRATION_ROLES = [
  { role: 'FARMER', label: 'Farmer', detail: 'Cultivation & harvest', icon: Sprout },
  { role: 'COLLECTOR', label: 'Collector', detail: 'Batch aggregation', icon: Truck },
  { role: 'LAB', label: 'Laboratory', detail: 'Quality testing', icon: Beaker },
  { role: 'FACTORY', label: 'Factory', detail: 'Processing & products', icon: Factory },
] as const;

const registrationSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter your full name.'),
    email: z.string().email('Enter a valid email address.'),
    phone_number: z
      .string()
      .trim()
      .regex(TEN_DIGIT_PHONE_REGEX, 'Mobile number must be exactly 10 digits.'),
    password: z.string().min(8, 'Use at least 8 characters.'),
    confirm_password: z.string().min(8, 'Confirm your password.'),
    role: z.enum(['FARMER', 'COLLECTOR', 'LAB', 'FACTORY']),
  })
  .refine((value) => value.password === value.confirm_password, {
    message: 'Passwords do not match.',
    path: ['confirm_password'],
  });

type RegistrationValues = z.infer<typeof registrationSchema>;

const VALID_ROLES = new Set<RegistrationValues['role']>([
  'FARMER',
  'COLLECTOR',
  'LAB',
  'FACTORY',
]);

export default function RegisterScreen() {
  const { role: paramRole } = useLocalSearchParams<{ role?: string }>();
  const initialRole: RegistrationValues['role'] =
    paramRole && VALID_ROLES.has(paramRole as RegistrationValues['role'])
      ? (paramRole as RegistrationValues['role'])
      : 'FARMER';

  const [errorMessage, setErrorMessage] = useState('');
  const [working, setWorking] = useState(false);

  const form = useForm<RegistrationValues>({
    resolver: zodResolver(registrationSchema),
    defaultValues: {
      name: '',
      email: '',
      phone_number: '',
      password: '',
      confirm_password: '',
      role: initialRole,
    },
  });

  const selectedRole = useWatch({ control: form.control, name: 'role' });

  const submit = async ({
    confirm_password: _confirm,
    ...values
  }: RegistrationValues) => {
    setWorking(true);
    setErrorMessage('');
    try {
      await authApi.register({
        ...values,
        email: values.email.trim().toLowerCase(),
      });
      router.replace({
        pathname: '/(auth)/verify',
        params: { email: values.email.trim().toLowerCase() },
      });
    } catch (error) {
      const code = (error as { code?: string })?.code;
      const errMsg = getApiErrorMessage(error);
      if (code === 'ECONNABORTED' || /timeout/i.test(errMsg)) {
        router.replace({
          pathname: '/(auth)/verify',
          params: {
            email: values.email.trim().toLowerCase(),
            timedOut: '1',
          },
        });
        return;
      }
      setErrorMessage(errMsg);
    } finally {
      setWorking(false);
    }
  };

  return (
    <AuthShell
      description="Create your account, verify your email, and set up your business profile."
      eyebrow="Create your account"
      footer={
        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Already registered? </Text>
          <Link asChild href="/(auth)/login">
            <Pressable>
              <Text style={styles.footerLink}>Sign in</Text>
            </Pressable>
          </Link>
        </View>
      }
      header={<DetailHeader title="Create Account" />}
      stickyFooter={
        <Button
          fullWidth
          iconRight={<ArrowRight color={Palette.white} size={16} />}
          loading={working}
          onPress={() => void form.handleSubmit(submit)()}>
          {working ? 'Creating account…' : 'Create account'}
        </Button>
      }
      title="Join the traceability network">
      {errorMessage ? <ErrorState message={errorMessage} /> : null}

      <Controller
        control={form.control}
        name="name"
        render={({ field: { onChange, onBlur, value } }) => (
          <FormField
            autoComplete="name"
            error={form.formState.errors.name?.message}
            label="Full name"
            onBlur={onBlur}
            onChangeText={onChange}
            placeholder="Your full name"
            required
            value={value}
          />
        )}
      />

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
            required
            value={value}
          />
        )}
      />

      <Controller
        control={form.control}
        name="phone_number"
        render={({ field: { onChange, onBlur, value } }) => (
          <FormField
            autoComplete="tel"
            error={form.formState.errors.phone_number?.message}
            keyboardType="phone-pad"
            label="Phone number"
            maxLength={10}
            onBlur={onBlur}
            onChangeText={(text) => onChange(sanitizePhoneInput(text))}
            placeholder="10-digit mobile number"
            required
            value={value}
          />
        )}
      />

      <View style={styles.roleSection}>
        <Text style={styles.roleHeading}>Choose your role</Text>
        <View style={styles.roleGrid}>
          {REGISTRATION_ROLES.map(({ role, label, detail, icon: Icon }) => {
            const active = selectedRole === role;
            return (
              <Pressable
                accessibilityState={{ selected: active }}
                key={role}
                onPress={() =>
                  form.setValue('role', role, { shouldValidate: true })
                }
                style={[styles.roleCard, active && styles.roleCardSelected]}>
                <Icon
                  color={active ? Palette.forest : Palette.muted}
                  size={18}
                />
                <View style={styles.roleCopy}>
                  <Text
                    style={[
                      styles.roleLabel,
                      active && styles.roleLabelSelected,
                    ]}>
                    {label}
                  </Text>
                  <Text style={styles.roleDetail} numberOfLines={2}>
                    {detail}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
        <FieldError>{form.formState.errors.role?.message}</FieldError>
      </View>

      <Controller
        control={form.control}
        name="password"
        render={({ field: { onChange, onBlur, value } }) => (
          <FormField
            autoCapitalize="none"
            error={form.formState.errors.password?.message}
            label="Password"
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
        control={form.control}
        name="confirm_password"
        render={({ field: { onChange, onBlur, value } }) => (
          <FormField
            autoCapitalize="none"
            error={form.formState.errors.confirm_password?.message}
            label="Confirm password"
            onBlur={onBlur}
            onChangeText={onChange}
            placeholder="Re-enter your password"
            required
            secureTextEntry
            value={value}
          />
        )}
      />
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  roleSection: {
    gap: 8,
  },
  roleHeading: {
    color: Palette.inkSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  roleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  roleCard: {
    width: '48.5%',
    minHeight: 72,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radii.md,
    backgroundColor: Palette.paper,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  roleCardSelected: {
    borderColor: '#76B58B',
    backgroundColor: '#F3FAF5',
  },
  roleCopy: {
    flex: 1,
    gap: 2,
  },
  roleLabel: {
    color: Palette.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  roleLabelSelected: {
    color: Palette.forest,
  },
  roleDetail: {
    color: Palette.muted,
    fontSize: 11,
    lineHeight: 14,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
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
});
