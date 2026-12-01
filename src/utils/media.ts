import type { DocumentPickerAsset } from 'expo-document-picker';
import type { ImagePickerAsset } from 'expo-image-picker';

import type { NativeUploadFile } from '@/api/types';

/** Convert an ImagePicker asset into a FormData-ready payload across native and web. */
export function imageAssetToUpload(
  asset: ImagePickerAsset,
  fallbackIndex = 0,
): NativeUploadFile | File {
  const webFile = (asset as ImagePickerAsset & { file?: File }).file;
  if (webFile) return webFile;

  const uriParts = asset.uri.split('/');
  const fallbackName = `evidence-${Date.now()}-${fallbackIndex}.jpg`;
  const name = asset.fileName || uriParts[uriParts.length - 1] || fallbackName;
  const type = asset.mimeType || 'image/jpeg';

  return { uri: asset.uri, name, type };
}

/** Convert a DocumentPicker asset into a FormData-ready payload across native and web. */
export function documentAssetToUpload(
  asset: DocumentPickerAsset,
): NativeUploadFile | File {
  if (asset.file) return asset.file;
  return {
    uri: asset.uri,
    name: asset.name || `document-${Date.now()}.pdf`,
    type: asset.mimeType || 'application/octet-stream',
  };
}
