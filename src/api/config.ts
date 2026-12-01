import { Platform } from 'react-native';

/**
 * Backend API configuration.
 * Uses EXPO_PUBLIC_API_BASE_URL when configured, falling back to the deployed Render backend.
 */
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/+$/, '') ||
  'https://product-chain-backend.onrender.com';

/**
 * Public web frontend origin used when generating external consumer QR verification links.
 * Set EXPO_PUBLIC_WEB_URL (e.g. https://mooltrace.vercel.app) for native builds.
 */
export const PUBLIC_WEB_URL =
  process.env.EXPO_PUBLIC_WEB_URL?.replace(/\/+$/, '') ||
  (Platform.OS === 'web' && typeof window !== 'undefined'
    ? window.location.origin.replace(/\/+$/, '')
    : '');
