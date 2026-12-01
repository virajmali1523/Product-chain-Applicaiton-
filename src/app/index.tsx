import { useQuery } from '@tanstack/react-query';
import { Redirect } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { authApi } from '@/api';
import { roleHome, useAuth } from '@/auth/AuthProvider';
import { LoadingState, ScreenContainer } from '@/components/ui';

export default function IndexScreen() {
  const { ready, user } = useAuth();

  const onboardingQuery = useQuery({
    queryKey: ['auth', 'onboarding'],
    queryFn: authApi.onboarding,
    enabled: ready && Boolean(user) && user?.role !== 'ADMIN',
    retry: false,
  });

  if (!ready || (user && user.role !== 'ADMIN' && onboardingQuery.isLoading)) {
    return (
      <ScreenContainer scroll={false}>
        <View style={styles.center}>
          <LoadingState label="Restoring your MoolTrace session…" />
        </View>
      </ScreenContainer>
    );
  }

  if (!user) {
    return <Redirect href="/(auth)/login" />;
  }

  if (user.role === 'ADMIN') {
    return <Redirect href="/admin" />;
  }

  const nextStep = onboardingQuery.data?.next_step;
  if (nextStep === 'CREATE_PROFILE') {
    return <Redirect href="/onboarding" />;
  }
  if (nextStep === 'WAIT_FOR_APPROVAL') {
    return <Redirect href="/pending" />;
  }

  return <Redirect href={roleHome(user.role) as never} />;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
