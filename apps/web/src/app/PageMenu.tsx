import { IconButton, Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@obscura/ui';
import { useNavigate } from '@tanstack/react-router';
import { CopyCheck, Heart, ImageUp, LogOut, Map as MapIcon, MoreHorizontal, Trash2 } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './PageMenu.module.css';
import { useLogout } from '../features/auth/queries';
import { useUpload } from '../features/upload/context';

export interface PageMenuProps {
  /** The page's own items (layout, folder actions), above Import and Sign out. */
  children?: ReactNode;
  onCloseAutoFocus?: ComponentProps<typeof MenuContent>['onCloseAutoFocus'];
}

/**
 * The phone header's "…" (like Photos on iOS): the page's own items, then Import and Sign out,
 * so the header keeps two buttons and the bottom bar stays tabs + search. Hidden on computers.
 */
export function PageMenu({ children, onCloseAutoFocus }: PageMenuProps) {
  const { t } = useTranslation();
  const { pick } = useUpload();
  const logout = useLogout();
  const navigate = useNavigate();
  return (
    <Menu>
      <MenuTrigger asChild>
        <IconButton
          className={styles.phoneOnly}
          variant="filled"
          size="sm"
          label={t('app.more')}
          icon={<MoreHorizontal />}
        />
      </MenuTrigger>
      <MenuContent {...(onCloseAutoFocus ? { onCloseAutoFocus } : {})}>
        {children}
        {children && <MenuSeparator />}
        <MenuItem icon={<Heart />} onSelect={() => void navigate({ to: '/favorites' })}>
          {t('nav.favorites')}
        </MenuItem>
        <MenuItem icon={<MapIcon />} onSelect={() => void navigate({ to: '/map' })}>
          {t('nav.map')}
        </MenuItem>
        <MenuItem icon={<CopyCheck />} onSelect={() => void navigate({ to: '/duplicates' })}>
          {t('nav.duplicates')}
        </MenuItem>
        <MenuItem icon={<Trash2 />} onSelect={() => void navigate({ to: '/trash' })}>
          {t('nav.trash')}
        </MenuItem>
        <MenuSeparator />
        <MenuItem icon={<ImageUp />} onSelect={pick}>
          {t('upload.open')}
        </MenuItem>
        <MenuItem
          icon={<LogOut />}
          onSelect={() => logout.mutate(undefined, { onSuccess: () => void navigate({ to: '/login' }) })}
        >
          {t('auth.logout')}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}
