import { Stack } from 'expo-router';

export default function FactoryLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="manufacturing/[manufacturingId]" />
      <Stack.Screen name="products/[productId]" />
    </Stack>
  );
}
