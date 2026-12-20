import type { Memory } from '@obscura/immich-adapter';
import { Dialog, DialogFullscreen, IconButton } from '@obscura/ui';
import { Pause, Play, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { immich } from '../../lib/immich';
import { dayLabel } from '../photos/format';
import styles from './Memories.module.css';
import { useMarkSeen, yearsAgo } from './queries';

/** How long a photo stays on screen. Videos play to their end. */
export const PHOTO_MS = 5000;
/** A press longer than this pauses instead of moving on. */
const HOLD_MS = 250;

interface StoryPlayerProps {
  memories: Memory[];
  startId: string;
  onClose: () => void;
}

/**
 * Memories played as stories: one photo after another with a bar per photo, then the next memory.
 * Tap the left third to go back, elsewhere to go on, hold to pause; ← → and Space do the same.
 */
export default function StoryPlayer({ memories, startId, onClose }: StoryPlayerProps) {
  const { t, i18n } = useTranslation();
  const markSeen = useMarkSeen();
  const [memoryIndex, setMemoryIndex] = useState(() =>
    Math.max(
      0,
      memories.findIndex((m) => m.id === startId),
    ),
  );
  const [assetIndex, setAssetIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const pressedAt = useRef(0);

  const memory = memories[memoryIndex];
  const asset = memory?.assets[assetIndex];

  const go = useCallback(
    (step: 1 | -1) => {
      if (!memory) return;
      setProgress(0);
      const nextAsset = assetIndex + step;
      if (nextAsset >= 0 && nextAsset < memory.assets.length) return setAssetIndex(nextAsset);
      const nextMemory = memoryIndex + step;
      if (nextMemory < 0) return setAssetIndex(0);
      if (nextMemory >= memories.length) return onClose();
      setMemoryIndex(nextMemory);
      setAssetIndex(0);
    },
    [memory, assetIndex, memoryIndex, memories.length, onClose],
  );

  // A memory counts as seen once it is opened.
  const memoryId = memory?.id;
  const seen = memory?.seen;
  const { mutate } = markSeen;
  useEffect(() => {
    if (memoryId && !seen) mutate(memoryId);
  }, [memoryId, seen, mutate]);

  // Photos advance on a clock; videos report their own progress (see onTimeUpdate below).
  const isPhoto = asset?.kind !== 'video';
  useEffect(() => {
    if (!isPhoto || paused) return;
    let frame = 0;
    const startedAt = performance.now() - progress * PHOTO_MS;
    const tick = (now: number) => {
      const done = (now - startedAt) / PHOTO_MS;
      if (done >= 1) return go(1);
      setProgress(done);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // `progress` is read once to resume where a pause stopped, not followed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPhoto, paused, go, memoryIndex, assetIndex]);

  // Warm up the next photo.
  const upcoming = memory?.assets[assetIndex + 1] ?? memories[memoryIndex + 1]?.assets[0];
  useEffect(() => {
    if (upcoming?.kind === 'image')
      new Image().src = immich.assetThumbnailUrl(upcoming.id, 'preview', upcoming.thumbhash);
  }, [upcoming]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      } else return;
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  if (!memory || !asset) return null;

  const press = () => {
    pressedAt.current = performance.now();
    setPaused(true);
  };
  const release = (step: 1 | -1) => {
    const held = performance.now() - pressedAt.current > HOLD_MS;
    setPaused(false);
    if (!held) go(step);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogFullscreen title={t('memories.player')} className={styles.player}>
        <div className={styles.media} key={asset.id}>
          {asset.kind === 'video' ? (
            <video
              src={immich.assetVideoUrl(asset.id)}
              poster={immich.assetThumbnailUrl(asset.id, 'preview', asset.thumbhash)}
              autoPlay
              muted
              playsInline
              ref={(video) => {
                if (!video) return;
                if (paused) video.pause();
                else void video.play().catch(() => undefined);
              }}
              onTimeUpdate={(e) => {
                const { currentTime, duration } = e.currentTarget;
                if (duration) setProgress(currentTime / duration);
              }}
              onEnded={() => go(1)}
            />
          ) : (
            <img src={immich.assetThumbnailUrl(asset.id, 'preview', asset.thumbhash)} alt="" />
          )}
        </div>

        <div className={styles.zones}>
          <button
            type="button"
            aria-label={t('memories.previous')}
            onPointerDown={press}
            onPointerUp={() => release(-1)}
            onPointerCancel={() => setPaused(false)}
          />
          <button
            type="button"
            aria-label={t('memories.next')}
            onPointerDown={press}
            onPointerUp={() => release(1)}
            onPointerCancel={() => setPaused(false)}
          />
        </div>

        <div className={styles.chrome}>
          <div
            className={styles.bars}
            role="progressbar"
            aria-label={t('memories.progress')}
            aria-valuemin={1}
            aria-valuemax={memory.assets.length}
            aria-valuenow={assetIndex + 1}
          >
            {memory.assets.map((a, index) => (
              <span key={a.id} className={styles.bar}>
                <span
                  className={styles.fill}
                  style={{
                    transform: `scaleX(${index < assetIndex ? 1 : index > assetIndex ? 0 : progress})`,
                  }}
                />
              </span>
            ))}
          </div>
          <div className={styles.head}>
            <div className={styles.title}>
              <strong>{t('memories.yearsAgo', { count: yearsAgo(memory) })}</strong>
              <span>{dayLabel(asset.takenAt, i18n.language)}</span>
            </div>
            <div className={styles.tools}>
              <IconButton
                variant="glass"
                size="sm"
                label={paused ? t('memories.play') : t('memories.pause')}
                icon={paused ? <Play /> : <Pause />}
                onClick={() => setPaused((p) => !p)}
              />
              <IconButton
                variant="glass"
                size="sm"
                label={t('memories.close')}
                icon={<X />}
                onClick={onClose}
              />
            </div>
          </div>
        </div>
      </DialogFullscreen>
    </Dialog>
  );
}
