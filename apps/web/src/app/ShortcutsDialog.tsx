import { Dialog, DialogContent } from '@obscura/ui';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { isApple } from '../lib/platform';
import styles from './ShortcutsDialog.module.css';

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
  const del = apple ? '⌫' : t('shortcuts.delete');
  const esc = t('shortcuts.esc');
  const click = t('shortcuts.click');

  const sections: { title: string; rows: [string[], string][] }[] = [
    {
      title: t('shortcuts.general'),
      rows: [
        [[mod, 'K'], t('shortcuts.search')],
        [['?'], t('shortcuts.help')],
      ],
    },
    {
      title: t('shortcuts.grid'),
      rows: [
        [[mod, 'A'], t('shortcuts.selectAll')],
        [[mod, click], t('shortcuts.toggle')],
        [[shift, click], t('shortcuts.range')],
        [['F'], t('shortcuts.favorite')],
        [[del], t('shortcuts.trash')],
        [[esc], t('shortcuts.leave')],
      ],
    },
    {
      title: t('shortcuts.viewer'),
      rows: [
        [['←', '→'], t('shortcuts.browse')],
        [['I'], t('shortcuts.info')],
        [['F'], t('shortcuts.favorite')],
        [[del], t('selection.trash')],
        [[esc], t('shortcuts.close')],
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
      <DialogContent title={t('shortcuts.title')} size="lg">
        <div className={styles.sections}>
          {sections.map((section) => (
            <section key={section.title} className={styles.section}>
              <h3 className={styles.heading}>{section.title}</h3>
              <dl className={styles.rows}>
                {section.rows.map(([keys, label]) => (
                  <Fragment key={label}>
                    <dt className={styles.keys}>
                      {keys.map((key) => (
                        <kbd key={key} className={styles.key}>
                          {key}
                        </kbd>
                      ))}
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
