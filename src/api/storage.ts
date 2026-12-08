import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { Tokens } from './types';

const TOKEN_STORAGE_KEY = 'mooltrace.tokens';
const WELCOME_STORAGE_KEY = 'mooltrace.welcome_seen';
const DOWNLOAD_DIR_STORAGE_KEY = 'mooltrace.download_directory_uri';

let cachedTokens: Tokens | null | undefined;
let cachedWelcomeSeen: boolean | undefined;
let cachedDownloadDirUri: string | null | undefined;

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

/** Read the persisted user-granted download folder URI (SAF tree URI on Android, directory URI on iOS). */
export async function readDownloadDirectoryUri(): Promise<string | null> {
  if (cachedDownloadDirUri !== undefined) return cachedDownloadDirUri;

  let raw: string | null = null;
  if (Platform.OS === 'web') {
    raw =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem(DOWNLOAD_DIR_STORAGE_KEY)
        : null;
  } else {
    try {
      raw = await SecureStore.getItemAsync(DOWNLOAD_DIR_STORAGE_KEY);
    } catch {
      raw = null;
    }
  }

  cachedDownloadDirUri = raw && raw.trim() ? raw.trim() : null;
  return cachedDownloadDirUri;
}

/** Persist the user-granted download folder URI so subsequent downloads do not re-prompt. */
export async function writeDownloadDirectoryUri(uri: string): Promise<void> {
  const trimmed = uri.trim();
  cachedDownloadDirUri = trimmed || null;
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined' && trimmed) {
      localStorage.setItem(DOWNLOAD_DIR_STORAGE_KEY, trimmed);
    }
    return;
  }
  try {
    await SecureStore.setItemAsync(DOWNLOAD_DIR_STORAGE_KEY, trimmed);
  } catch {
    // Ignore persistence failures on constrained storage.
  }
}

/** Clear the persisted download folder URI (e.g. if folder access was revoked). */
export async function clearDownloadDirectoryUri(): Promise<void> {
  cachedDownloadDirUri = null;
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(DOWNLOAD_DIR_STORAGE_KEY);
    }
    return;
  }
  try {
    await SecureStore.deleteItemAsync(DOWNLOAD_DIR_STORAGE_KEY);
  } catch {
    // Ignore missing entry errors during cleanup.
  }
}
