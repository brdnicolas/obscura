import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createQueryClient } from './app/query-client';
import { createAppRouter } from './app/router';
import { initI18n } from './i18n';
import { registerServiceWorker } from './lib/pwa';
import '@obscura/ui/tokens.css';
import '@obscura/ui/base.css';
import { TooltipProvider } from '@obscura/ui';

await initI18n();
void registerServiceWorker();

const queryClient = createQueryClient(() => void router.navigate({ to: '/login' }));
const router = createAppRouter(queryClient);

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <RouterProvider router={router} />
      </TooltipProvider>
    </QueryClientProvider>
  </StrictMode>,
);
