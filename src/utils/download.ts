import axios from 'axios';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { NativeModules, Platform, UIManager } from 'react-native';

import { api } from '@/api';
import { API_BASE_URL } from '@/api/config';
import {
  clearDownloadDirectoryUri,
  readDownloadDirectoryUri,
  readTokens,
  writeDownloadDirectoryUri,
  writeTokens,
} from '@/api/storage';
import type { Tokens } from '@/api/types';
import {
  dismissDownloadProgressNotification,
  ensureDownloadNotificationPermission,
  showDownloadCompleteNotification,
  showDownloadProgressNotification,
} from '@/utils/downloadNotifications';

interface ExpoFileInstance {
  uri: string;
  name: string;
  type?: string | null;
  exists: boolean;
  create: (options?: { overwrite?: boolean; intermediates?: boolean }) => void;
  delete?: () => void;
  rename: (newName: string) => void;
  copy: (destination: unknown, options?: { overwrite?: boolean }) => Promise<void>;
  write?: (content: string | Uint8Array | ArrayBuffer) => Promise<void> | void;
  base64: () => Promise<string>;
  preview: (options?: { title?: string; mimeType?: string }) => Promise<void>;
}

interface ExpoDirectoryInstance {
  uri: string;
  exists: boolean;
  parentDirectory?: ExpoDirectoryInstance;
  create?: (options?: {
    overwrite?: boolean;
    intermediates?: boolean;
    idempotent?: boolean;
  }) => void;
  createFile?: (name: string, mimeType: string | null) => ExpoFileInstance;
}

interface ExpoDownloadProgress {
  bytesWritten: number | bigint;
  totalBytes: number | bigint;
}

interface ExpoFileSystemModule {
  Directory: {
    new (...uris: unknown[]): ExpoDirectoryInstance;
    pickDirectoryAsync?: (initialUri?: string) => Promise<ExpoDirectoryInstance>;
  };
  File: {
    new (...uris: unknown[]): ExpoFileInstance;
    downloadFileAsync: (
      url: string,
      destination: unknown,
      options?: {
        headers?: Record<string, string>;
        idempotent?: boolean;
        onProgress?: (data: ExpoDownloadProgress) => void;
      },
    ) => Promise<ExpoFileInstance>;
    createDownloadTask?: (
      url: string,
      destination: unknown,
      options?: {
        headers?: Record<string, string>;
        sessionType?: 'background' | 'foreground';
        onProgress?: (data: ExpoDownloadProgress) => void;
      },
    ) => {
      downloadAsync: () => Promise<ExpoFileInstance | null>;
    };
  };
  Paths: {
    cache: ExpoDirectoryInstance;
    document: ExpoDirectoryInstance;
  };
}

interface ExpoLegacyFileSystemModule {
  cacheDirectory: string | null;
  documentDirectory: string | null;
  makeDirectoryAsync?: (
    fileUri: string,
    options?: { intermediates?: boolean },
  ) => Promise<void>;
  downloadAsync: (
    uri: string,
    fileUri: string,
    options?: { headers?: Record<string, string> },
  ) => Promise<{
    uri: string;
    status: number;
    headers: Record<string, string>;
    mimeType?: string | null;
  }>;
  createDownloadResumable?: (
    uri: string,
    fileUri: string,
    options?: { headers?: Record<string, string> },
    callback?: (data: {
      totalBytesWritten: number;
      totalBytesExpectedToWrite: number;
    }) => void,
  ) => {
    downloadAsync: () => Promise<
      | {
          uri: string;
          status: number;
          headers: Record<string, string>;
          mimeType?: string | null;
        }
      | undefined
    >;
  };
  getContentUriAsync: (fileUri: string) => Promise<string>;
  StorageAccessFramework: {
    getUriForDirectoryInRoot: (folderName: string) => string;
    requestDirectoryPermissionsAsync: (
      initialFileUrl?: string | null,
    ) => Promise<{ granted: boolean; directoryUri?: string }>;
    createFileAsync: (
      parentUri: string,
      fileName: string,
      mimeType: string,
    ) => Promise<string>;
    writeAsStringAsync: (
      fileUri: string,
      contents: string,
      options?: { encoding?: 'utf8' | 'base64' },
    ) => Promise<void>;
  };
}

interface ExpoSharingModule {
  isAvailableAsync: () => Promise<boolean>;
  shareAsync: (
    url: string,
    options?: { mimeType?: string; UTI?: string; dialogTitle?: string },
  ) => Promise<void>;
}

export type PreviewKind = 'image' | 'pdf' | 'video' | 'document';

export interface PreviewAsset {
  kind: PreviewKind;
  uri: string;
  filename: string;
  mimeType: string;
  sourceUrl: string;
  externalUrl?: string;
  headers?: Record<string, string>;
  isObjectUrl?: boolean;
}

export interface DownloadResult {
  status: 'downloaded' | 'cancelled';
  filename: string;
  fileUri?: string;
}

const MIME_TO_EXT: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
  'video/x-m4v': 'm4v',
  'video/x-msvideo': 'avi',
  'text/plain': 'txt',
  'text/csv': 'csv',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
    'docx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
};

const EXT_TO_MIME: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  heif: 'image/heif',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  m4v: 'video/x-m4v',
  webm: 'video/webm',
  avi: 'video/x-msvideo',
  mkv: 'video/x-matroska',
  txt: 'text/plain',
  csv: 'text/csv',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

/** Resolve backend-relative `/media/...` or `/api/...` paths against `API_BASE_URL`. */
export function resolveRemoteFileUrl(urlOrPath: string): string {
  const trimmed = urlOrPath.trim();
  if (!trimmed) return '';
  if (
    /^https?:\/\//i.test(trimmed) ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('file://') ||
    trimmed.startsWith('content://')
  ) {
    return trimmed;
  }
  const base = API_BASE_URL.replace(/\/+$/, '');
  const path = trimmed.replace(/^\/+/, '');
  return `${base}/${path}`;
}

/** True only for authenticated API endpoints on `API_BASE_URL` (excludes AllowAny public verification routes). */
function isProtectedApiEndpoint(urlOrPath: string): boolean {
  const resolved = resolveRemoteFileUrl(urlOrPath);
  if (!resolved) return false;
  const base = API_BASE_URL.replace(/\/+$/, '');
  if (!resolved.startsWith(base)) return false;
  const relative = resolved.slice(base.length);
  return (
    relative.startsWith('/api/') && !relative.startsWith('/api/products/verify/')
  );
}

function parseDispositionFilename(header?: unknown): string | null {
  if (typeof header !== 'string' || !header) return null;
  const utf8Match = /filename\*=UTF-8''([^;\s]+)/i.exec(header);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].replace(/["']/g, ''));
    } catch {
      return utf8Match[1];
    }
  }
  const basicMatch = /filename="?([^";\n]+)"?/i.exec(header);
  return basicMatch?.[1]?.trim() || null;
}

function extractUrlExtension(urlOrPath: string): string | null {
  const clean = urlOrPath.split(/[?#]/)[0] ?? '';
  const lastSegment = clean.split('/').pop() ?? '';
  const match = /\.([a-zA-Z0-9]{2,6})$/.exec(lastSegment);
  return match ? match[1].toLowerCase() : null;
}

function extractUrlBasename(urlOrPath: string): string | null {
  const clean = urlOrPath.split(/[?#]/)[0] ?? '';
  const lastSegment = clean.split('/').pop() ?? '';
  if (!lastSegment) return null;
  try {
    return decodeURIComponent(lastSegment);
  } catch {
    return lastSegment;
  }
}

export function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export function isImageMimeOrName(mimeType?: string, filename?: string): boolean {
  if (mimeType?.toLowerCase().startsWith('image/')) return true;
  if (filename && /\.(png|jpe?g|webp|gif|bmp|heic|heif)$/i.test(filename)) {
    return true;
  }
  return false;
}

export function isVideoMimeOrName(mimeType?: string, filename?: string): boolean {
  if (mimeType?.toLowerCase().startsWith('video/')) return true;
  if (filename && /\.(mp4|mov|m4v|webm|avi|mkv|3gp)$/i.test(filename)) {
    return true;
  }
  return false;
}

export function isPdfMimeOrName(mimeType?: string, filename?: string): boolean {
  if (mimeType?.toLowerCase() === 'application/pdf') return true;
  if (filename && /\.pdf$/i.test(filename)) {
    return true;
  }
  return false;
}

/**
 * Checks whether `react-native-pdf` + `react-native-blob-util` are natively linked
 * (true in Development/Production builds; false in Expo Go and Web).
 */
export function isNativePdfViewerAvailable(): boolean {
  if (Platform.OS === 'web') return false;
  try {
    const viewConfig =
      UIManager.getViewManagerConfig?.('RNPDFPdfView') ??
      UIManager.getViewManagerConfig?.('RCTPdf');
    return Boolean(viewConfig) && Boolean(NativeModules?.ReactNativeBlobUtil);
  } catch {
    return false;
  }
}

/** Open an external HTTP/HTTPS link cleanly via `expo-web-browser`. */
export async function openExternalUrl(urlOrPath: string): Promise<void> {
  const resolved = resolveRemoteFileUrl(urlOrPath);
  if (!/^https?:\/\//i.test(resolved)) {
    throw new Error('Only HTTP/HTTPS URLs can be opened in the browser.');
  }
  await WebBrowser.openBrowserAsync(resolved);
}

function resolveFileMeta({
  urlOrPath,
  fallbackFilename,
  fallbackMimeType,
  contentTypeHeader,
  contentDispositionHeader,
}: {
  urlOrPath: string;
  fallbackFilename?: string;
  fallbackMimeType?: string;
  contentTypeHeader?: string | null;
  contentDispositionHeader?: unknown;
}): { filename: string; mimeType: string } {
  const headerMime = contentTypeHeader?.split(';')[0]?.trim().toLowerCase();
  const validHeaderMime =
    headerMime &&
    headerMime !== 'application/octet-stream' &&
    headerMime !== 'binary/octet-stream'
      ? headerMime
      : undefined;

  const urlExt = extractUrlExtension(urlOrPath);
  const guessedMime =
    validHeaderMime ||
    (urlExt ? EXT_TO_MIME[urlExt] : undefined) ||
    fallbackMimeType?.toLowerCase() ||
    'application/octet-stream';

  const headerFilename = parseDispositionFilename(contentDispositionHeader);
  const urlFilename = extractUrlBasename(urlOrPath);
  let rawName =
    headerFilename ||
    fallbackFilename ||
    urlFilename ||
    `mooltrace-file-${Date.now()}`;

  const correctExt = MIME_TO_EXT[guessedMime];
  const hasExt = /\.[a-zA-Z0-9]{2,6}$/.test(rawName);
  if (correctExt) {
    if (!hasExt) {
      rawName = `${rawName}.${correctExt}`;
    } else if (validHeaderMime) {
      rawName = rawName.replace(/\.[a-zA-Z0-9]{2,6}$/, `.${correctExt}`);
    }
  }

  return {
    filename: sanitizeFilename(rawName),
    mimeType: guessedMime,
  };
}

function splitBaseAndExt(filename: string): {
  baseName: string;
  extension: string;
} {
  const idx = filename.lastIndexOf('.');
  if (idx <= 0) {
    return { baseName: filename, extension: '' };
  }
  return {
    baseName: filename.slice(0, idx),
    extension: filename.slice(idx + 1).toLowerCase(),
  };
}

async function refreshAccessTokenForDownload(): Promise<string | null> {
  const tokens = await readTokens();
  if (!tokens?.refresh) return null;
  try {
    const { data } = await axios.post<Tokens>(
      `${API_BASE_URL}/api/auth/refresh/`,
      { refresh: tokens.refresh },
      { timeout: 30_000 },
    );
    const nextTokens: Tokens = {
      access: data.access,
      refresh: data.refresh ?? tokens.refresh,
    };
    await writeTokens(nextTokens);
    return nextTokens.access;
  } catch {
    return null;
  }
}

async function fetchWebBlob({
  urlOrPath,
  fallbackFilename,
  fallbackMimeType,
}: {
  urlOrPath: string;
  fallbackFilename?: string;
  fallbackMimeType?: string;
}): Promise<{ blob: Blob; filename: string; mimeType: string }> {
  const resolvedUrl = resolveRemoteFileUrl(urlOrPath);
  const protectedApi = isProtectedApiEndpoint(urlOrPath);

  if (protectedApi) {
    const requestTarget = /^https?:\/\//i.test(urlOrPath.trim())
      ? resolvedUrl
      : urlOrPath;
    const response = await api.get<Blob>(requestTarget, {
      responseType: 'blob',
    });
    const contentType =
      (response.headers?.['content-type'] as string | undefined) ||
      response.data.type;
    const meta = resolveFileMeta({
      urlOrPath: resolvedUrl,
      fallbackFilename,
      fallbackMimeType,
      contentTypeHeader: contentType,
      contentDispositionHeader: response.headers?.['content-disposition'],
    });
    const typedBlob =
      response.data.type === meta.mimeType
        ? response.data
        : new Blob([response.data], { type: meta.mimeType });
    return { blob: typedBlob, ...meta };
  }

  const res = await fetch(resolvedUrl);
  if (!res.ok) {
    throw new Error(`Could not load file (HTTP ${res.status}).`);
  }
  const blob = await res.blob();
  const meta = resolveFileMeta({
    urlOrPath: resolvedUrl,
    fallbackFilename,
    fallbackMimeType,
    contentTypeHeader: res.headers.get('content-type') || blob.type,
    contentDispositionHeader: res.headers.get('content-disposition'),
  });
  const typedBlob =
    blob.type === meta.mimeType
      ? blob
      : new Blob([blob], { type: meta.mimeType });
  return { blob: typedBlob, ...meta };
}

function triggerWebAnchorDownload(href: string, filename: string) {
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  anchor.rel = 'noreferrer';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
}

function toSafeNumber(value: number | bigint | null | undefined): number {
  if (typeof value === 'bigint') return Number(value);
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return 0;
}

function clearBlockingFileAtDirectoryUri(dirUri: string): void {
  const trimmedUri = dirUri.replace(/\/+$/, '');
  if (!trimmedUri || !trimmedUri.startsWith('file://')) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Directory, File } = require('expo-file-system') as ExpoFileSystemModule;
    const targetDir = new Directory(trimmedUri);
    if (!targetDir.exists) {
      const blockingFile = new File(trimmedUri);
      if (blockingFile.exists) {
        blockingFile.delete?.();
      }
    }
  } catch {
    // Ignore permission or missing-file errors during cleanup.
  }
}

async function ensureDirectoryExists(dir: ExpoDirectoryInstance): Promise<void> {
  if (dir.exists) return;

  // Clear any stale regular file blocking this directory or its parent (e.g. Expo Go @anonymous/<slug>).
  const trimmedUri = dir.uri.replace(/\/+$/, '');
  const lastSlash = trimmedUri.lastIndexOf('/');
  if (lastSlash > 'file://'.length) {
    clearBlockingFileAtDirectoryUri(trimmedUri.slice(0, lastSlash));
  }
  clearBlockingFileAtDirectoryUri(dir.uri);

  try {
    dir.create?.({ intermediates: true, idempotent: true });
  } catch {
    // Fall back to legacy recursive directory creation below.
  }
  if (dir.exists) return;
  try {
    const legacy =
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('expo-file-system/legacy') as ExpoLegacyFileSystemModule;
    await legacy.makeDirectoryAsync?.(dir.uri, { intermediates: true });
  } catch {
    // Continue and let download task/fallback attempt creation.
  }
}

async function downloadViaFetchIntoFile(
  url: string,
  destinationFile: ExpoFileInstance,
  headers?: Record<string, string>,
  onProgress?: (data: { bytesWritten: number; totalBytes: number }) => void,
): Promise<ExpoFileInstance> {
  const res = await fetch(url, headers ? { headers } : undefined);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const buffer = await res.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  destinationFile.create({ intermediates: true, overwrite: true });
  if (!destinationFile.write) {
    throw new Error('File write API is unavailable.');
  }
  await destinationFile.write(bytes);
  onProgress?.({ bytesWritten: bytes.byteLength, totalBytes: bytes.byteLength });
  return destinationFile;
}

function normalizeDirUri(uri: string): string {
  return uri.replace(/\/+$/, '');
}

function isExpoGoScopedInternalUri(uri?: string | null): boolean {
  return Boolean(uri && uri.includes('ExponentExperienceData'));
}

async function downloadFileAsyncIntoDir(
  url: string,
  dir: ExpoDirectoryInstance,
  targetFilename: string,
  headers?: Record<string, string>,
  onProgress?: (data: { bytesWritten: number; totalBytes: number }) => void,
): Promise<ExpoFileInstance> {
  // Ensure parent directories exist (critical on iOS Expo Go where @anonymous/<slug> may not exist yet).
  await ensureDirectoryExists(dir);

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { File } = require('expo-file-system') as ExpoFileSystemModule;
  const destinationFile = new File(dir, targetFilename);
  const safeProgress = onProgress
    ? (data: ExpoDownloadProgress) =>
        onProgress({
          bytesWritten: toSafeNumber(data.bytesWritten),
          totalBytes: toSafeNumber(data.totalBytes),
        })
    : undefined;
  const attemptErrors: string[] = [];

  // Prefer DownloadTask when available: natively creates intermediate parent directories before moveItem.
  if (File.createDownloadTask) {
    try {
      const task = File.createDownloadTask(url, destinationFile, {
        headers,
        sessionType: 'foreground',
        onProgress: safeProgress,
      });
      const result = await task.downloadAsync();
      if (result) return result;
    } catch (taskErr) {
      const msg = taskErr instanceof Error ? taskErr.message : String(taskErr);
      if (/400|401|403|404/.test(msg)) {
        throw taskErr;
      }
      attemptErrors.push(`createDownloadTask: ${msg}`);
    }
  }

  try {
    return await File.downloadFileAsync(url, destinationFile, {
      headers,
      idempotent: true,
      onProgress: safeProgress,
    });
  } catch (downloadErr) {
    const msg =
      downloadErr instanceof Error ? downloadErr.message : String(downloadErr);
    if (/400|401|403|404/.test(msg)) {
      throw downloadErr;
    }
    attemptErrors.push(`downloadFileAsync: ${msg}`);
    try {
      return await downloadViaFetchIntoFile(
        url,
        destinationFile,
        headers,
        onProgress,
      );
    } catch (fetchErr) {
      const fetchMsg =
        fetchErr instanceof Error ? fetchErr.message : String(fetchErr);
      attemptErrors.push(`fetchWrite: ${fetchMsg}`);
      throw fetchErr instanceof Error
        ? fetchErr
        : new Error(attemptErrors.join(' | '));
    }
  }
}

/**
 * Downloads a remote file natively via `expo-file-system` directly into a prepared
 * writable app directory (`Paths.cache` or `Paths.document`), ensuring intermediate directories exist.
 */
async function downloadNativeToCache({
  urlOrPath,
  fallbackFilename,
  fallbackMimeType,
  preferredDirUri,
  onProgress,
}: {
  urlOrPath: string;
  fallbackFilename?: string;
  fallbackMimeType?: string;
  preferredDirUri?: string;
  onProgress?: (data: { bytesWritten: number; totalBytes: number }) => void;
}): Promise<{ file: ExpoFileInstance; filename: string; mimeType: string }> {
  const resolvedUrl = resolveRemoteFileUrl(urlOrPath);
  if (!resolvedUrl) {
    throw new Error('File URL is unavailable.');
  }

  if (
    resolvedUrl.startsWith('file://') ||
    resolvedUrl.startsWith('content://')
  ) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { File } = require('expo-file-system') as ExpoFileSystemModule;
    const localFile = new File(resolvedUrl);
    const meta = resolveFileMeta({
      urlOrPath: resolvedUrl,
      fallbackFilename,
      fallbackMimeType,
      contentTypeHeader: localFile.type,
    });
    return { file: localFile, ...meta };
  }

  const { Directory, File, Paths } =
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('expo-file-system') as ExpoFileSystemModule;

  const preMeta = resolveFileMeta({
    urlOrPath: resolvedUrl,
    fallbackFilename,
    fallbackMimeType,
  });
  const uniqueTempName = `dl-${Date.now()}-${preMeta.filename}`;

  const candidateDirs: ExpoDirectoryInstance[] = [];
  const seenDirUris = new Set<string>();
  const pushCandidateDir = (dir: ExpoDirectoryInstance | null | undefined) => {
    if (!dir?.uri) return;
    const key = normalizeDirUri(dir.uri);
    if (!key || seenDirUris.has(key)) return;
    seenDirUris.add(key);
    candidateDirs.push(dir);
  };

  if (Paths.cache.exists) pushCandidateDir(Paths.cache);
  if (Paths.document.exists) pushCandidateDir(Paths.document);
  pushCandidateDir(Paths.cache);
  pushCandidateDir(Paths.document);
  if (preferredDirUri?.startsWith('file://')) {
    try {
      pushCandidateDir(new Directory(preferredDirUri));
    } catch {
      // Ignore invalid directory URI.
    }
  }

  const needsAuth = isProtectedApiEndpoint(urlOrPath);
  let headers: Record<string, string> | undefined;
  if (needsAuth) {
    const tokens = await readTokens();
    if (tokens?.access) {
      headers = { Authorization: `Bearer ${tokens.access}` };
    }
  }

  let downloaded: ExpoFileInstance | null = null;
  let lastError: unknown;
  const candidateErrors: { uri: string; error: string }[] = [];

  for (const dir of candidateDirs) {
    try {
      downloaded = await downloadFileAsyncIntoDir(
        resolvedUrl,
        dir,
        uniqueTempName,
        headers,
        onProgress,
      );
      break;
    } catch (err) {
      lastError = err;
      const errMsg = err instanceof Error ? err.message : String(err);
      candidateErrors.push({ uri: dir.uri, error: errMsg });

      if (needsAuth && /401/.test(errMsg)) {
        const freshAccess = await refreshAccessTokenForDownload();
        if (!freshAccess) {
          throw new Error(
            'Your session expired. Sign in again to access this file.',
          );
        }
        headers = { Authorization: `Bearer ${freshAccess}` };
        try {
          downloaded = await downloadFileAsyncIntoDir(
            resolvedUrl,
            dir,
            uniqueTempName,
            headers,
            onProgress,
          );
          break;
        } catch (retryErr) {
          lastError = retryErr;
          candidateErrors.push({
            uri: dir.uri,
            error: retryErr instanceof Error ? retryErr.message : String(retryErr),
          });
        }
      } else if (needsAuth && /400|403/.test(errMsg)) {
        try {
          downloaded = await downloadFileAsyncIntoDir(
            resolvedUrl,
            dir,
            uniqueTempName,
            undefined,
            onProgress,
          );
          break;
        } catch (retryErr) {
          lastError = retryErr;
          candidateErrors.push({
            uri: dir.uri,
            error: retryErr instanceof Error ? retryErr.message : String(retryErr),
          });
        }
      } else if (!needsAuth && /401/.test(errMsg)) {
        const tokens = await readTokens();
        if (tokens?.access) {
          try {
            downloaded = await downloadFileAsyncIntoDir(
              resolvedUrl,
              dir,
              uniqueTempName,
              {
                Authorization: `Bearer ${tokens.access}`,
              },
              onProgress,
            );
            break;
          } catch (retryErr) {
            lastError = retryErr;
            candidateErrors.push({
              uri: dir.uri,
              error: retryErr instanceof Error ? retryErr.message : String(retryErr),
            });
          }
        }
      } else if (/404/.test(errMsg)) {
        throw new Error('This file is not available on the server.');
      } else if (/403/.test(errMsg)) {
        throw new Error('You do not have permission to access this file.');
      }
    }
  }

  if (!downloaded) {
    const legacy =
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('expo-file-system/legacy') as ExpoLegacyFileSystemModule;
    const legacyBaseUris: string[] = [];
    for (const rawBase of [
      legacy.cacheDirectory,
      legacy.documentDirectory,
      preferredDirUri?.startsWith('file://') ? preferredDirUri : null,
    ]) {
      if (!rawBase) continue;
      const norm = normalizeDirUri(rawBase);
      if (!legacyBaseUris.some((existing) => normalizeDirUri(existing) === norm)) {
        legacyBaseUris.push(rawBase);
      }
    }

    for (const baseUri of legacyBaseUris) {
      try {
        try {
          await legacy.makeDirectoryAsync?.(baseUri, { intermediates: true });
        } catch {
          // Directory may already exist or fail on parent; let download attempt determine final outcome.
        }
        const uniqueName = `${Date.now()}-${preMeta.filename}`;
        const destUri = `${normalizeDirUri(baseUri)}/${uniqueName}`;
        const legacyRes = legacy.createDownloadResumable
          ? await legacy
              .createDownloadResumable(
                resolvedUrl,
                destUri,
                headers ? { headers } : undefined,
                onProgress
                  ? (p) =>
                      onProgress({
                        bytesWritten: toSafeNumber(p.totalBytesWritten),
                        totalBytes: toSafeNumber(p.totalBytesExpectedToWrite),
                      })
                  : undefined,
              )
              .downloadAsync()
          : await legacy.downloadAsync(
              resolvedUrl,
              destUri,
              headers ? { headers } : undefined,
            );
        if (legacyRes && legacyRes.status >= 200 && legacyRes.status < 300) {
          const legacyFile = new File(legacyRes.uri);
          const legacyMeta = resolveFileMeta({
            urlOrPath: resolvedUrl,
            fallbackFilename: preMeta.filename,
            fallbackMimeType,
            contentTypeHeader:
              legacyRes.headers?.['content-type'] ?? legacyRes.mimeType,
            contentDispositionHeader: legacyRes.headers?.['content-disposition'],
          });
          return {
            file: legacyFile,
            filename: legacyMeta.filename,
            mimeType: legacyMeta.mimeType,
          };
        }
        if (legacyRes && legacyRes.status >= 400) {
          candidateErrors.push({
            uri: baseUri,
            error: `legacy HTTP ${legacyRes.status}`,
          });
        }
      } catch (legacyErr) {
        const legacyMsg =
          legacyErr instanceof Error ? legacyErr.message : String(legacyErr);
        candidateErrors.push({ uri: baseUri, error: legacyMsg });
        lastError = legacyErr;
      }
    }

    console.warn('[MoolTrace Native Cache Attempts Failed]', candidateErrors);
    throw lastError instanceof Error
      ? lastError
      : new Error('Unable to download this file.');
  }

  const effectiveName =
    downloaded.name === uniqueTempName ? preMeta.filename : downloaded.name;
  const serverExt = extractUrlExtension(effectiveName);
  const badName =
    !effectiveName ||
    !serverExt ||
    serverExt === 'bin' ||
    effectiveName.startsWith('downloadfile');

  const resolved = resolveFileMeta({
    urlOrPath: badName ? resolvedUrl : effectiveName,
    fallbackFilename: badName
      ? fallbackFilename || preMeta.filename
      : effectiveName || fallbackFilename || preMeta.filename,
    fallbackMimeType,
    contentTypeHeader: downloaded.type,
  });

  if (downloaded.name !== resolved.filename) {
    try {
      const existingTarget = new File(
        downloaded.uri.replace(/[^/]+$/, resolved.filename),
      );
      if (existingTarget.exists) {
        existingTarget.delete?.();
      }
    } catch {
      // Ignore cleanup error before renaming.
    }
    try {
      downloaded.rename(resolved.filename);
    } catch {
      // Keep original filename if another file with the target name already exists.
    }
  }

  return {
    file: downloaded,
    filename: downloaded.name || resolved.filename,
    mimeType: resolved.mimeType,
  };
}

function classifyPreviewKind(mimeType: string, filename: string): PreviewKind {
  if (isImageMimeOrName(mimeType, filename)) return 'image';
  if (isVideoMimeOrName(mimeType, filename)) return 'video';
  if (isPdfMimeOrName(mimeType, filename)) return 'pdf';
  return 'document';
}

/**
 * Fetches and opens any media or document for viewing:
 * - Images -> in-app `FilePreviewModal` via `expo-image`
 * - Videos -> in-app `FilePreviewModal` via `expo-video`
 * - PDFs -> in-app `FilePreviewModal` via `react-native-pdf` (native dev/prod builds) or `<iframe>` (Web),
 *   with `expo-file-system` / `expo-web-browser` / `expo-sharing` fallback in Expo Go.
 * - Other documents (DOC, XLS, etc.) -> native viewer / `expo-sharing` / Web `FilePreviewModal`.
 */
export async function viewRemoteFile({
  urlOrPath,
  filename,
  mimeType,
}: {
  urlOrPath: string;
  filename?: string;
  mimeType?: string;
}): Promise<{ openedExternally: boolean; previewAsset?: PreviewAsset }> {
  const resolvedUrl = resolveRemoteFileUrl(urlOrPath);
  if (!resolvedUrl) {
    throw new Error('File location is unavailable.');
  }

  const protectedApi = isProtectedApiEndpoint(urlOrPath);
  const obviousImage = isImageMimeOrName(mimeType, filename || resolvedUrl);
  const obviousVideo = isVideoMimeOrName(mimeType, filename || resolvedUrl);
  const publicExternalUrl =
    !protectedApi && /^https?:\/\//i.test(resolvedUrl) ? resolvedUrl : undefined;

  if (!protectedApi && (obviousImage || obviousVideo)) {
    const meta = resolveFileMeta({
      urlOrPath: resolvedUrl,
      fallbackFilename: filename,
      fallbackMimeType: mimeType,
    });
    return {
      openedExternally: false,
      previewAsset: {
        kind: obviousImage ? 'image' : 'video',
        uri: resolvedUrl,
        filename: meta.filename,
        mimeType: meta.mimeType,
        sourceUrl: urlOrPath,
        externalUrl: publicExternalUrl,
      },
    };
  }

  if (Platform.OS === 'web') {
    if (!protectedApi) {
      const meta = resolveFileMeta({
        urlOrPath: resolvedUrl,
        fallbackFilename: filename,
        fallbackMimeType: mimeType,
      });
      return {
        openedExternally: false,
        previewAsset: {
          kind: classifyPreviewKind(meta.mimeType, meta.filename),
          uri: resolvedUrl,
          filename: meta.filename,
          mimeType: meta.mimeType,
          sourceUrl: urlOrPath,
          externalUrl: publicExternalUrl,
        },
      };
    }

    const fetched = await fetchWebBlob({
      urlOrPath,
      fallbackFilename: filename,
      fallbackMimeType: mimeType,
    });
    const objectUrl = URL.createObjectURL(fetched.blob);
    return {
      openedExternally: false,
      previewAsset: {
        kind: classifyPreviewKind(fetched.mimeType, fetched.filename),
        uri: objectUrl,
        filename: fetched.filename,
        mimeType: fetched.mimeType,
        sourceUrl: urlOrPath,
        isObjectUrl: true,
      },
    };
  }

  // Native iOS / Android:
  const savedDirUri = await readDownloadDirectoryUri();
  const savedNativeDir =
    savedDirUri?.startsWith('file://') && !isExpoGoScopedInternalUri(savedDirUri)
      ? savedDirUri
      : undefined;

  let cached: { file: ExpoFileInstance; filename: string; mimeType: string } | null =
    null;
  let cacheError: unknown;
  try {
    cached = await downloadNativeToCache({
      urlOrPath,
      fallbackFilename: filename,
      fallbackMimeType: mimeType,
      preferredDirUri: savedNativeDir,
    });
  } catch (err) {
    cacheError = err;
    console.warn('[MoolTrace Preview Cache Error]', resolvedUrl, err);
  }

  const tokens = protectedApi ? await readTokens() : null;
  const authHeaders = tokens?.access
    ? { Authorization: `Bearer ${tokens.access}` }
    : undefined;

  if (!cached) {
    const meta = resolveFileMeta({
      urlOrPath: resolvedUrl,
      fallbackFilename: filename,
      fallbackMimeType: mimeType,
    });
    if (obviousImage || obviousVideo) {
      return {
        openedExternally: false,
        previewAsset: {
          kind: obviousImage ? 'image' : 'video',
          uri: resolvedUrl,
          filename: meta.filename,
          mimeType: meta.mimeType,
          sourceUrl: urlOrPath,
          externalUrl: publicExternalUrl,
          headers: authHeaders,
        },
      };
    }
    if (isPdfMimeOrName(meta.mimeType, meta.filename) && isNativePdfViewerAvailable()) {
      return {
        openedExternally: false,
        previewAsset: {
          kind: 'pdf',
          uri: resolvedUrl,
          filename: meta.filename,
          mimeType: meta.mimeType,
          sourceUrl: urlOrPath,
          externalUrl: publicExternalUrl,
          headers: authHeaders,
        },
      };
    }
    if (publicExternalUrl) {
      await WebBrowser.openBrowserAsync(publicExternalUrl);
      return { openedExternally: true };
    }

    // On iOS Expo Go, if internal @anonymous cache/document storage failed (or a previous saved bookmark expired),
    // prompt for a writable device folder once so protected PDFs/docs can be cached and opened via QuickLook/Share.
    if (Platform.OS === 'ios') {
      const { Directory } =
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        require('expo-file-system') as ExpoFileSystemModule;
      if (Directory.pickDirectoryAsync) {
        await clearDownloadDirectoryUri();
        try {
          const picked = await Directory.pickDirectoryAsync();
          if (!picked?.uri) {
            return { openedExternally: false };
          }
          await writeDownloadDirectoryUri(picked.uri);
          cached = await downloadNativeToCache({
            urlOrPath,
            fallbackFilename: filename,
            fallbackMimeType: mimeType,
            preferredDirUri: picked.uri,
          });
        } catch (pickErr) {
          const pickMsg =
            pickErr instanceof Error ? pickErr.message : String(pickErr);
          if (/cancel/i.test(pickMsg)) {
            return { openedExternally: false };
          }
          cacheError = pickErr;
        }
      }
    }

    if (!cached) {
      throw cacheError instanceof Error
        ? cacheError
        : new Error('Unable to open this file.');
    }
  }

  const resolvedKind = classifyPreviewKind(cached.mimeType, cached.filename);

  if (resolvedKind === 'image' || resolvedKind === 'video') {
    return {
      openedExternally: false,
      previewAsset: {
        kind: resolvedKind,
        uri: cached.file.uri,
        filename: cached.filename,
        mimeType: cached.mimeType,
        sourceUrl: urlOrPath,
        externalUrl: publicExternalUrl,
      },
    };
  }

  if (resolvedKind === 'pdf' && isNativePdfViewerAvailable()) {
    return {
      openedExternally: false,
      previewAsset: {
        kind: 'pdf',
        uri: cached.file.uri,
        filename: cached.filename,
        mimeType: cached.mimeType,
        sourceUrl: urlOrPath,
        externalUrl: publicExternalUrl,
      },
    };
  }

  // Try native QuickLook (iOS) / ACTION_VIEW (Android) for PDFs (in Expo Go) and DOC/XLS/other files.
  try {
    await cached.file.preview({
      title: cached.filename,
      mimeType: cached.mimeType,
    });
    return { openedExternally: true };
  } catch {
    // Continue through Android content://, WebBrowser, and expo-sharing fallbacks below.
  }

  if (Platform.OS === 'android') {
    try {
      const { getContentUriAsync } =
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        require('expo-file-system/legacy') as ExpoLegacyFileSystemModule;
      const contentUri = await getContentUriAsync(cached.file.uri);
      await Linking.openURL(contentUri);
      return { openedExternally: true };
    } catch {
      // Fallback below.
    }
  }

  if (publicExternalUrl) {
    try {
      await WebBrowser.openBrowserAsync(publicExternalUrl);
      return { openedExternally: true };
    } catch {
      // Fallback to share sheet below.
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Sharing = require('expo-sharing') as ExpoSharingModule;
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(cached.file.uri, {
      mimeType: cached.mimeType,
      dialogTitle: `Open ${cached.filename}`,
    });
    return { openedExternally: true };
  }

  throw new Error('No preview viewer is available for this file type.');
}

async function requestAndroidSafFolderUri(): Promise<string | null> {
  const { StorageAccessFramework } =
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('expo-file-system/legacy') as ExpoLegacyFileSystemModule;
  let perm: { granted: boolean; directoryUri?: string };
  try {
    const initialUri =
      StorageAccessFramework.getUriForDirectoryInRoot('Download');
    perm =
      await StorageAccessFramework.requestDirectoryPermissionsAsync(initialUri);
  } catch {
    perm = await StorageAccessFramework.requestDirectoryPermissionsAsync();
  }
  if (!perm.granted || !perm.directoryUri) {
    return null;
  }
  await writeDownloadDirectoryUri(perm.directoryUri);
  return perm.directoryUri;
}

async function requestIosFolderUri(): Promise<string | null> {
  const { Directory, Paths } =
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('expo-file-system') as ExpoFileSystemModule;
  if (Directory.pickDirectoryAsync) {
    try {
      const picked = await Directory.pickDirectoryAsync();
      if (picked?.uri) {
        await writeDownloadDirectoryUri(picked.uri);
        return picked.uri;
      }
      return null;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/cancel/i.test(msg)) {
        return null;
      }
    }
  }
  await ensureDirectoryExists(Paths.document);
  if (Paths.document.exists) {
    return Paths.document.uri;
  }
  return null;
}

async function ensureDownloadDirectoryPermission(): Promise<string | null> {
  const savedUri = await readDownloadDirectoryUri();
  if (savedUri) {
    if (Platform.OS === 'ios' && isExpoGoScopedInternalUri(savedUri)) {
      try {
        const { Directory } =
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          require('expo-file-system') as ExpoFileSystemModule;
        const savedDir = new Directory(savedUri);
        if (savedDir.exists) {
          return savedUri;
        }
      } catch {
        // Ignore stale Expo Go internal URI and re-prompt below.
      }
      await clearDownloadDirectoryUri();
    } else {
      return savedUri;
    }
  }

  if (Platform.OS === 'android') {
    return requestAndroidSafFolderUri();
  }

  if (Platform.OS === 'ios') {
    return requestIosFolderUri();
  }

  return null;
}

async function writeToAndroidSafDirectory({
  directoryUri,
  cachedFile,
  filename,
  mimeType,
}: {
  directoryUri: string;
  cachedFile: ExpoFileInstance;
  filename: string;
  mimeType: string;
}): Promise<string> {
  const { StorageAccessFramework } =
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('expo-file-system/legacy') as ExpoLegacyFileSystemModule;
  const { baseName } = splitBaseAndExt(filename);
  const safUri = await StorageAccessFramework.createFileAsync(
    directoryUri,
    baseName,
    mimeType,
  );
  const base64 = await cachedFile.base64();
  await StorageAccessFramework.writeAsStringAsync(safUri, base64, {
    encoding: 'base64',
  });
  return safUri;
}

/**
 * Downloads any document (PDF, DOC, XLS, etc.), video, certificate, or image using `expo-file-system`,
 * requests folder read/write permission on the first download, posts progress & completion notifications,
 * and stores the file in the user's chosen device folder.
 */
export async function downloadRemoteFile({
  urlOrPath,
  filename,
  mimeType,
}: {
  urlOrPath: string;
  filename?: string;
  mimeType?: string;
}): Promise<DownloadResult> {
  const resolvedUrl = resolveRemoteFileUrl(urlOrPath);
  if (!resolvedUrl) {
    throw new Error('File location is unavailable.');
  }

  if (Platform.OS === 'web') {
    try {
      const fetched = await fetchWebBlob({
        urlOrPath,
        fallbackFilename: filename,
        fallbackMimeType: mimeType,
      });
      const blobUrl = URL.createObjectURL(fetched.blob);
      triggerWebAnchorDownload(blobUrl, fetched.filename);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
      return { status: 'downloaded', filename: fetched.filename };
    } catch {
      const meta = resolveFileMeta({
        urlOrPath: resolvedUrl,
        fallbackFilename: filename,
        fallbackMimeType: mimeType,
      });
      triggerWebAnchorDownload(resolvedUrl, meta.filename);
      return { status: 'downloaded', filename: meta.filename };
    }
  }

  const initialMeta = resolveFileMeta({
    urlOrPath: resolvedUrl,
    fallbackFilename: filename,
    fallbackMimeType: mimeType,
  });

  // First-time download asks the user for read/write permission to a device folder and remembers it.
  let targetDirUri = await ensureDownloadDirectoryPermission();
  if (!targetDirUri) {
    return { status: 'cancelled', filename: initialMeta.filename };
  }

  await ensureDownloadNotificationPermission();

  const downloadId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  let lastNotifyAt = 0;
  let lastPct = -1;

  void showDownloadProgressNotification({
    downloadId,
    filename: initialMeta.filename,
    bytesWritten: 0,
    totalBytes: -1,
  });

  const handleProgress = ({
    bytesWritten: rawWritten,
    totalBytes: rawTotal,
  }: ExpoDownloadProgress) => {
    const bytesWritten = toSafeNumber(rawWritten);
    const totalBytes = toSafeNumber(rawTotal);
    const now = Date.now();
    const pct =
      totalBytes > 0
        ? Math.min(100, Math.round((bytesWritten / totalBytes) * 100))
        : -1;
    const pctJump = pct >= 0 && lastPct >= 0 ? pct - lastPct >= 5 : true;
    const isDone = pct === 100 && lastPct !== 100;
    if (!isDone && now - lastNotifyAt < 350 && !pctJump) return;
    lastNotifyAt = now;
    if (pct >= 0) lastPct = pct;

    void showDownloadProgressNotification({
      downloadId,
      filename: initialMeta.filename,
      bytesWritten,
      totalBytes,
    });
  };

  try {
    let cached: { file: ExpoFileInstance; filename: string; mimeType: string };
    try {
      cached = await downloadNativeToCache({
        urlOrPath,
        fallbackFilename: filename,
        fallbackMimeType: mimeType,
        preferredDirUri: targetDirUri,
        onProgress: handleProgress,
      });
    } catch (firstErr) {
      if (Platform.OS === 'ios') {
        const msg = firstErr instanceof Error ? firstErr.message : String(firstErr);
        if (/401|403|404|session expired/i.test(msg)) {
          throw firstErr;
        }
        await clearDownloadDirectoryUri();
        const refreshedUri = await requestIosFolderUri();
        if (!refreshedUri) {
          await dismissDownloadProgressNotification(downloadId);
          return { status: 'cancelled', filename: initialMeta.filename };
        }
        targetDirUri = refreshedUri;
        cached = await downloadNativeToCache({
          urlOrPath,
          fallbackFilename: filename,
          fallbackMimeType: mimeType,
          preferredDirUri: targetDirUri,
          onProgress: handleProgress,
        });
      } else {
        throw firstErr;
      }
    }

    const { Directory, File, Paths } =
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('expo-file-system') as ExpoFileSystemModule;

    // Keep an internal Documents copy as fallbackUri if an external provider URI cannot be opened directly.
    await ensureDirectoryExists(Paths.document);
    let fallbackDocUri = cached.file.uri;
    if (Paths.document.exists) {
      const docFile = new File(Paths.document, cached.filename);
      if (cached.file.uri === docFile.uri) {
        fallbackDocUri = docFile.uri;
      } else {
        try {
          await cached.file.copy(docFile, { overwrite: true });
          if (docFile.exists) {
            fallbackDocUri = docFile.uri;
          }
        } catch {
          // Keep cached.file.uri as fallback.
        }
      }
    }

    let storedUri = fallbackDocUri;

    if (Platform.OS === 'android') {
      try {
        storedUri = await writeToAndroidSafDirectory({
          directoryUri: targetDirUri,
          cachedFile: cached.file,
          filename: cached.filename,
          mimeType: cached.mimeType,
        });
      } catch {
        // Saved SAF folder access may have been revoked; clear and re-prompt once.
        await clearDownloadDirectoryUri();
        const refreshedUri = await requestAndroidSafFolderUri();
        if (!refreshedUri) {
          await dismissDownloadProgressNotification(downloadId);
          return { status: 'cancelled', filename: cached.filename };
        }
        targetDirUri = refreshedUri;
        storedUri = await writeToAndroidSafDirectory({
          directoryUri: targetDirUri,
          cachedFile: cached.file,
          filename: cached.filename,
          mimeType: cached.mimeType,
        });
      }
    } else if (Platform.OS === 'ios') {
      const copyToChosenDir = async (dirUri: string) => {
        const chosenDir = new Directory(dirUri);
        const destFile = new File(chosenDir, cached.filename);
        if (cached.file.uri === destFile.uri) {
          return destFile.uri;
        }
        await cached.file.copy(destFile, { overwrite: true });
        if (
          normalizeDirUri(cached.file.uri).startsWith(
            `${normalizeDirUri(dirUri)}/`,
          )
        ) {
          try {
            cached.file.delete?.();
          } catch {
            // Ignore temp cleanup failure.
          }
        }
        return destFile.uri;
      };

      try {
        storedUri = await copyToChosenDir(targetDirUri);
      } catch {
        // After a cold restart iOS may expire external folder access; re-prompt once or fall back to Documents.
        await clearDownloadDirectoryUri();
        const refreshedUri = await requestIosFolderUri();
        if (refreshedUri) {
          try {
            targetDirUri = refreshedUri;
            storedUri = await copyToChosenDir(targetDirUri);
          } catch {
            storedUri = fallbackDocUri;
          }
        } else {
          storedUri = fallbackDocUri;
        }
      }
    }

    await showDownloadCompleteNotification({
      downloadId,
      filename: cached.filename,
      mimeType: cached.mimeType,
      fileUri: storedUri,
      fallbackUri: fallbackDocUri,
    });

    return {
      status: 'downloaded',
      filename: cached.filename,
      fileUri: storedUri,
    };
  } catch (error) {
    console.error(
      '[MoolTrace Download Error]',
      { urlOrPath, resolvedUrl, filename, mimeType },
      error,
    );
    await dismissDownloadProgressNotification(downloadId);
    throw error;
  }
}

/** Backwards-compatible wrapper for authenticated binary downloads. */
export async function downloadProtectedAsset(
  apiPath: string,
  filename: string,
  mimeType: string,
): Promise<DownloadResult> {
  return downloadRemoteFile({
    urlOrPath: apiPath,
    filename,
    mimeType,
  });
}
