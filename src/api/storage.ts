import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { Tokens } from './types';

const TOKEN_STORAGE_KEY = 'mooltrace.tokens';
const WELCOME_STORAGE_KEY = 'mooltrace.welcome_seen';

let cachedTokens: Tokens | null | undefined;
let cachedWelcomeSeen: boolean | undefined;

function parseTokens(raw: string | null): Tokens | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'access' in parsed &&
      'refresh' in parsed &&
      typeof parsed.access === 'string' &&
      typeof parsed.refresh === 'string'
    ) {
      return { access: parsed.access, refresh: parsed.refresh };
    }
  } catch {
    return null;
  }
  return null;
}

/** Read JWT tokens from SecureStore (native) or localStorage (web). */
export async function readTokens(): Promise<Tokens | null> {
  if (cachedTokens !== undefined) return cachedTokens;

  let raw: string | null = null;
  if (Platform.OS === 'web') {
    raw = typeof localStorage !== 'undefined' ? localStorage.getItem(TOKEN_STORAGE_KEY) : null;
  } else {
    try {
      raw = await SecureStore.getItemAsync(TOKEN_STORAGE_KEY);
    } catch {
      raw = null;
    }
  }

  const parsed = parseTokens(raw);
  if (raw && !parsed) {
    await clearTokens();
    return null;
  }
  cachedTokens = parsed;
  return parsed;
}

/** Persist JWT tokens securely. */
export async function writeTokens(tokens: Tokens): Promise<void> {
  cachedTokens = tokens;
  const serialized = JSON.stringify(tokens);
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(TOKEN_STORAGE_KEY, serialized);
    }
    return;
  }
  await SecureStore.setItemAsync(TOKEN_STORAGE_KEY, serialized);
}

/** Remove stored JWT tokens. */
export async function clearTokens(): Promise<void> {
  cachedTokens = null;
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
    return;
  }
  try {
    await SecureStore.deleteItemAsync(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore missing entry errors during cleanup.
  }
}

/** Check whether the user has already completed or skipped intro onboarding. */
export async function readWelcomeSeen(): Promise<boolean> {
  if (cachedWelcomeSeen !== undefined) return cachedWelcomeSeen;

  let raw: string | null = null;
  if (Platform.OS === 'web') {
    raw =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem(WELCOME_STORAGE_KEY)
        : null;
  } else {
    try {
      raw = await SecureStore.getItemAsync(WELCOME_STORAGE_KEY);
    } catch {
      raw = null;
    }
  }

  cachedWelcomeSeen = raw === '1';
  return cachedWelcomeSeen;
}

/** Persist that intro onboarding has been completed or skipped. */
export async function markWelcomeSeen(): Promise<void> {
  cachedWelcomeSeen = true;
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(WELCOME_STORAGE_KEY, '1');
    }
    return;
  }
  try {
    await SecureStore.setItemAsync(WELCOME_STORAGE_KEY, '1');
  } catch {
    // Ignore persistence failures on constrained storage.
  }
}
