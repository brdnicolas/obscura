import { Dialog, DialogContent } from '@obscura/ui';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { isApple } from '../lib/platform';
import { type Combo, KEYS, comboKeys } from '../lib/shortcuts';
import styles from './ShortcutsDialog.module.css';

/** Between two ways of typing one shortcut. */
const OR = '|';

/** Every keyboard shortcut of the app, by place, with the keys this keyboard shows. */
export function ShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const apple = isApple();
  const mod = apple ? '⌘' : 'Ctrl';
  const shift = apple ? '⇧' : t('shortcuts.shift');
  const esc = t('shortcuts.esc');
  const click = t('shortcuts.click');
  // Keys from the registry, with Shift and Delete spelt out on non-Apple keyboards.
  const keysOf = (combo: Combo) =>
    comboKeys(combo, apple).map((key) =>
      apple ? key : key === '⇧' ? t('shortcuts.shift') : key === '⌫' ? t('shortcuts.delete') : key,
    );

  const sections: { title: string; rows: [string[], string][] }[] = [
    {
      title: t('shortcuts.general'),
      rows: [
        [[...keysOf(KEYS.search), OR, ...keysOf(KEYS.searchSlash)], t('shortcuts.search')],
        [keysOf(KEYS.upload), t('shortcuts.upload')],
        [['?'], t('shortcuts.help')],
      ],
    },
    {
      title: t('shortcuts.select'),
      rows: [
        [keysOf(KEYS.selectAll), t('shortcuts.selectAll')],
        [keysOf(KEYS.deselectAll), t('shortcuts.deselectAll')],
        [[mod, click], t('shortcuts.toggle')],
        [[shift, click], t('shortcuts.range')],
        [[t('shortcuts.drag')], t('shortcuts.dragLabel')],
        [[esc], t('shortcuts.leave')],
      ],
    },
    {
      title: t('shortcuts.grid'),
      rows: [
        [keysOf(KEYS.favorite), t('shortcuts.favorite')],
        [keysOf(KEYS.addToAlbum), t('shortcuts.addToAlbum')],
        [keysOf(KEYS.date), t('shortcuts.date')],
        [keysOf(KEYS.location), t('shortcuts.location')],
        [keysOf(KEYS.download), t('shortcuts.download')],
        [keysOf(KEYS.rotate), t('rotate.right')],
        [keysOf(KEYS.rotateLeft), t('rotate.left')],
        [keysOf(KEYS.cover), t('albums.setCover')],
        [keysOf(KEYS.removeFromAlbum), t('shortcuts.removeFromAlbum')],
        [keysOf(KEYS.trash), t('shortcuts.trash')],
        [keysOf(KEYS.restore), t('shortcuts.restore')],
        [keysOf(KEYS.layout), t('shortcuts.layout')],
      ],
    },
    {
      title: t('shortcuts.viewer'),
      rows: [
        [['←', '→'], t('shortcuts.browse')],
        [keysOf(KEYS.info), t('shortcuts.info')],
        [keysOf(KEYS.addFace), t('shortcuts.addFace')],
        [[t('shortcuts.sameKeys')], t('shortcuts.sameKeysLabel')],
        [[esc], t('shortcuts.close')],
      ],
    },
    {
      title: t('shortcuts.albums'),
      rows: [
        [keysOf(KEYS.newAlbum), t('albums.newAlbum')],
        [keysOf(KEYS.rename), t('albums.rename')],
        [keysOf(KEYS.share), t('shortcuts.share')],
        [keysOf(KEYS.trash), t('shortcuts.trash')],
      ],
    },
    {
      title: t('shortcuts.people'),
      rows: [
        [keysOf(KEYS.rename), t('shortcuts.renamePerson')],
        [keysOf(KEYS.merge), t('shortcuts.merge')],
        [keysOf(KEYS.trash), t('shortcuts.removePeople')],
      ],
    },
    {
      title: t('shortcuts.duplicates'),
      rows: [
        [['↩'], t('shortcuts.keepChoice')],
        [[shift, '↩'], t('shortcuts.notDuplicates')],
        [keysOf(KEYS.deleteDuplicates), t('duplicates.deleteAll')],
      ],
    },
    {
      title: t('shortcuts.memories'),
      rows: [
        [['←', '→'], t('shortcuts.browse')],
        [[t('shortcuts.space')], t('shortcuts.pause')],
      ],
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={t('shortcuts.title')} size="xl">
        <div className={styles.sections}>
          {sections.map((section) => (
            <section key={section.title} className={styles.section}>
              <h3 className={styles.heading}>{section.title}</h3>
              <dl className={styles.rows}>
                {section.rows.map(([keys, label]) => (
                  <Fragment key={`${keys.join('')}-${label}`}>
                    <dt className={styles.keys}>
                      {keys.map((key) =>
                        key === OR ? (
                          <span key={key} className={styles.or}>
                            {t('shortcuts.or')}
                          </span>
                        ) : (
                          <kbd key={key} className={styles.key}>
                            {key}
                          </kbd>
                        ),
                      )}
                    </dt>
                    <dd className={styles.label}>{label}</dd>
                  </Fragment>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
