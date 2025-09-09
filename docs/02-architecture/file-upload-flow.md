# File Upload Flow Architecture

## Overview
workflow-app implements a streamlined file upload flow that directly transfers files from the browser to Google Drive through the API server, eliminating the need for intermediate storage.

## Architecture Design

### Simplified Flow
```
Browser → API Server → Google Drive (Direct Streaming)
```

### Components

#### 1. Frontend (Browser)
- **Role**: File selection UI
- **Technology**: React, HTML5 File API
- **Responsibilities**:
  - Display file picker interface
  - Validate file size/type on client side
  - Send files to API via multipart/form-data

#### 2. API Server
- **Role**: Stream processing and routing
- **Technology**: Node.js, Hono, Google APIs
- **Responsibilities**:
  - Receive multipart file upload
  - Stream directly to Google Drive API
  - Return success/error response
  - No local/cloud storage required

#### 3. Google Drive
- **Role**: Final storage destination
- **Technology**: Google Drive API v3
- **Features**:
  - Streaming upload support
  - Resumable uploads for large files
  - Folder organization

## Implementation Details

### Workflow Execution Endpoint
```typescript
POST /api/v1/workflow-execution/:workflowId/execute
Content-Type: multipart/form-data

Response:
{
  "success": true,
  "workflowId": "...",
  "executionId": "...",
  "results": [
    {
      "name": "file.jpg",
      "size": 1234567,
      "googleDriveId": "..."
    }
  ]
}
```

### Key Benefits

1. **Performance**
   - No intermediate storage latency
   - Direct streaming reduces memory usage
   - Faster end-to-end transfer

2. **Cost Efficiency**
   - No Cloud Storage costs
   - Reduced bandwidth usage (single transfer)
   - Lower infrastructure requirements

3. **Simplicity**
   - Fewer moving parts
   - Easier to debug and maintain
   - Cleaner error handling

4. **Scalability**
   - Memory-efficient streaming
   - Handles large files without buffering
   - Concurrent upload support

## Security Considerations

- **Authentication**: OAuth2 for Google Drive access
- **Authorization**: User-specific folder permissions
- **File Validation**: Server-side type and size checks
- **Rate Limiting**: Prevent abuse
- **CORS**: Properly configured for frontend access

## Error Handling

- **Network Failures**: Automatic retry with exponential backoff
- **Quota Limits**: Queue management for Google Drive API limits
- **File Validation**: Clear error messages for invalid files
- **Partial Uploads**: Resumable upload support for recovery

## Future Enhancements

- **Progress Tracking**: WebSocket for real-time upload progress
- **Batch Operations**: Multiple file optimization
- **Compression**: On-the-fly compression for supported formats
- **Preview Generation**: Thumbnail creation during upload