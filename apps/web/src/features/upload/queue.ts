import type { UploadCheck, UploadResult } from '@obscura/immich-adapter';

export type UploadStatus =
  'waiting' | 'hashing' | 'uploading' | 'done' | 'duplicate' | 'unsupported' | 'failed';

export interface UploadItem {
  id: string;
  name: string;
  size: number;
  status: UploadStatus;
  /** 0 to 1 while uploading. */
  progress: number;
  /** Album to put the asset in once it is in the library. */
  albumId?: string;
  assetId?: string;
  /** A duplicate whose original is in the trash. */
  inTrash?: boolean;
}

/** A failed send; `retryable` for network errors and 5xx, not for a refused file. */
export class UploadError extends Error {
  readonly retryable: boolean;
  constructor(message: string, retryable: boolean) {
    super(message);
    this.retryable = retryable;
  }
}

export interface UploadDeps {
  /** SHA-1 of the file, hex. May throw (a file too large to hash): the file is then sent unchecked. */
  hash: (file: File) => Promise<string>;
  check: (files: { id: string; checksum: string }[]) => Promise<UploadCheck[]>;
  send: (file: File, onProgress: (fraction: number) => void, signal: AbortSignal) => Promise<UploadResult>;
  addToAlbum: (albumId: string, assetIds: string[]) => Promise<void>;
  /** Called when the queue becomes idle after new assets arrived (refresh the library). */
  onSettled: () => void;
  /** Waits before a retry; injectable for tests. */
  wait?: (ms: number) => Promise<void>;
  concurrency?: number;
  /** Attempts per file, the first one included. */
  attempts?: number;
}

const FINISHED: UploadStatus[] = ['done', 'duplicate', 'unsupported', 'failed'];
export const isFinished = (item: UploadItem) => FINISHED.includes(item.status);

const ROW_ORDER: Record<UploadStatus, number> = {
  failed: 0,
  unsupported: 1,
  duplicate: 2,
  waiting: 3,
  hashing: 3,
  uploading: 3,
  done: 4,
};

/**
 * The files the import panel lists. While sending: only those still on their way, plus failures
 * (they need a retry); the header counts the rest. Once settled: all of them, problems first.
 */
export function panelRows(items: readonly UploadItem[]): UploadItem[] {
  if (items.every(isFinished)) return [...items].sort((a, b) => ROW_ORDER[a.status] - ROW_ORDER[b.status]);
  return items.filter((i) => !isFinished(i) || i.status === 'failed');
}

/**
 * Sends files to Immich a few at a time: hash → ask Immich if it already has it → send with
 * progress → add to the target album. Network failures are retried with a growing pause; a file
 * that still fails can be retried by hand. Framework-free, observed with `subscribe`.
 */
export function createUploadQueue(deps: UploadDeps) {
  const concurrency = deps.concurrency ?? 3;
  const attempts = deps.attempts ?? 3;
  const wait = deps.wait ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  let items: UploadItem[] = [];
  const files = new Map<string, File>();
  const controllers = new Map<string, AbortController>();
  const pendingAlbum = new Map<string, Set<string>>();
  const listeners = new Set<() => void>();
  let running = 0;
  let arrived = false;
  let next = 0;

  const emit = () => listeners.forEach((listener) => listener());
  const update = (id: string, patch: Partial<UploadItem>) => {
    items = items.map((item) => (item.id === id ? { ...item, ...patch } : item));
    emit();
  };
  const find = (id: string) => items.find((item) => item.id === id);

  function landed(item: UploadItem, assetId: string) {
    arrived = true;
    if (item.albumId) {
      const ids = pendingAlbum.get(item.albumId) ?? new Set<string>();
      ids.add(assetId);
      pendingAlbum.set(item.albumId, ids);
    }
  }

  async function process(id: string) {
    const file = files.get(id);
    const item = find(id);
    if (!file || !item) return;
    update(id, { status: 'hashing', progress: 0 });
    try {
      const checksum = await deps.hash(file).catch(() => undefined);
      if (checksum) {
        const [answer] = await deps.check([{ id, checksum }]);
        if (answer?.status === 'unsupported') return update(id, { status: 'unsupported' });
        if (answer?.status === 'duplicate') {
          if (answer.assetId && !answer.inTrash) landed(item, answer.assetId);
          return update(id, {
            status: 'duplicate',
            ...(answer.assetId ? { assetId: answer.assetId } : {}),
            ...(answer.inTrash ? { inTrash: true } : {}),
          });
        }
      }
      for (let attempt = 1; ; attempt++) {
        const controller = new AbortController();
        controllers.set(id, controller);
        update(id, { status: 'uploading', progress: 0 });
        try {
          const result = await deps.send(file, (progress) => update(id, { progress }), controller.signal);
          landed(item, result.assetId);
          return update(id, {
            status: result.duplicate ? 'duplicate' : 'done',
            progress: 1,
            assetId: result.assetId,
          });
        } catch (error) {
          if (controller.signal.aborted) throw error;
          const retryable = !(error instanceof UploadError) || error.retryable;
          if (!retryable || attempt >= attempts) throw error;
          await wait(1000 * 2 ** (attempt - 1));
        }
      }
    } catch {
      if (find(id)) update(id, { status: 'failed', progress: 0 });
    } finally {
      controllers.delete(id);
    }
  }

  async function settle() {
    const batches = [...pendingAlbum];
    pendingAlbum.clear();
    for (const [albumId, ids] of batches) await deps.addToAlbum(albumId, [...ids]).catch(() => undefined);
    if (arrived) {
      arrived = false;
      deps.onSettled();
    }
  }

  function pump() {
    while (running < concurrency) {
      const item = items.find((i) => i.status === 'waiting');
      if (!item) break;
      running++;
      // Claim it now, so the next turn of the loop picks another file.
      update(item.id, { status: 'hashing' });
      void process(item.id).finally(() => {
        running--;
        pump();
        if (running === 0 && !items.some((i) => i.status === 'waiting')) void settle();
      });
    }
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => items,
    /** The picked file, for a local preview before Immich has it. */
    file: (id: string) => files.get(id),

    add(newFiles: File[], albumId?: string) {
      const added = newFiles.map((file) => {
        const id = `u${++next}`;
        files.set(id, file);
        return {
          id,
          name: file.name,
          size: file.size,
          status: 'waiting' as const,
          progress: 0,
          ...(albumId ? { albumId } : {}),
        };
      });
      items = [...items, ...added];
      emit();
      pump();
    },

    /** Lists files that are neither photos nor videos: said, never sent, instead of vanishing. */
    refuse(refused: File[]) {
      if (refused.length === 0) return;
      items = [
        ...items,
        ...refused.map((file) => ({
          id: `u${++next}`,
          name: file.name,
          size: file.size,
          status: 'unsupported' as const,
          progress: 0,
        })),
      ];
      emit();
    },

    /** Sends a failed file again. */
    retry(id: string) {
      if (find(id)?.status !== 'failed') return;
      update(id, { status: 'waiting', progress: 0 });
      pump();
    },
    retryFailed() {
      items = items.map((i) => (i.status === 'failed' ? { ...i, status: 'waiting', progress: 0 } : i));
      emit();
      pump();
    },

    /** Stops what is still to send; what already arrived stays in the library. */
    cancel() {
      items = items.filter((i) => isFinished(i));
      for (const controller of controllers.values()) controller.abort();
      emit();
    },

    /** Forgets finished files (closing the panel). */
    clear() {
      for (const item of items) if (isFinished(item)) files.delete(item.id);
      items = items.filter((i) => !isFinished(i));
      emit();
    },
  };
}

export type UploadQueue = ReturnType<typeof createUploadQueue>;
