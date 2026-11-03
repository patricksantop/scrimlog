import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App.jsx';
import { initMotion } from './motion.js';
import './styles/tokens.css';
import './styles/base.css';
import './styles/motion.css';

initMotion();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // Retry network and server errors once; a 4xx will not change on retry.
      retry: (failureCount, error) =>
        failureCount < 1 && (error?.status === 0 || error?.status >= 500),
    },
  },
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
