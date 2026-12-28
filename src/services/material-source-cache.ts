import type { AreaId } from "@/config/areas";

export const MAX_CAPTURE_TEXT_CHARS = 38_000;

const SESSION_STORAGE_KEY = "studenow:material-sources:v1";
const MAX_MEMORY_ENTRIES = 24;
const MAX_SESSION_ENTRIES = 6;
const MIN_BALANCED_TRAILING_CHARS = 1000;
const MIN_VALID_CHUNK_CHARS = 400;

export interface RetainedMaterialSource {
  materialId: string;
  contentHash: string;
  kind: "nota" | "pdf" | "foto" | "audio";
  label: string;
  area: AreaId;
  classId?: string;
  chunks: string[];
  inline?: { mime: string; base64: string };
  nextBatchIndex: number;
}

type PersistedMaterialSource = Omit<RetainedMaterialSource, "inline">;

const memorySources = new Map<string, RetainedMaterialSource>();
const contentHashIndex = new Map<string, string>();

function cloneSource(source: RetainedMaterialSource): RetainedMaterialSource {
  return {
    ...source,
    chunks: [...source.chunks],
    inline: source.inline ? { ...source.inline } : undefined,
  };
}

function findWhitespaceSplit(
  text: string,
  start: number,
  idealEnd: number,
  maxEnd: number,
  minEnd: number,
): number {
  const searchBackFloor = Math.max(start + minEnd, idealEnd - Math.floor((idealEnd - start) * 0.35));
  for (let i = idealEnd; i >= searchBackFloor; i -= 1) {
    if (/\s/.test(text[i] ?? "")) {
      return i;
    }
  }
  for (let i = idealEnd + 1; i <= maxEnd; i += 1) {
    if (/\s/.test(text[i] ?? "")) {
      return i;
    }
  }
  return Math.min(maxEnd, idealEnd);
}

export function splitTextIntoChunks(
  rawText: string,
  maxChunkChars = MAX_CAPTURE_TEXT_CHARS,
): string[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  const effectiveMax =
    Number.isFinite(maxChunkChars) && maxChunkChars >= 1
      ? Math.floor(maxChunkChars)
      : MAX_CAPTURE_TEXT_CHARS;

  if (trimmed.length <= effectiveMax) {
    return [trimmed];
  }

  const chunkCount = Math.ceil(trimmed.length / effectiveMax);
  const minTrailing =
    effectiveMax >= 2000
      ? MIN_BALANCED_TRAILING_CHARS
      : Math.min(MIN_VALID_CHUNK_CHARS, Math.floor(effectiveMax * 0.5));

  const chunks: string[] = [];
  let cursor = 0;

  for (let i = 0; i < chunkCount && cursor < trimmed.length; i += 1) {
    const remaining = trimmed.length - cursor;
    if (remaining <= effectiveMax) {
      const tail = trimmed.slice(cursor).trim();
      if (tail) chunks.push(tail);
      cursor = trimmed.length;
      break;
    }

    const chunksRemaining = chunkCount - i;
    const targetLen = Math.ceil(remaining / chunksRemaining);
    const idealEnd = Math.min(trimmed.length, cursor + targetLen);
    const maxEnd = Math.min(trimmed.length, cursor + effectiveMax);
    const minEnd = Math.min(targetLen, Math.max(1, Math.floor(targetLen * 0.5)));

    let splitAt = findWhitespaceSplit(trimmed, cursor, idealEnd, maxEnd, minEnd);
    if (splitAt <= cursor) {
      splitAt = Math.min(trimmed.length, cursor + effectiveMax);
    }

    const piece = trimmed.slice(cursor, splitAt).trim();
    if (piece) {
      chunks.push(piece);
    }

    cursor = splitAt;
    while (cursor < trimmed.length && /\s/.test(trimmed[cursor] ?? "")) {
      cursor += 1;
    }
  }

  if (cursor < trimmed.length) {
    const leftover = trimmed.slice(cursor).trim();
    if (leftover) chunks.push(leftover);
  }

  if (chunks.length >= 2 && chunks[chunks.length - 1].length < minTrailing) {
    const last = chunks.pop()!;
    const prev = chunks.pop()!;
    const combined = `${prev} ${last}`.trim();
    if (combined.length <= effectiveMax) {
      chunks.push(combined);
    } else {
      const low = Math.max(minTrailing, combined.length - effectiveMax);
      const high = Math.min(effectiveMax, combined.length - minTrailing);
      const midpoint = Math.floor(combined.length / 2);

      let splitAt = -1;
      if (low <= high) {
        const maxOffset = Math.max(midpoint - low, high - midpoint);
        for (let offset = 0; offset <= maxOffset; offset += 1) {
          for (const candidate of [midpoint - offset, midpoint + offset]) {
            if (candidate < low || candidate > high) continue;
            if (!/\s/.test(combined[candidate] ?? "")) continue;
            const leftCandidate = combined.slice(0, candidate).trim();
            const rightCandidate = combined.slice(candidate).trim();
            if (
              leftCandidate.length >= minTrailing &&
              leftCandidate.length <= effectiveMax &&
              rightCandidate.length >= minTrailing &&
              rightCandidate.length <= effectiveMax
            ) {
              splitAt = candidate;
              break;
            }
          }
          if (splitAt !== -1) break;
        }
        if (splitAt === -1) {
          splitAt = Math.min(high, Math.max(low, midpoint));
        }
      } else {
        splitAt = midpoint;
      }

      const left = combined.slice(0, splitAt).trim();
      const right = combined.slice(splitAt).trim();
      if (left && right) {
        chunks.push(left, right);
      } else {
        chunks.push(combined);
      }
    }
  }

  return chunks;
}

function getSessionStorageSafe(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function readSessionEntries(): PersistedMaterialSource[] {
  const storage = getSessionStorageSafe();
  if (!storage) return [];
  try {
    const raw = storage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is PersistedMaterialSource => {
      if (!entry || typeof entry !== "object") return false;
      const e = entry as Partial<PersistedMaterialSource>;
      return (
        typeof e.materialId === "string" &&
        typeof e.contentHash === "string" &&
        typeof e.label === "string" &&
        typeof e.area === "string" &&
        Array.isArray(e.chunks) &&
        e.chunks.length > 0 &&
        typeof e.nextBatchIndex === "number"
      );
    });
  } catch {
    return [];
  }
}

function writeSessionEntries(entries: PersistedMaterialSource[]): void {
  const storage = getSessionStorageSafe();
  if (!storage) return;

  const trimmed = entries.slice(-MAX_SESSION_ENTRIES);
  for (let start = 0; start < trimmed.length; start += 1) {
    try {
      storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(trimmed.slice(start)));
      return;
    } catch {
      // Retry with fewer entries if sessionStorage quota is exceeded
    }
  }
}

function persistSourceToSession(source: RetainedMaterialSource): void {
  if (source.chunks.length === 0) return;

  const persisted: PersistedMaterialSource = {
    materialId: source.materialId,
    contentHash: source.contentHash,
    kind: source.kind,
    label: source.label,
    area: source.area,
    classId: source.classId,
    chunks: [...source.chunks],
    nextBatchIndex: source.nextBatchIndex,
  };

  const existing = readSessionEntries().filter(
    (entry) =>
      entry.materialId !== source.materialId &&
      !(source.contentHash && entry.contentHash === source.contentHash && entry.kind === source.kind),
  );
  existing.push(persisted);
  writeSessionEntries(existing);
}

function storeInMemory(source: RetainedMaterialSource): RetainedMaterialSource {
  const normalized: RetainedMaterialSource = {
    ...source,
    chunks: [...source.chunks],
    inline: source.inline ? { ...source.inline } : undefined,
    nextBatchIndex: Math.max(0, Math.floor(source.nextBatchIndex)),
  };

  if (memorySources.has(normalized.materialId)) {
    memorySources.delete(normalized.materialId);
  }
  memorySources.set(normalized.materialId, normalized);
  if (normalized.contentHash) {
    contentHashIndex.set(normalized.contentHash, normalized.materialId);
  }

  while (memorySources.size > MAX_MEMORY_ENTRIES) {
    const oldestKey = memorySources.keys().next().value;
    if (!oldestKey) break;
    const evicted = memorySources.get(oldestKey);
    memorySources.delete(oldestKey);
    if (evicted?.contentHash && contentHashIndex.get(evicted.contentHash) === oldestKey) {
      contentHashIndex.delete(evicted.contentHash);
    }
  }

  return normalized;
}

export function saveMaterialSource(source: RetainedMaterialSource): RetainedMaterialSource {
  const stored = storeInMemory(source);
  persistSourceToSession(stored);
  return cloneSource(stored);
}

export function getMaterialSource(
  materialId: string,
  contentHash?: string,
): RetainedMaterialSource | null {
  const byId = memorySources.get(materialId);
  if (byId) {
    return cloneSource(byId);
  }

  if (contentHash) {
    const indexedId = contentHashIndex.get(contentHash);
    if (indexedId) {
      const byHash = memorySources.get(indexedId);
      if (byHash) {
        return cloneSource(byHash);
      }
    }
  }

  const sessionEntries = readSessionEntries();
  const matched =
    sessionEntries.find((entry) => entry.materialId === materialId) ??
    (contentHash
      ? sessionEntries.find((entry) => entry.contentHash === contentHash)
      : undefined);

  if (!matched) return null;

  const hydrated = storeInMemory({
    ...matched,
    materialId: matched.materialId || materialId,
  });
  return cloneSource(hydrated);
}

export function advanceMaterialBatchCursor(
  materialId: string,
  contentHash?: string,
): RetainedMaterialSource | null {
  const current = getMaterialSource(materialId, contentHash);
  if (!current) return null;
  const updated: RetainedMaterialSource = {
    ...current,
    nextBatchIndex: current.nextBatchIndex + 1,
  };
  return saveMaterialSource(updated);
}

export function clearMaterialSources(): void {
  memorySources.clear();
  contentHashIndex.clear();
  const storage = getSessionStorageSafe();
  if (!storage) return;
  try {
    storage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // ignore sessionStorage cleanup errors
  }
}
