import { createFileRoute } from '@tanstack/react-router';
import App from '@/app';

// The builder app mounts client-side (localStorage/Firestore listeners).
export const Route = createFileRoute('/app')({
  ssr: false,
  component: App,
});
