# UI Specifications

User interface specifications and component documentation for the workflow-app web application.

## 📚 Contents

### Core Documentation
- **[Component Library](components.md)** - Reusable UI components
- **[Data Flow](data-flow.md)** - State management and data flow patterns

### Page Specifications
- **[Workflows List](pages/workflows-list.md)** - Workflow listing page
- **[Workflows New](pages/workflows-new.md)** - Create new workflow page
- **[Workflows Editor](pages/workflows-editor.md)** - Workflow editor interface

## 🎨 Design System

### Design Tokens

#### Colors
```css
--primary: #0066CC;
--secondary: #6C757D;
--success: #28A745;
--warning: #FFC107;
--danger: #DC3545;
--info: #17A2B8;

--gray-100: #F8F9FA;
--gray-200: #E9ECEF;
--gray-300: #DEE2E6;
--gray-400: #CED4DA;
--gray-500: #ADB5BD;
--gray-600: #6C757D;
--gray-700: #495057;
--gray-800: #343A40;
--gray-900: #212529;
```

#### Typography
```css
--font-family: 'Inter', system-ui, sans-serif;
--font-size-xs: 0.75rem;
--font-size-sm: 0.875rem;
--font-size-base: 1rem;
--font-size-lg: 1.125rem;
--font-size-xl: 1.25rem;
--font-size-2xl: 1.5rem;
--font-size-3xl: 2rem;
```

#### Spacing
```css
--spacing-xs: 0.25rem;
--spacing-sm: 0.5rem;
--spacing-md: 1rem;
--spacing-lg: 1.5rem;
--spacing-xl: 2rem;
--spacing-2xl: 3rem;
--spacing-3xl: 4rem;
```

## 🧩 Component Architecture

### Component Structure

```
components/
├── common/           # Shared components
│   ├── Button/
│   ├── Input/
│   ├── Modal/
│   └── Card/
├── workflow/         # Workflow-specific
│   ├── NodePanel/
│   ├── Canvas/
│   ├── Inspector/
│   └── Toolbar/
├── layout/          # Layout components
│   ├── Header/
│   ├── Sidebar/
│   ├── Footer/
│   └── Container/
└── features/        # Feature components
    ├── Auth/
    ├── Dashboard/
    └── Settings/
```

### Component Guidelines

#### Naming Convention
- PascalCase for components: `WorkflowEditor`
- camelCase for props: `isLoading`
- kebab-case for CSS classes: `workflow-editor`

#### File Structure
```
ComponentName/
├── index.tsx          # Component export
├── ComponentName.tsx  # Component implementation
├── ComponentName.module.css  # Styles
├── ComponentName.test.tsx    # Tests
└── ComponentName.stories.tsx # Storybook stories
```

## 🎯 UI Patterns

### Navigation

#### Primary Navigation
```typescript
<Navigation>
  <NavItem href="/workflows" active>Workflows</NavItem>
  <NavItem href="/templates">Templates</NavItem>
  <NavItem href="/settings">Settings</NavItem>
</Navigation>
```

#### Breadcrumbs
```typescript
<Breadcrumbs>
  <BreadcrumbItem href="/">Home</BreadcrumbItem>
  <BreadcrumbItem href="/workflows">Workflows</BreadcrumbItem>
  <BreadcrumbItem active>Edit Workflow</BreadcrumbItem>
</Breadcrumbs>
```

### Forms

#### Input Fields
```typescript
<FormGroup>
  <Label htmlFor="workflow-name">Workflow Name</Label>
  <Input
    id="workflow-name"
    type="text"
    placeholder="Enter workflow name"
    value={name}
    onChange={handleChange}
    error={errors.name}
  />
  <HelperText>Choose a descriptive name</HelperText>
</FormGroup>
```

#### Validation
```typescript
const validationSchema = {
  name: {
    required: true,
    minLength: 3,
    maxLength: 50,
    pattern: /^[a-zA-Z0-9-_]+$/
  },
  description: {
    maxLength: 200
  }
};
```

### Feedback

#### Loading States
```typescript
<Button loading={isLoading}>
  {isLoading ? 'Processing...' : 'Submit'}
</Button>

<Skeleton loading={isLoading}>
  <Content />
</Skeleton>
```

#### Notifications
```typescript
toast.success('Workflow saved successfully');
toast.error('Failed to save workflow');
toast.info('New version available');
toast.warning('Unsaved changes');
```

## 📱 Responsive Design

### Breakpoints
```css
--breakpoint-xs: 0;
--breakpoint-sm: 576px;
--breakpoint-md: 768px;
--breakpoint-lg: 992px;
--breakpoint-xl: 1200px;
--breakpoint-2xl: 1400px;
```

### Grid System
```typescript
<Grid>
  <Grid.Row>
    <Grid.Col xs={12} md={6} lg={4}>
      <Card />
    </Grid.Col>
  </Grid.Row>
</Grid>
```

### Mobile Considerations
- Touch-friendly tap targets (min 44x44px)
- Swipe gestures for navigation
- Collapsible menus
- Optimized images
- Lazy loading

## ⚡ Performance

### Optimization Strategies

#### Code Splitting
```typescript
const WorkflowEditor = lazy(() => import('./WorkflowEditor'));

<Suspense fallback={<Loading />}>
  <WorkflowEditor />
</Suspense>
```

#### Memoization
```typescript
const ExpensiveComponent = memo(({ data }) => {
  const processedData = useMemo(
    () => processData(data),
    [data]
  );
  
  return <Display data={processedData} />;
});
```

#### Virtual Scrolling
```typescript
<VirtualList
  items={workflows}
  height={600}
  itemHeight={80}
  renderItem={renderWorkflowItem}
/>
```

## 🌈 Theming

### Theme Configuration
```typescript
const theme = {
  colors: {
    primary: '#0066CC',
    secondary: '#6C757D',
    background: '#FFFFFF',
    text: '#212529'
  },
  fonts: {
    body: 'Inter, sans-serif',
    heading: 'Inter, sans-serif',
    mono: 'Monaco, monospace'
  },
  radii: {
    sm: '0.25rem',
    md: '0.5rem',
    lg: '1rem'
  }
};
```

### Dark Mode
```typescript
const darkTheme = {
  ...theme,
  colors: {
    ...theme.colors,
    background: '#1A1A1A',
    text: '#FFFFFF'
  }
};
```

## ♿ Accessibility

### ARIA Guidelines
- Semantic HTML elements
- ARIA labels and descriptions
- Keyboard navigation support
- Focus management
- Screen reader compatibility

### Keyboard Shortcuts
```typescript
const shortcuts = {
  'cmd+s': 'Save workflow',
  'cmd+z': 'Undo',
  'cmd+shift+z': 'Redo',
  'delete': 'Delete selected',
  'space': 'Pan canvas',
  'cmd+d': 'Duplicate node'
};
```

## 🧪 Testing

### Component Testing
```typescript
describe('WorkflowEditor', () => {
  it('should render workflow canvas', () => {
    render(<WorkflowEditor />);
    expect(screen.getByTestId('workflow-canvas')).toBeInTheDocument();
  });
  
  it('should add node on drag and drop', async () => {
    const { getByText } = render(<WorkflowEditor />);
    const node = getByText('Resize Node');
    
    fireEvent.dragStart(node);
    fireEvent.drop(screen.getByTestId('canvas'));
    
    await waitFor(() => {
      expect(screen.getByText('Resize')).toBeInTheDocument();
    });
  });
});
```

### Visual Testing
```typescript
describe('Visual Regression', () => {
  it('matches workflow editor snapshot', async () => {
    const component = render(<WorkflowEditor />);
    const image = await component.takeScreenshot();
    expect(image).toMatchImageSnapshot();
  });
});
```

## 📊 Analytics

### Event Tracking
```typescript
analytics.track('Workflow Created', {
  workflowId: workflow.id,
  nodeCount: workflow.nodes.length,
  source: 'template'
});

analytics.track('Node Added', {
  nodeType: node.type,
  position: { x: node.x, y: node.y }
});
```

### Performance Metrics
```typescript
// First Contentful Paint
performance.mark('FCP');

// Time to Interactive
performance.mark('TTI');

// Custom metrics
performance.measure('workflow-load-time', 'start', 'end');
```

## 🎯 Best Practices

1. **Component Reusability**: Build once, use everywhere
2. **Consistent Styling**: Follow design system
3. **Performance First**: Optimize from the start
4. **Accessibility Always**: Design for everyone
5. **Mobile Responsive**: Works on all devices
6. **User Feedback**: Clear loading and error states
7. **Progressive Enhancement**: Core functionality first

---

For detailed component specifications, see the individual documents in this directory.