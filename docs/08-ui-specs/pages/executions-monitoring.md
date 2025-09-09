# Execution Monitoring UI Specification

**Version**: 1.0.0  
**Last Updated**: 2025-09-04  
**Status**: Implemented

## Overview

The Execution Monitoring UI provides real-time visibility into workflow execution status, logs, and performance metrics. It consists of two main views: the Execution List and the Execution Detail view.

## Page Structure

### 1. Execution List Page (`/executions`)

#### 1.1 Header Section
- **Page Title**: "Workflow Executions"
- **Subtitle**: "Monitor and manage your workflow execution history"
- **Refresh Button**: Manual refresh with loading state

#### 1.2 Statistics Cards
Four cards showing real-time metrics:
1. **Total Executions**: Total count with blue Activity icon
2. **Completed**: Count with green CheckCircle icon
3. **Failed**: Count with red AlertCircle icon
4. **Processing**: Count with yellow Clock icon

#### 1.3 Filters Section
**Components**:
- **Search Input**: 
  - Placeholder: "Search by workflow ID..."
  - Icon: Search
  - Real-time search on Enter key
  
- **Status Dropdown**:
  - Options: All Status, Queued, Processing, Completed, Failed, Cancelled
  - Single selection
  - Default: All Status

- **Search Button**: Primary action button

#### 1.4 Execution Table
**Columns**:
| Column | Type | Description |
|--------|------|-------------|
| Execution ID | String | Unique ID in monospace font |
| Workflow | String | Workflow identifier |
| Status | Chip | Color-coded status with icon |
| Started | Time | Relative time (e.g., "2 minutes ago") |
| Duration | String | Execution time (e.g., "1m 23s") |
| Actions | Buttons | View, Cancel (if processing), Retry (if failed) |

**Status Indicators**:
- **Queued**: Gray with Clock icon
- **Processing**: Blue with animated Spinner
- **Completed**: Green with CheckCircle icon
- **Failed**: Red with AlertCircle icon
- **Cancelled**: Yellow with XCircle icon

#### 1.5 Pagination
- **Location**: Bottom center
- **Controls**: Previous/Next buttons, page numbers
- **Items per page**: 20 (configurable)

### 2. Execution Detail Page (`/executions/:id`)

#### 2.1 Breadcrumbs
Path: Home > Executions > [Execution ID]

#### 2.2 Header Actions
- **Back Button**: Return to list
- **Refresh Button**: Update execution data
- **Cancel Button**: (If status = processing)
- **Retry Button**: (If status = failed)

#### 2.3 Execution Overview Card
**Content**:
- **Status Badge**: Large chip with current status
- **Metadata Grid** (2x4 layout):
  - Execution ID
  - Started time
  - Duration
  - Progress (bar with completed/total steps)

#### 2.4 Workflow Visualization
**Component**: React Flow diagram
**Features**:
- **Node States**:
  - Queued: Gray (#9CA3AF)
  - Processing: Blue (#3B82F6) with pulse animation
  - Completed: Green (#10B981)
  - Failed: Red (#EF4444)
  - Cancelled: Yellow (#FBBF24)
  
- **Visual Elements**:
  - Node width: 180px
  - Border radius: 8px
  - Animated edges for active steps
  - Duration displayed on completed nodes
  
- **Controls**:
  - Zoom in/out
  - Fit to view
  - Minimap
  - Background grid

#### 2.5 Tabbed Content
**Tabs**:

##### Logs Tab
**Features**:
- **Header Controls**:
  - Search input (debounced 300ms)
  - Level filter dropdown (All, Info, Warning, Error, Debug)
  - Clear filters button
  - Download logs button

- **Log Display**:
  - Virtual scrolling for performance
  - Color-coded by level:
    - Info: Blue background
    - Warning: Yellow background
    - Error: Red background
    - Debug: Gray background
  
- **Log Entry Format**:
  ```
  [Icon] HH:mm:ss.SSS [NodeId] [Level]
  Message text
  [Expandable metadata]
  ```

- **Auto-scroll**:
  - Enabled by default for processing executions
  - Manual scroll disables auto-scroll
  - Resume button to re-enable

##### Step Data Tab
**Features**:
- **Step Cards**: One card per execution step
- **Card Content**:
  - Step Information grid:
    - Node ID
    - Status
    - Started time
    - Completed time
    - Duration (if completed)
  
  - Input Data section:
    - JSON viewer with syntax highlighting
    - Collapsible for large data
  
  - Output Data section:
    - JSON viewer with syntax highlighting
    - Collapsible for large data
  
  - Error section (if failed):
    - Red background
    - Error message and stack trace

## Interactions

### Real-time Updates
- **Polling Interval**: 30 seconds for list view
- **Active Execution Polling**: 5 seconds for processing/queued executions
- **Visual Feedback**: Loading spinners during data fetch

### User Actions
1. **Cancel Execution**:
   - Confirmation: None (immediate action)
   - Loading state during operation
   - Updates status to "cancelled"

2. **Retry Execution**:
   - Creates new execution
   - Updates UI immediately
   - Redirects to new execution

3. **Export Logs**:
   - Format: Plain text (.txt)
   - Filename: `execution-logs-{timestamp}.txt`
   - Browser download

### Error Handling
- **Network Errors**: Toast notification with retry option
- **Failed Actions**: Error message in alert box
- **Empty States**: Centered message with icon

## Responsive Design

### Mobile (< 768px)
- Stack statistics cards vertically
- Hide workflow column in table
- Simplified filters (search only)
- Full-width cards

### Tablet (768px - 1024px)
- 2x2 grid for statistics cards
- Condensed table columns
- Stacked filter controls

### Desktop (> 1024px)
- Full layout as specified
- Maximum container width: 1280px (7xl)

## Performance Considerations

1. **Virtual Scrolling**: 
   - Logs render only visible items
   - Smooth scrolling for 10,000+ entries

2. **Memoization**:
   - Table rows use React.memo
   - Prevents re-renders on updates

3. **Lazy Loading**:
   - Detail view components load on demand
   - Reduces initial bundle size

4. **Debouncing**:
   - Search inputs: 300ms delay
   - Prevents excessive API calls

## Accessibility

- **Keyboard Navigation**: Full support for Tab, Enter, Escape
- **ARIA Labels**: All interactive elements labeled
- **Focus Management**: Proper focus order and visible indicators
- **Screen Readers**: Semantic HTML and ARIA attributes
- **Color Contrast**: WCAG AA compliant

## State Management

### Zustand Store Structure
```typescript
interface ExecutionState {
  executions: Execution[];
  currentExecution: Execution | null;
  executionSteps: ExecutionStep[];
  executionLogs: LogEntry[];
  filters: ExecutionFilters;
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
  isLoading: boolean;
  isLoadingDetail: boolean;
  isLoadingLogs: boolean;
  error: string | null;
  pollingInterval: NodeJS.Timeout | null;
}
```

### Actions
- `loadExecutions()`: Fetch execution list
- `loadExecution(id)`: Fetch single execution
- `loadExecutionLogs(id)`: Fetch logs
- `cancelExecution(id)`: Cancel running execution
- `retryExecution(id)`: Retry failed execution
- `setFilters(filters)`: Update filter criteria
- `setPagination(page, limit)`: Update pagination
- `startPolling(callback, interval)`: Start auto-refresh
- `stopPolling()`: Stop auto-refresh

## Component Library

All UI components use **HeroUI v2.8.0+**:
- Card, CardHeader, CardBody
- Button, Chip, Input, Select
- Table components
- Tabs, Tab
- Pagination
- Spinner, Progress

## Future Enhancements

1. **WebSocket Support**: Replace polling with real-time updates
2. **Bulk Actions**: Select and retry/cancel multiple executions
3. **Advanced Filters**: Date range, duration, error type
4. **Cost Tracking**: Display execution costs per service
5. **Export Formats**: JSON, CSV export options
6. **Execution Comparison**: Side-by-side execution analysis
7. **Performance Analytics**: Aggregated metrics dashboard
8. **Alert Configuration**: Set up alerts for failures