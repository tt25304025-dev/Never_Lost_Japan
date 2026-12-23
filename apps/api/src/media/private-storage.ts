type PrivateRef = { file_id?: string; folder?: string; sha256?: string; path?: string; duplicate_paths?: string[] };

const localRefs = new Map<string, PrivateRef>();

export function setLocalPrivateStorage(resourceId: string, reference: PrivateRef) {
  localRefs.set(resourceId, reference);
}

export function clearLocalPrivateStorage() {
  localRefs.clear();
}

export function localPrivateStorage(resourceId: string) {
  return localRefs.get(resourceId) ?? null;
}
