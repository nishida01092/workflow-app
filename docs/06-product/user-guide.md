# workflow-app User Guide

## Table of Contents
1. [Introduction](#introduction)
2. [Getting Started](#getting-started)
3. [Creating Your First Workflow](#creating-your-first-workflow)
4. [Understanding Nodes](#understanding-nodes)
5. [Workflow Management](#workflow-management)
6. [Webhook Integration](#webhook-integration)
7. [Monitoring Executions](#monitoring-executions)
8. [Best Practices](#best-practices)
9. [Troubleshooting](#troubleshooting)

## Introduction

workflow-app is a no-code platform for building image processing workflows. It allows you to create visual workflows that automatically process images based on external triggers like webhooks.

### Key Features
- **Visual Workflow Editor**: Drag-and-drop interface for building workflows
- **Real-time Processing**: Images are processed as soon as they're received
- **Webhook Triggers**: Start workflows via HTTP webhooks
- **No Storage**: Images are processed in memory for security
- **Scalable**: Handle multiple workflows simultaneously

## Getting Started

### Accessing workflow-app

1. Open your web browser and navigate to your workflow-app instance
2. You'll see the main dashboard with workflow management options

### Understanding the Interface

The workflow-app interface consists of:
- **Workflow List**: View and manage all your workflows
- **Workflow Editor**: Visual canvas for building workflows
- **Node Panel**: Available processing nodes
- **Configuration Panel**: Node-specific settings
- **Execution Monitor**: Track workflow runs

## Creating Your First Workflow

### Step 1: Create a New Workflow

1. Click the **"Create Workflow"** button
2. Enter a workflow name (e.g., "Resize Product Images")
3. Add an optional description
4. Click **"Create"**

### Step 2: Add a Webhook Trigger

1. From the node panel, drag the **Webhook Trigger** node onto the canvas
2. Click on the node to configure it:
   - Method: POST (default)
   - Headers: Optional custom headers
3. The webhook URL will be generated after saving

### Step 3: Add Processing Nodes

#### Adding a Resize Node
1. Drag the **Resize** node onto the canvas
2. Connect the Webhook Trigger output to the Resize input
3. Configure the Resize node:
   - **Width**: Target width in pixels
   - **Height**: Target height in pixels
   - **Fit Mode**:
     - `cover`: Crop to cover target dimensions
     - `contain`: Fit within dimensions, maintain aspect ratio
     - `fill`: Stretch to exact dimensions
     - `inside`: Resize to fit inside dimensions
     - `outside`: Resize to fit outside dimensions
   - **Background**: Color for empty space (RGBA)

### Step 4: Add Output Node

1. Drag the **Webhook Output** node onto the canvas
2. Connect the Resize output to the Webhook Output input
3. Configure the output:
   - **URL**: Where to send the processed image
   - **Method**: POST or PUT
   - **Headers**: Custom headers (e.g., Authorization)

### Step 5: Save and Activate

1. Click **"Save Workflow"**
2. Toggle the workflow status to **"Active"**
3. Copy the generated webhook URL

## Understanding Nodes

### Webhook Trigger Node
- **Purpose**: Receives image data to start processing
- **Input**: HTTP POST request with image URL
- **Output**: Image data for processing

**Expected Payload**:
```json
{
  "imageUrl": "https://example.com/image.jpg",
  "metadata": {
    "key": "optional-data"
  }
}
```

### Resize Node
- **Purpose**: Resize images to specific dimensions
- **Input**: Image data
- **Output**: Resized image
- **Formats Supported**: JPEG, PNG, WebP, GIF, AVIF

**Configuration Options**:
- **Dimensions**: Width and height in pixels
- **Fit Mode**: How to handle aspect ratio
- **Quality**: Output quality (1-100)
- **Format**: Force output format

### Format Convert Node
- **Purpose**: Convert between image formats
- **Input**: Image data
- **Output**: Converted image

**Supported Conversions**:
- JPEG ↔ PNG
- WebP optimization
- AVIF (where supported)

### Compress Node
- **Purpose**: Optimize image file size
- **Input**: Image data
- **Output**: Compressed image

**Configuration**:
- **Quality**: 1-100 (lower = smaller file)
- **Progressive**: Enable progressive encoding
- **Strip Metadata**: Remove EXIF data

### Webhook Output Node
- **Purpose**: Send processed image to external service
- **Input**: Processed image
- **Output**: None (end node)

**Response Format**:
```json
{
  "success": true,
  "image": "base64-encoded-image-data",
  "metadata": {
    "format": "jpeg",
    "width": 800,
    "height": 600,
    "size": 45678
  }
}
```

## Workflow Management

### Viewing Workflows
- **List View**: See all workflows with status
- **Search**: Find workflows by name
- **Filter**: Show active/inactive workflows

### Editing Workflows
1. Click on a workflow name to open editor
2. Make changes to nodes or connections
3. Save changes (creates new version)

### Workflow Versions
- Each save creates a new version
- Previous versions are preserved
- Can revert to earlier versions if needed

### Duplicating Workflows
1. Select workflow from list
2. Click **"Duplicate"**
3. Modify the copy as needed

### Deleting Workflows
1. Select workflow from list
2. Click **"Delete"**
3. Confirm deletion (soft delete - can be recovered)

## Webhook Integration

### Getting Your Webhook URL
1. Open your workflow
2. Click on the Webhook Trigger node
3. Copy the webhook URL from the info panel

### Testing Your Webhook
```bash
# Using curl
curl -X POST https://your-instance.com/api/v1/webhooks/workflow-id \
  -H "Content-Type: application/json" \
  -H "X-Webhook-Secret: your-secret" \
  -d '{
    "imageUrl": "https://example.com/test-image.jpg",
    "metadata": {
      "source": "test"
    }
  }'
```

### Webhook Security
- Each workflow has a unique webhook secret
- Include secret in `X-Webhook-Secret` header
- Regenerate secret if compromised

### Integration Examples

#### JavaScript/Node.js
```javascript
const axios = require('axios');

async function processImage(imageUrl) {
  const response = await axios.post(
    'https://your-instance.com/api/v1/webhooks/workflow-id',
    {
      imageUrl: imageUrl,
      metadata: { timestamp: Date.now() }
    },
    {
      headers: {
        'X-Webhook-Secret': 'your-secret',
        'Content-Type': 'application/json'
      }
    }
  );
  
  return response.data.executionId;
}
```

#### Python
```python
import requests

def process_image(image_url):
    response = requests.post(
        'https://your-instance.com/api/v1/webhooks/workflow-id',
        json={
            'imageUrl': image_url,
            'metadata': {'source': 'python-app'}
        },
        headers={
            'X-Webhook-Secret': 'your-secret',
            'Content-Type': 'application/json'
        }
    )
    
    return response.json()['executionId']
```

## Monitoring Executions

### Execution List
- View all workflow executions
- Filter by status: Completed, Failed, Processing
- Search by execution ID

### Execution Details
Click on an execution to see:
- Start and end times
- Processing duration
- Each node's status
- Error messages (if any)
- Input/output data

### Execution States
- **Queued**: Waiting to be processed
- **Processing**: Currently running
- **Completed**: Successfully finished
- **Failed**: Error occurred
- **Cancelled**: Manually stopped

### Performance Metrics
- **Processing Time**: Total execution duration
- **Queue Time**: Time waiting to start
- **Node Timing**: Time spent in each node

## Best Practices

### Workflow Design
1. **Keep It Simple**: Start with basic workflows
2. **Test Incrementally**: Test each node as you add it
3. **Name Clearly**: Use descriptive names for workflows
4. **Document Purpose**: Add descriptions to workflows

### Performance Optimization
1. **Appropriate Sizes**: Don't over-resize images
2. **Format Selection**: Use WebP for web delivery
3. **Quality Balance**: Find optimal quality settings
4. **Batch Similar Tasks**: Group similar operations

### Error Handling
1. **Webhook Retries**: Implement retry logic in your app
2. **Timeout Handling**: Set appropriate timeouts
3. **Fallback Options**: Have backup workflows
4. **Monitor Failures**: Check execution logs regularly

### Security
1. **Protect Secrets**: Never share webhook secrets
2. **Validate Sources**: Only accept images from trusted sources
3. **Size Limits**: Be aware of 10MB image limit
4. **HTTPS Only**: Always use HTTPS URLs

## Troubleshooting

### Common Issues

#### "Workflow not found"
- Check workflow ID in URL
- Ensure workflow is active
- Verify webhook secret

#### "Image processing failed"
- Check image URL is accessible
- Verify image format is supported
- Ensure image is under 10MB
- Check output webhook URL is valid

#### "Timeout error"
- Processing limited to 30 seconds
- Reduce image size
- Simplify workflow

#### "Invalid webhook secret"
- Regenerate and update secret
- Check header name: `X-Webhook-Secret`
- Ensure no extra spaces

### Getting Help

1. **Check Logs**: Execution details show specific errors
2. **API Documentation**: Refer to `/docs` endpoint
3. **Test Mode**: Use test images first
4. **Support**: Contact your administrator

### Debug Mode

For testing, you can use these sample images:
- Small JPEG: `https://picsum.photos/200/300`
- Large PNG: `https://picsum.photos/1920/1080`
- WebP: `https://picsum.photos/800/600.webp`

## Advanced Features

### Conditional Processing
(Coming in future versions)
- Branch based on image properties
- Skip nodes conditionally
- A/B testing workflows

### Batch Processing
(Coming in future versions)
- Process multiple images in one request
- Zip file support
- Parallel processing

### Custom Nodes
(Coming in future versions)
- Create custom processing nodes
- JavaScript-based processors
- Community node marketplace

## API Reference

For detailed API documentation, visit:
- **Interactive Docs**: `/docs`
- **API Reference**: `/reference`
- **OpenAPI Spec**: `/openapi.json`

Key endpoints:
- `POST /api/v1/workflows` - Create workflow
- `GET /api/v1/workflows` - List workflows
- `POST /api/v1/webhooks/:id` - Trigger workflow
- `GET /api/v1/executions` - List executions

## Glossary

- **Workflow**: A series of connected nodes that process images
- **Node**: A single processing step (resize, convert, etc.)
- **Edge**: Connection between two nodes
- **Execution**: A single run of a workflow
- **Webhook**: HTTP endpoint that triggers workflows
- **Pipeline**: The path data takes through nodes