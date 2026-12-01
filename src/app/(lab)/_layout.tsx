import { Stack } from 'expo-router';

export default function LabLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="tests/[testId]" />
    </Stack>
  );
}
