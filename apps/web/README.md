# Web Application

React-based frontend for the Workflow App visual workflow builder.

## Features

- Visual workflow editor with React Flow
- Drag-and-drop node interface
- Real-time workflow execution monitoring
- Responsive design with Tailwind CSS v4
- State management with Zustand

## Setup

### Environment Variables
```bash
cp .env.example .env
# Configure API endpoint and other settings
```

### Installation
```bash
pnpm install
```

## Development

### Commands
```bash
pnpm dev         # Start development server with dev API connection (port 5173)
pnpm build       # Build for production
pnpm preview     # Preview production build
pnpm test        # Run tests
pnpm lint        # Run linting
```

### API Connection
The web application is configured to connect to the dev environment API by default:

```bash
cd apps/web
pnpm dev  # Automatically connects to https://api-dev.workflow-app.app
```

This will run the local web application on http://localhost:5173 and connect to the dev API at https://api-dev.workflow-app.app.

## Project Structure
```
src/
├── components/     # Reusable UI components
│   ├── workflow/   # Workflow editor components
│   ├── nodes/      # Custom node components
│   └── ui/         # Common UI elements
├── hooks/          # Custom React hooks
├── lib/            # Utility functions
├── pages/          # Page components
├── services/       # API client services
├── stores/         # Zustand state stores
└── styles/         # Global styles and Tailwind config
```

## Key Components

### Workflow Editor
- **WorkflowCanvas** - Main canvas for node-based editing
- **NodePanel** - Available nodes sidebar
- **PropertyPanel** - Node configuration panel
- **Toolbar** - Workflow controls and actions

### State Management

Using Zustand for global state:
```typescript
// stores/workflow.store.ts
const useWorkflowStore = create((set) => ({
  nodes: [],
  edges: [],
  addNode: (node) => set((state) => ({ 
    nodes: [...state.nodes, node] 
  })),
  // ...
}));
```

## UI Components

Built with HeroUI v2.8.0+ components:
- **Button** - Action buttons
- **Card** - Content containers
- **Modal** - Dialog windows
- **Input** - Form inputs
- **Select** - Dropdown selections

## Styling

Using Tailwind CSS v4 with custom configuration:
```css
/* Tailwind v4 syntax */
@theme {
  --color-primary: #3b82f6;
  --color-secondary: #8b5cf6;
}
```

## API Integration

API client using native fetch:
```typescript
// services/api.service.ts
export const apiClient = {
  workflows: {
    list: () => fetch('/api/workflows'),
    create: (data) => fetch('/api/workflows', { 
      method: 'POST', 
      body: JSON.stringify(data) 
    }),
    // ...
  }
};
```

## Testing

Using Vitest for unit and component testing:
```bash
# Run all tests
pnpm test

# Run tests in watch mode
pnpm test:watch

# Run with coverage
pnpm test:coverage
```

## Build Configuration

Vite configuration with optimizations:
```typescript
// vite.config.ts
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'ui-vendor': ['@heroui/react'],
        }
      }
    }
  }
});
```

## Performance Optimization

- Code splitting with React.lazy()
- Image lazy loading
- Virtualized lists for large datasets
- Memoization with React.memo and useMemo
- Debounced API calls

## Browser Support

- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+