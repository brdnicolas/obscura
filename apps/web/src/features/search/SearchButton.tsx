import { IconButton } from '@obscura/ui';
import { useNavigate } from '@tanstack/react-router';
import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** Search, at the top right of every screen (⌘K does the same). */
export function SearchButton() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <IconButton
      variant="filled"
      size="sm"
      label={t('search.open')}
      icon={<Search />}
      onClick={() => void navigate({ to: '/search' })}
    />
  );
}
