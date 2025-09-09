# Integration Examples

This directory contains example integrations for common use cases with workflow-app.

## Quick Start Examples

### 1. E-commerce Integration

**Use Case**: Automatically resize product images when uploaded to your store.

```javascript
// Shopify Webhook Handler
app.post('/shopify/product-image', async (req, res) => {
  const { image_url, product_id } = req.body;
  
  // Trigger workflow-app workflow
  const response = await fetch('https://api.workflow-app.com/api/v1/webhooks/YOUR_WORKFLOW_ID', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Webhook-Secret': 'YOUR_SECRET'
    },
    body: JSON.stringify({
      imageUrl: image_url,
      metadata: { productId: product_id }
    })
  });
  
  const { executionId } = await response.json();
  res.json({ success: true, executionId });
});
```

### 2. Content Management System

**Use Case**: Generate thumbnails for uploaded blog images.

```python
# Django view example
from django.http import JsonResponse
import requests

def process_blog_image(request):
    if request.method == 'POST':
        image_url = request.POST.get('image_url')
        
        # Trigger thumbnail generation
        response = requests.post(
            'https://api.workflow-app.com/api/v1/webhooks/YOUR_WORKFLOW_ID',
            json={'imageUrl': image_url},
            headers={
                'X-Webhook-Secret': 'YOUR_SECRET'
            }
        )
        
        return JsonResponse({
            'execution_id': response.json()['executionId']
        })
```

### 3. Social Media Automation

**Use Case**: Optimize images for different social platforms.

```typescript
// Next.js API Route
import { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  const { imageUrl, platforms } = req.body;
  
  const workflows = {
    instagram: process.env.INSTAGRAM_WORKFLOW_ID,
    twitter: process.env.TWITTER_WORKFLOW_ID,
    facebook: process.env.FACEBOOK_WORKFLOW_ID
  };
  
  const results = await Promise.all(
    platforms.map(platform => 
      fetch(`https://api.workflow-app.com/api/v1/webhooks/${workflows[platform]}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Secret': process.env.WORKFLOW_APP_SECRET
        },
        body: JSON.stringify({ imageUrl })
      }).then(r => r.json())
    )
  );
  
  res.json({ executions: results });
}
```

### 4. Mobile App Backend

**Use Case**: Process user-uploaded photos for profile pictures.

```go
// Go HTTP handler
func HandleProfileUpload(w http.ResponseWriter, r *http.Request) {
    var payload struct {
        ImageURL string `json:"image_url"`
        UserID   string `json:"user_id"`
    }
    
    json.NewDecoder(r.Body).Decode(&payload)
    
    // Trigger avatar processing
    webhookPayload := map[string]interface{}{
        "imageUrl": payload.ImageURL,
        "metadata": map[string]string{
            "userId": payload.UserID,
        },
    }
    
    jsonData, _ := json.Marshal(webhookPayload)
    
    req, _ := http.NewRequest("POST", 
        "https://api.workflow-app.com/api/v1/webhooks/"+os.Getenv("AVATAR_WORKFLOW_ID"),
        bytes.NewBuffer(jsonData))
    
    req.Header.Set("Content-Type", "application/json")
    req.Header.Set("X-Webhook-Secret", os.Getenv("WORKFLOW_APP_SECRET"))
    
    client := &http.Client{}
    resp, _ := client.Do(req)
    
    var result map[string]string
    json.NewDecoder(resp.Body).Decode(&result)
    
    json.NewEncoder(w).Encode(result)
}
```

### 5. Serverless Function

**Use Case**: AWS Lambda function for S3 image processing.

```javascript
// AWS Lambda Handler
exports.handler = async (event) => {
  const s3Event = event.Records[0].s3;
  const bucket = s3Event.bucket.name;
  const key = decodeURIComponent(s3Event.object.key.replace(/\+/g, ' '));
  
  const imageUrl = `https://${bucket}.s3.amazonaws.com/${key}`;
  
  const response = await fetch(process.env.WORKFLOW_APP_WEBHOOK_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Webhook-Secret': process.env.WORKFLOW_APP_SECRET
    },
    body: JSON.stringify({
      imageUrl,
      metadata: {
        bucket,
        key,
        timestamp: new Date().toISOString()
      }
    })
  });
  
  return {
    statusCode: 200,
    body: JSON.stringify(await response.json())
  };
};
```

## Advanced Examples

### Batch Processing

Process multiple images in sequence:

```javascript
async function batchProcess(imageUrls) {
  const results = [];
  
  for (const url of imageUrls) {
    const response = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Webhook-Secret': WEBHOOK_SECRET
      },
      body: JSON.stringify({ imageUrl: url })
    });
    
    const data = await response.json();
    results.push(data);
    
    // Optional: Add delay to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  return results;
}
```

### Polling for Completion

Wait for processing to complete:

```javascript
async function processAndWait(imageUrl, maxAttempts = 30) {
  // Start processing
  const startResponse = await fetch(WEBHOOK_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Webhook-Secret': WEBHOOK_SECRET
    },
    body: JSON.stringify({ imageUrl })
  });
  
  const { executionId } = await startResponse.json();
  
  // Poll for completion
  for (let i = 0; i < maxAttempts; i++) {
    const statusResponse = await fetch(
      `https://api.workflow-app.com/api/v1/executions/${executionId}`
    );
    
    const execution = await statusResponse.json();
    
    if (execution.status === 'completed') {
      return execution;
    } else if (execution.status === 'failed') {
      throw new Error(`Processing failed: ${execution.error}`);
    }
    
    // Wait before next attempt
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  
  throw new Error('Processing timeout');
}
```

### Error Handling

Robust error handling example:

```typescript
interface ProcessingResult {
  success: boolean;
  executionId?: string;
  error?: string;
}

async function safeProcessImage(imageUrl: string): Promise<ProcessingResult> {
  try {
    const response = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Webhook-Secret': WEBHOOK_SECRET
      },
      body: JSON.stringify({ imageUrl })
    });
    
    if (!response.ok) {
      const error = await response.text();
      
      if (response.status === 429) {
        return { success: false, error: 'Rate limit exceeded' };
      } else if (response.status === 401) {
        return { success: false, error: 'Invalid webhook secret' };
      } else if (response.status === 404) {
        return { success: false, error: 'Workflow not found' };
      }
      
      return { success: false, error: `HTTP ${response.status}: ${error}` };
    }
    
    const data = await response.json();
    return { success: true, executionId: data.executionId };
    
  } catch (error) {
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    };
  }
}
```

### Webhook Receiver

Example of receiving processed images:

```javascript
// Hono endpoint to receive processed images
app.post('/webhook/processed-image', async (c) => {
  const { image, metadata, execution } = await c.req.json();
  
  console.log('Received processed image:', {
    executionId: execution.id,
    format: metadata.format,
    size: metadata.size,
    dimensions: `${metadata.width}x${metadata.height}`
  });
  
  // Save to database or storage
  saveProcessedImage({
    originalId: metadata.originalId,
    processedImage: image, // base64 encoded
    format: metadata.format,
    timestamp: new Date()
  });
  
  return c.json({ received: true });
});
```

## Testing

### Test Image URLs

Use these public test images:

```javascript
const TEST_IMAGES = {
  small: 'https://picsum.photos/200/300',
  medium: 'https://picsum.photos/800/600',
  large: 'https://picsum.photos/1920/1080',
  square: 'https://picsum.photos/500/500',
  portrait: 'https://picsum.photos/400/600',
  landscape: 'https://picsum.photos/600/400'
};
```

### Integration Test Example

```javascript
describe('Workflow App Integration', () => {
  it('should process image successfully', async () => {
    const response = await processImage(TEST_IMAGES.medium);
    
    expect(response.executionId).toBeDefined();
    expect(response.message).toBe('Workflow execution started');
  });
  
  it('should handle invalid image URL', async () => {
    const response = await processImage('invalid-url');
    
    expect(response.success).toBe(false);
    expect(response.error).toContain('Invalid image URL');
  });
});
```

## Deployment Considerations

### Environment Variables

```bash
# .env.production
WORKFLOW_APP_API_URL=https://api.workflow-app.com
WORKFLOW_APP_WORKFLOW_ID=wf_abc123
WORKFLOW_APP_WEBHOOK_SECRET=whsec_xyz789
WORKFLOW_APP_TIMEOUT_MS=30000
```

### Docker Example

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .

ENV WORKFLOW_APP_API_URL=https://api.workflow-app.com
ENV NODE_ENV=production

EXPOSE 3000

CMD ["node", "server.js"]
```

### Kubernetes ConfigMap

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: workflow-app-config
data:
  WORKFLOW_APP_API_URL: "https://api.workflow-app.com"
  WORKFLOW_APP_TIMEOUT_MS: "30000"
---
apiVersion: v1
kind: Secret
metadata:
  name: workflow-app-secrets
type: Opaque
data:
  WORKFLOW_APP_WORKFLOW_ID: d2ZfYWJjMTIz
  WORKFLOW_APP_WEBHOOK_SECRET: d2hzZWNfeHl6Nzg5
```