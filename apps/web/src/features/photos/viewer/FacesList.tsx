import type { Face } from '@obscura/immich-adapter';
import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@obscura/ui';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { Images, UserRoundPen, UserX } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { immich } from '../../../lib/immich';
import { PickPersonDialog } from '../../people/PickPersonDialog';
import { facesQuery, useAssignFace, useRemoveFace } from '../queries';
import styles from './Viewer.module.css';

/** The face itself, cut out of the photo (its box as fractions of the image). */
function FaceCrop({ assetId, box, version }: { assetId: string; box: Face['box']; version: string | null }) {
  const width = Math.max(box.right - box.left, 0.01);
  const height = Math.max(box.bottom - box.top, 0.01);
  const at = (start: number, size: number) => (size >= 1 ? 0 : (start / (1 - size)) * 100);
  return (
    <span
      className={styles.faceCrop}
      aria-hidden
      style={{
        backgroundImage: `url("${immich.assetThumbnailUrl(assetId, 'preview', version)}")`,
        backgroundSize: `${100 / width}% ${100 / height}%`,
        backgroundPosition: `${at(box.left, width)}% ${at(box.top, height)}%`,
      }}
    />
  );
}

/**
 * Who is on the photo, face by face. Each face opens a menu: see that person's photos, say who it
 * really is (or who an unknown face is), or take the face off the photo.
 */
export function FacesList({ assetId, version }: { assetId: string; version: string | null }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const faces = useQuery(facesQuery(assetId));
  const assign = useAssignFace(assetId);
  const remove = useRemoveFace(assetId);
  const [picking, setPicking] = useState<Face | null>(null);
  const [removing, setRemoving] = useState<Face | null>(null);
  if (!faces.data || faces.data.length === 0) return null;

  return (
    <>
      <ul className={styles.faces} aria-label={t('faces.title')}>
        {faces.data.map((face) => {
          const name = face.person ? face.person.name || t('viewer.unnamed') : t('faces.unknown');
          return (
            <li key={face.id}>
              <Menu>
                <MenuTrigger asChild>
                  <button type="button" className={styles.face} aria-label={t('faces.actionsFor', { name })}>
                    <FaceCrop assetId={assetId} box={face.box} version={version} />
                    <span className={face.person ? undefined : styles.faceUnknown}>{name}</span>
                  </button>
                </MenuTrigger>
                <MenuContent align="start">
                  {face.person && (
                    <MenuItem
                      icon={<Images />}
                      onSelect={() => {
                        const id = face.person?.id;
                        if (id) void navigate({ to: '/people', search: { id } });
                      }}
                    >
                      {t('context.openPerson')}
                    </MenuItem>
                  )}
                  <MenuItem icon={<UserRoundPen />} onSelect={() => setPicking(face)}>
                    {face.person ? t('faces.reassign') : t('faces.assign')}
                  </MenuItem>
                  <MenuItem icon={<UserX />} destructive onSelect={() => setRemoving(face)}>
                    {t('faces.remove')}
                  </MenuItem>
                </MenuContent>
              </Menu>
            </li>
          );
        })}
      </ul>

      {picking && (
        <PickPersonDialog
          title={
            picking.person
              ? t('faces.reassignTitle', { name: picking.person.name || t('viewer.unnamed') })
              : t('faces.assignTitle')
          }
          confirmLabel={t('faces.assignConfirm')}
          exclude={picking.person ? [picking.person.id] : []}
          onPick={(personId) => assign.mutateAsync({ faceId: picking.id, personId })}
          onClose={() => setPicking(null)}
        />
      )}
      <Dialog
        open={removing !== null}
        onOpenChange={(open) => !open && !remove.isPending && setRemoving(null)}
      >
        {removing && (
          <DialogContent
            title={t('faces.removeTitle')}
            description={t('faces.removeDescription')}
            actions={
              <>
                <DialogClose asChild>
                  <Button variant="secondary">{t('selection.cancel')}</Button>
                </DialogClose>
                <Button
                  variant="danger"
                  disabled={remove.isPending}
                  onClick={async () => {
                    await remove.mutateAsync(removing.id);
                    setRemoving(null);
                  }}
                >
                  {t('faces.removeConfirm')}
                </Button>
              </>
            }
          />
        )}
      </Dialog>
    </>
  );
}
