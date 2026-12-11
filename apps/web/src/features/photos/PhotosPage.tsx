import { useQuery } from '@tanstack/react-query';
import { useNavigate, useRouter, useSearch } from '@tanstack/react-router';
import { Suspense, lazy, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { MemoriesRow } from '../memories/MemoriesRow';
import { memoriesQuery } from '../memories/queries';
import { PhotoLibrary } from './PhotoLibrary';

const StoryPlayer = lazy(() => import('../memories/StoryPlayer'));

/** `/`: today's memories, then the whole library. `?memory=<id>` plays a memory as stories. */
export function PhotosPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const router = useRouter();
  const { memory } = useSearch({ strict: false }) as { memory?: string };
  const memories = useQuery(memoriesQuery);
  /** Opened from the row: closing is then a history "back", like the viewer. */
  const openedHere = useRef(false);

  const open = (id: string) => {
    openedHere.current = true;
    void navigate({ to: '/', search: (prev) => ({ ...prev, memory: id }) });
  };
  const close = () => {
    if (openedHere.current) {
      openedHere.current = false;
      router.history.back();
    } else void navigate({ to: '/', search: ({ memory: _closed, ...prev }) => prev, replace: true });
  };

  return (
    <>
      <PhotoLibrary title={t('photos.title')} before={<MemoriesRow onOpen={open} />} />
      {memory && memories.data && (
        <Suspense fallback={null}>
          <StoryPlayer key={memory} memories={memories.data} startId={memory} onClose={close} />
        </Suspense>
      )}
    </>
  );
}
