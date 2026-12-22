import { createFileRoute } from '@tanstack/react-router';
import App from '@/app';

// The existing SPA reads localStorage/window during initial state and mounts
// Firebase listeners in effects, so it renders client-side only for now.
// Splitting its sections into file routes is a later migration step.
export const Route = createFileRoute('/')({
  ssr: false,
  component: App,
});
