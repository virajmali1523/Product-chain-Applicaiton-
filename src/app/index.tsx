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

  const nextStep = onboardingQuery.data?.next_step;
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
  if (nextStep === 'WAIT_FOR_APPROVAL') {
    return <Redirect href="/pending" />;
  }

  return <Redirect href={roleHome(user.role) as never} />;
}
