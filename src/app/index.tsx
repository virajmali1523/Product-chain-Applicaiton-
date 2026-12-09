import { useQuery } from '@tanstack/react-query';
import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';

import { authApi, readWelcomeSeen } from '@/api';
import { roleHome, useAuth } from '@/auth/AuthProvider';
import { BrandSplashView } from '@/components/BrandSplashView';

export default function IndexScreen() {
  const { ready, user } = useAuth();
  const [welcomeSeen, setWelcomeSeen] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    void readWelcomeSeen().then((seen) => {
      if (active) setWelcomeSeen(seen);
    });
    return () => {
      active = false;
    };
  }, []);

  const onboardingQuery = useQuery({
    queryKey: ['auth', 'onboarding'],
    queryFn: authApi.onboarding,
    enabled: ready && Boolean(user) && user?.role !== 'ADMIN',
    retry: false,
  });

  if (
    !ready ||
    (!user && welcomeSeen === null) ||
    (user && user.role !== 'ADMIN' && onboardingQuery.isLoading)
  ) {
    return <BrandSplashView label="Restoring your MoolTrace session…" />;
  }

  if (!user) {
    return (
      <Redirect
        href={(welcomeSeen ? '/(auth)/login' : '/(auth)/welcome') as never}
      />
    );
  }

  if (user.role === 'ADMIN') {
    return <Redirect href="/admin" />;
  }

  const status = onboardingQuery.data;
  const nextStep = status?.next_step;
  if (!user.is_email_verified || nextStep === 'VERIFY_EMAIL') {
    return (
      <Redirect
        href={{
          pathname: '/(auth)/verify',
          params: { email: user.email, unverified: '1' },
        }}
      />
    );
  }
  if (nextStep === 'CREATE_PROFILE') {
    return <Redirect href="/onboarding" />;
  }
  const isExistingVerifiedAccount =
    Boolean(user.profile_edit) ||
    Boolean(status?.business_identity_approved) ||
    status?.role_profile_status === 'VERIFIED';

  if (nextStep === 'WAIT_FOR_APPROVAL' && !isExistingVerifiedAccount) {
    return <Redirect href="/pending" />;
  }

  return <Redirect href={roleHome(user.role) as never} />;
}
