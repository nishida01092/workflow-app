import { Hono } from 'hono';
import { z } from 'zod';
import busboy from 'busboy';
import * as crypto from 'node:crypto';
import type { Context } from 'hono';
import { FileStorageService } from '../services/file-storage';

const app = new Hono();

// Initialize file storage service
let fileStorage: FileStorageService;

// Validation schemas
const archiveSchema = z.object({
  fileIds: z.array(z.string().regex(/^[a-f0-9]{32}$/)),
  archiveName: z.string().min(1).max(255),
  compressionLevel: z.number().min(0).max(9).default(5),
});

// Initialize storage service
export function initializeFileStorage(service: FileStorageService) {
  fileStorage = service;
}

// Apply authentication middleware (optional for now)
// app.use('*', createAuthMiddleware());

/**
 * Upload file endpoint
 * POST /api/user-files/upload
 */
app.post('/upload', async (c: Context) => {
  // Use authenticated user or default for testing
  const user = c.get('user') || { id: 'anonymous-user' };
  const sessionId = c.req.header('X-Session-Id') || crypto.randomUUID();
  
  // Parse multipart form data
  const contentType = c.req.header('Content-Type') || '';
  if (!contentType.includes('multipart/form-data')) {
    return c.json({ error: 'Invalid content type' }, 400);
  }

  const uploads: Array<{
    id: string;
    name: string;
    size: number;
    type: string;
    url: string;
  }> = [];

  return new Promise((resolve) => {
    const bb = busboy({
      headers: {
        'content-type': contentType,
      },
      limits: {
        fileSize: 50 * 1024 * 1024, // 50MB default
        files: 10, // Max 10 files
      },
    });

    bb.on('file', async (_name: string, file: any, info: any) => {
      const { filename, mimeType } = info;
      
      const chunks: Buffer[] = [];
      let totalSize = 0;

      file.on('data', (chunk: Buffer) => {
        chunks.push(chunk);
        totalSize += chunk.length;
      });

      file.on('end', async () => {
        const buffer = Buffer.concat(chunks);
        
        try {
          // Save to temporary storage
          const fileId = await fileStorage.saveTemporary(
            buffer,
            filename,
            mimeType,
            user.id,
            sessionId
          );

          // Generate access URL
          const url = await fileStorage.generateDownloadUrl(fileId);

          uploads.push({
            id: fileId,
            name: filename,
            size: totalSize,
            type: mimeType,
            url,
          });
        } catch (error) {
          console.error('File upload error:', error);
        }
      });

      file.on('error', (error: Error) => {
        console.error('File stream error:', error);
      });
    });

    bb.on('finish', () => {
      resolve(c.json({
        success: true,
        sessionId,
        files: uploads,
        totalSize: uploads.reduce((sum, f) => sum + f.size, 0),
        uploadedAt: new Date().toISOString(),
      }));
    });

    bb.on('error', (error: Error) => {
      console.error('Busboy error:', error);
      resolve(c.json({ error: 'Upload failed' }, 500));
    });

    // Pipe request stream to busboy
    const stream = c.req.raw.body;
    if (stream) {
      const reader = stream.getReader();
      const processStream = async () => {
        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            bb.end();
            break;
          }
          bb.write(value);
        }
      };
      processStream().catch(console.error);
    }
  });
});

/**
 * Download file endpoint
 * GET /api/user-files/download/:fileId
 */
app.get('/download/:fileId', async (c: Context) => {
  const fileId = c.req.param('fileId');
  const sessionId = c.req.header('X-Session-Id');

  if (!fileId || !/^[a-f0-9]{32}$/.test(fileId)) {
    return c.json({ error: 'Invalid file ID' }, 400);
  }

  try {
    const file = await fileStorage.getTemporary(fileId, sessionId);

    if (!file) {
      return c.json({ error: 'File not found' }, 404);
    }

    // Set appropriate headers
    c.header('Content-Type', file.metadata.mimeType);
    c.header('Content-Length', file.metadata.size.toString());
    c.header('Content-Disposition', `attachment; filename="${file.metadata.originalName}"`);
    c.header('Cache-Control', 'private, max-age=3600');

    return c.body(file.data);
  } catch (error) {
    console.error('Download error:', error);
    return c.json({ error: 'Download failed' }, 500);
  }
});

/**
 * Preview file endpoint
 * GET /api/user-files/preview/:fileId
 */
app.get('/preview/:fileId', async (c: Context) => {
  const fileId = c.req.param('fileId');
  const sessionId = c.req.header('X-Session-Id');

  if (!fileId || !/^[a-f0-9]{32}$/.test(fileId)) {
    return c.json({ error: 'Invalid file ID' }, 400);
  }

  try {
    const file = await fileStorage.getTemporary(fileId, sessionId);

    if (!file) {
      return c.json({ error: 'File not found' }, 404);
    }

    // Check if file can be previewed
    const previewableMimeTypes = [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'image/svg+xml',
      'video/mp4',
      'video/webm',
      'audio/mpeg',
      'audio/wav',
      'audio/ogg',
      'application/pdf',
      'text/plain',
      'text/html',
      'text/css',
      'text/javascript',
      'application/json',
      'text/csv',
    ];

    if (!previewableMimeTypes.includes(file.metadata.mimeType)) {
      return c.json({ error: 'File type not previewable' }, 415);
    }

    // For images and PDFs, return inline
    if (file.metadata.mimeType.startsWith('image/') || file.metadata.mimeType === 'application/pdf') {
      c.header('Content-Type', file.metadata.mimeType);
      c.header('Content-Disposition', 'inline');
      c.header('Cache-Control', 'private, max-age=3600');
      return c.body(file.data);
    }

    // For other types, return metadata with preview URL
    return c.json({
      success: true,
      file: {
        id: file.metadata.id,
        name: file.metadata.originalName,
        size: file.metadata.size,
        type: file.metadata.mimeType,
        url: file.url,
        previewUrl: `/api/user-files/preview/${fileId}/inline`,
      },
    });
  } catch (error) {
    console.error('Preview error:', error);
    return c.json({ error: 'Preview failed' }, 500);
  }
});

/**
 * Delete file endpoint
 * DELETE /api/user-files/:fileId
 */
app.delete('/:fileId', async (c: Context) => {
  const fileId = c.req.param('fileId');
  const sessionId = c.req.header('X-Session-Id');

  if (!fileId || !/^[a-f0-9]{32}$/.test(fileId)) {
    return c.json({ error: 'Invalid file ID' }, 400);
  }

  try {
    // Check if file exists and user has access
    const file = await fileStorage.getTemporary(fileId, sessionId);
    
    if (!file) {
      return c.json({ error: 'File not found' }, 404);
    }

    // Delete the file
    await fileStorage.deleteTemporary(fileId);

    return c.json({
      success: true,
      message: 'File deleted successfully',
    });
  } catch (error) {
    console.error('Delete error:', error);
    return c.json({ error: 'Delete failed' }, 500);
  }
});

/**
 * Get file metadata endpoint
 * GET /api/user-files/:fileId/metadata
 */
app.get('/:fileId/metadata', async (c: Context) => {
  const fileId = c.req.param('fileId');
  const sessionId = c.req.header('X-Session-Id');

  if (!fileId || !/^[a-f0-9]{32}$/.test(fileId)) {
    return c.json({ error: 'Invalid file ID' }, 400);
  }

  try {
    const file = await fileStorage.getTemporary(fileId, sessionId);

    if (!file) {
      return c.json({ error: 'File not found' }, 404);
    }

    return c.json({
      success: true,
      metadata: {
        id: file.metadata.id,
        originalName: file.metadata.originalName,
        mimeType: file.metadata.mimeType,
        size: file.metadata.size,
        uploadedBy: file.metadata.uploadedBy,
        uploadedAt: file.metadata.uploadedAt,
        expiresAt: file.metadata.expiresAt,
        checksum: file.metadata.checksum,
      },
    });
  } catch (error) {
    console.error('Metadata error:', error);
    return c.json({ error: 'Failed to get metadata' }, 500);
  }
});

/**
 * Create ZIP archive endpoint
 * POST /api/user-files/archive
 */
app.post('/archive', async (c: Context) => {
  const body = await c.req.json();
  const validatedData = archiveSchema.parse(body);
  const { fileIds, archiveName, compressionLevel } = validatedData;
  const sessionId = c.req.header('X-Session-Id');

  try {
    // Import archiver dynamically
    const archiver = await import('archiver');
    const archive = archiver.default('zip', {
      zlib: { level: compressionLevel },
    });

    const chunks: Buffer[] = [];
    archive.on('data', (chunk: Buffer) => chunks.push(chunk));

    // Add files to archive
    for (const fileId of fileIds) {
      const file = await fileStorage.getTemporary(fileId, sessionId);
      if (file) {
        archive.append(file.data, { name: file.metadata.originalName });
      }
    }

    await archive.finalize();

    const zipBuffer = Buffer.concat(chunks);

    // Save the archive as a temporary file
    const user = c.get('user');
    const archiveId = await fileStorage.saveTemporary(
      zipBuffer,
      archiveName,
      'application/zip',
      user.id,
      sessionId || crypto.randomUUID()
    );

    // Generate download URL
    const url = await fileStorage.generateDownloadUrl(archiveId);

    return c.json({
      success: true,
      archive: {
        id: archiveId,
        name: archiveName,
        size: zipBuffer.length,
        url,
        fileCount: fileIds.length,
      },
    });
  } catch (error) {
    console.error('Archive error:', error);
    return c.json({ error: 'Archive creation failed' }, 500);
  }
});

/**
 * Clean up expired files endpoint
 * POST /api/user-files/cleanup
 */
app.post('/cleanup', async (c: Context) => {
  // This should be protected and only accessible by admin or system
  // const user = c.get('user'); // Uncomment when needed
  
  // Check if user is admin (you should implement proper admin check)
  // if (!user.isAdmin) {
  //   return c.json({ error: 'Unauthorized' }, 403);
  // }

  try {
    const deletedCount = await fileStorage.cleanup();

    return c.json({
      success: true,
      deletedCount,
      message: `Cleaned up ${deletedCount} expired files`,
    });
  } catch (error) {
    console.error('Cleanup error:', error);
    return c.json({ error: 'Cleanup failed' }, 500);
  }
});

export default app;