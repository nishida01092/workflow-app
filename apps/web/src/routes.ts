import type { RouteConfig } from '@react-router/dev/routes';
import { index, route, layout } from '@react-router/dev/routes';

export default [
  layout('routes/_layout.tsx', [
    index('routes/index.tsx'),
    route('workflows', 'routes/workflows/index.tsx'),
    route('workflows/:id', 'routes/workflows/$id/index.tsx'),
    route('settings/credentials', 'routes/settings/credentials.tsx'),
  ]),
] satisfies RouteConfig;
