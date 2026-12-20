import type { AssetDetails } from '@obscura/immich-adapter';
import { Avatar, Text } from '@obscura/ui';
import { Aperture, Calendar, FileImage, MapPin, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { immich } from '../../../lib/immich';
import { formatBytes, formatDuration, fullDateLabel } from '../format';
import { FacesList } from './FacesList';
import styles from './Viewer.module.css';

/** Metadata as plain rows — grey icon, text — like Photos on macOS. */
export function InfoPanel({ asset, editFaces = false }: { asset: AssetDetails; editFaces?: boolean }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const place = [asset.city, asset.state !== asset.city ? asset.state : null, asset.country]
    .filter(Boolean)
    .join(', ');
  const exposure = [
    asset.focalLength && `${Math.round(asset.focalLength)} mm`,
    asset.fNumber && `ƒ/${asset.fNumber}`,
    asset.exposureTime && `${asset.exposureTime} s`,
    asset.iso && `ISO ${asset.iso}`,
  ].filter(Boolean);
  const file = [
    asset.width && asset.height && `${asset.width} × ${asset.height}`,
    asset.fileSize && formatBytes(asset.fileSize, locale),
    asset.durationMs && formatDuration(asset.durationMs),
  ].filter(Boolean);

  return (
    <div className={styles.infoBody}>
      {asset.description && <Text>{asset.description}</Text>}
      <ul className={styles.meta}>
        <li>
          <Calendar aria-hidden />
          <span>{fullDateLabel(asset.takenAt, locale)}</span>
        </li>
        {place && (
          <li>
            <MapPin aria-hidden />
            <span>{place}</span>
          </li>
        )}
        {(asset.camera || exposure.length > 0) && (
          <li>
            <Aperture aria-hidden />
            <span>
              {asset.camera}
              {asset.lens && <span className={styles.sub}>{asset.lens}</span>}
              {exposure.length > 0 && <span className={styles.sub}>{exposure.join(' · ')}</span>}
            </span>
          </li>
        )}
        <li>
          <FileImage aria-hidden />
          <span>
            {asset.fileName}
            {file.length > 0 && <span className={styles.sub}>{file.join(' · ')}</span>}
          </span>
        </li>
        {editFaces && (
          <li className={styles.facesRow}>
            <Users aria-hidden />
            <FacesList assetId={asset.id} version={asset.thumbhash} />
          </li>
        )}
        {!editFaces && asset.people.length > 0 && (
          <li>
            <Users aria-hidden />
            <span className={styles.people}>
              {asset.people.map((person) => (
                <span key={person.id} className={styles.person}>
                  <Avatar name={person.name} src={immich.personThumbnailUrl(person.id)} size="sm" />
                  {person.name || t('viewer.unnamed')}
                </span>
              ))}
            </span>
          </li>
        )}
      </ul>
    </div>
  );
}
