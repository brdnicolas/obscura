import type { UploadCheck } from '@obscura/immich-adapter';
import { describe, expect, it, vi } from 'vitest';
import { UploadError, createUploadQueue, panelRows, type UploadDeps, type UploadItem } from './queue';

const file = (name: string) => new File([name], name, { type: 'image/jpeg' });
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
async function idle(queue: ReturnType<typeof createUploadQueue>) {
  for (let i = 0; i < 50; i++) {
    await flush();
    if (queue.getSnapshot().every((item) => !['waiting', 'hashing', 'uploading'].includes(item.status)))
      return;
  }
  throw new Error('queue never settled');
}

function deps(overrides: Partial<UploadDeps> = {}) {
  let n = 0;
  return {
    hash: vi.fn(async (f: File) => `sha-${f.name}`),
    check: vi.fn(async (items: { id: string; checksum: string }[]): Promise<UploadCheck[]> =>
      items.map((i) => ({ id: i.id, status: 'new' })),
    ),
    send: vi.fn(async (_f: File, onProgress: (p: number) => void) => {
      onProgress(0.5);
      return { assetId: `a${++n}`, duplicate: false };
    }),
    addToAlbum: vi.fn(async () => undefined),
    onSettled: vi.fn(),
    wait: vi.fn(async () => undefined),
    ...overrides,
  };
}

describe('upload queue', () => {
  it('sends at most three files at once and settles once', async () => {
    let active = 0;
    let peak = 0;
    const d = deps({
      send: vi.fn(async () => {
        active++;
        peak = Math.max(peak, active);
        await flush();
        active--;
        return { assetId: `x${Math.random()}`, duplicate: false };
      }),
    });
    const queue = createUploadQueue(d);
    queue.add(['1', '2', '3', '4', '5', '6', '7'].map((n) => file(`${n}.jpg`)));
    await idle(queue);
    expect(peak).toBe(3);
    expect(queue.getSnapshot().map((i) => i.status)).toEqual(Array(7).fill('done'));
    await flush();
    expect(d.onSettled).toHaveBeenCalledTimes(1);
  });

  it('skips what Immich already has and reports it', async () => {
    const d = deps({
      check: vi.fn(async (items: { id: string; checksum: string }[]) =>
        items.map((i): UploadCheck =>
          i.checksum === 'sha-dup.jpg'
            ? { id: i.id, status: 'duplicate', assetId: 'old' }
            : i.checksum === 'sha-bin.jpg'
              ? { id: i.id, status: 'duplicate', assetId: 'trashed', inTrash: true }
              : i.checksum === 'sha-x.psd'
                ? { id: i.id, status: 'unsupported' }
                : { id: i.id, status: 'new' },
        ),
      ),
    });
    const queue = createUploadQueue(d);
    queue.add([file('dup.jpg'), file('bin.jpg'), file('x.psd'), file('new.jpg')], 'album1');
    await idle(queue);
    expect(queue.getSnapshot().map((i) => [i.name, i.status, i.inTrash ?? false])).toEqual([
      ['dup.jpg', 'duplicate', false],
      ['bin.jpg', 'duplicate', true],
      ['x.psd', 'unsupported', false],
      ['new.jpg', 'done', false],
    ]);
    expect(d.send).toHaveBeenCalledTimes(1);
    await flush();
    // The duplicate already in the library goes to the album too; the trashed one does not.
    expect(d.addToAlbum).toHaveBeenCalledWith('album1', ['old', 'a1']);
  });

  it('retries network failures with a growing pause, then lets the user retry', async () => {
    const send = vi
      .fn()
      .mockRejectedValueOnce(new UploadError('Network error', true))
      .mockRejectedValueOnce(new UploadError('Network error', true))
      .mockRejectedValueOnce(new UploadError('Network error', true))
      .mockResolvedValueOnce({ assetId: 'ok', duplicate: false });
    const wait = vi.fn(async (_ms: number) => undefined);
    const queue = createUploadQueue(deps({ send, wait }));
    queue.add([file('a.jpg')]);
    await idle(queue);
    expect(wait.mock.calls).toEqual([[1000], [2000]]);
    expect(queue.getSnapshot()[0]?.status).toBe('failed');
    queue.retry(queue.getSnapshot()[0]!.id);
    await idle(queue);
    expect(queue.getSnapshot()[0]).toMatchObject({ status: 'done', assetId: 'ok', progress: 1 });
  });

  it('does not retry a refused file, and sends unhashable files unchecked', async () => {
    const d = deps({
      hash: vi.fn(async () => {
        throw new Error('Too large to hash');
      }),
      send: vi.fn().mockRejectedValue(new UploadError('HTTP 400', false)),
    });
    const queue = createUploadQueue(d);
    queue.add([file('huge.mov')]);
    await idle(queue);
    expect(d.check).not.toHaveBeenCalled();
    expect(d.send).toHaveBeenCalledTimes(1);
    expect(queue.getSnapshot()[0]?.status).toBe('failed');
    queue.retryFailed();
    await idle(queue);
    expect(d.send).toHaveBeenCalledTimes(2);
  });

  it('cancels what is left and clears finished files', async () => {
    let release: () => void = () => undefined;
    const d = deps({
      concurrency: 1,
      send: vi.fn(
        (_f: File, _p: (n: number) => void, signal: AbortSignal) =>
          new Promise<never>((_resolve, reject) => {
            release = () => reject(new UploadError('x', true));
            signal.addEventListener('abort', () => reject(new UploadError('Cancelled', false)));
          }),
      ),
    });
    const queue = createUploadQueue(d);
    queue.add([file('a.jpg'), file('b.jpg')]);
    await flush();
    await flush();
    expect(queue.getSnapshot().map((i) => i.status)).toEqual(['uploading', 'waiting']);
    queue.cancel();
    await idle(queue);
    expect(queue.getSnapshot()).toEqual([]);
    release();
    expect(d.onSettled).not.toHaveBeenCalled();

    const done = createUploadQueue(deps());
    done.add([file('c.jpg')]);
    await idle(done);
    done.clear();
    expect(done.getSnapshot()).toEqual([]);
    done.retry('nope');
  });
});

describe('panelRows', () => {
  const item = (id: string, status: UploadItem['status']): UploadItem => ({
    id,
    name: id,
    size: 1,
    status,
    progress: 0,
  });
  it('lists only the files still on their way (and failures) while sending', () => {
    const items = [
      item('a', 'done'),
      item('b', 'uploading'),
      item('c', 'duplicate'),
      item('d', 'failed'),
      item('e', 'waiting'),
    ];
    expect(panelRows(items).map((i) => i.id)).toEqual(['b', 'd', 'e']);
  });
  it('lists every file, problems first, once settled', () => {
    const items = [item('a', 'done'), item('c', 'duplicate'), item('d', 'failed')];
    expect(panelRows(items).map((i) => i.id)).toEqual(['d', 'c', 'a']);
  });
});
