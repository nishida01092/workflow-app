import { Hono } from 'hono';
import busboy from 'busboy';
import type { Context } from 'hono';
import { Readable } from 'stream';
import { google } from 'googleapis';
import { Container } from '../config/container';
import { logger } from '../utils/logger';

const app = new Hono();

// Initialize Google Drive client with user credentials
const initializeGoogleDriveForUser = async (userId: string) => {
  try {
    const credentialService = Container.getInstance().getCredentialService();
    
    // Get user's active Google Drive credential
    const credential = await credentialService.getActiveCredential(userId, 'google_drive');
    
    if (!credential) {
      logger.warn(`No Google Drive credentials found for user ${userId}`);
      return null;
    }

    const credentialData = credentialService.decryptCredentialData(credential);
    
    // Check credential type and initialize appropriate auth
    if (credential.type === 'service_account') {
      // Service Account authentication
      const serviceAccountKey = credentialData.serviceAccountKey;
      
      const auth = new google.auth.GoogleAuth({
        credentials: typeof serviceAccountKey === 'string' 
          ? JSON.parse(serviceAccountKey)
          : serviceAccountKey,
        scopes: ['https://www.googleapis.com/auth/drive.file'],
      });

      return google.drive({ version: 'v3', auth });
    } else if (credential.type === 'oauth2') {
      // OAuth2 authentication
      const auth = new google.auth.OAuth2(
        credentialData.clientId,
        credentialData.clientSecret,
        'urn:ietf:wg:oauth:2.0:oob'
      );

      auth.setCredentials({
        refresh_token: credentialData.refreshToken,
        access_token: credentialData.accessToken,
      });

      return google.drive({ version: 'v3', auth });
    } else if (credential.type === 'api_key') {
      // API Key authentication (limited functionality)
      const auth = new google.auth.OAuth2();
      auth.setCredentials({
        access_token: credentialData.apiKey,
      });

      return google.drive({ version: 'v3', auth });
    }

    logger.warn(`Unsupported credential type for Google Drive: ${credential.type}`);
    return null;
  } catch (error) {
    logger.error('Failed to initialize Google Drive client for user:', { 
      userId,
      error: error instanceof Error ? error.message : String(error) 
    });
    return null;
  }
};

// Enhanced workflow execution for User Files -> Google Drive
app.post('/:workflowId/execute', async (c: Context) => {
  const workflowId = c.req.param('workflowId');
  const contentType = c.req.header('Content-Type') || '';
  
  // Get user ID from header (TODO: Replace with proper auth when implemented)
  const userId = c.req.header('x-user-id') || 'default-user';
  
  if (!contentType.includes('multipart/form-data')) {
    return c.json({ error: 'Invalid content type' }, 400);
  }

  // Initialize Google Drive client with user's credentials
  const drive = await initializeGoogleDriveForUser(userId);
  
  if (!drive) {
    logger.info(`No Google Drive credentials for user ${userId}, using mock mode`);
  }
  
  const results: Array<{
    name: string;
    size: number;
    googleDriveId?: string;
    googleDriveUrl?: string;
    error?: string;
  }> = [];

  return new Promise((resolve) => {
    const bb = busboy({
      headers: {
        'content-type': contentType,
      },
      limits: {
        fileSize: 50 * 1024 * 1024, // 50MB
        files: 10,
      },
    });

    let fileCount = 0;
    const uploadPromises: Promise<void>[] = [];

    bb.on('file', (_fieldname: string, file: any, info: any) => {
      const { filename, mimeType } = info;
      fileCount++;
      
      logger.info(`Processing file upload: ${filename} (${mimeType}) for user ${userId}`);

      // Create upload promise for this file
      const uploadPromise = new Promise<void>(async (resolveUpload) => {
        try {
          if (drive) {
            // Real Google Drive upload with streaming
            const chunks: Buffer[] = [];
            
            file.on('data', (chunk: Buffer) => {
              chunks.push(chunk);
            });

            file.on('end', async () => {
              try {
                const fileBuffer = Buffer.concat(chunks);
                const fileStream = Readable.from(fileBuffer);
                
                logger.info(`Uploading ${filename} to user's Google Drive (${fileBuffer.length} bytes)`);

                // Prepare file metadata
                const fileMetadata: any = {
                  name: filename,
                  mimeType: mimeType,
                };

                // Get folder ID from credential data if available
                const credentialService = Container.getInstance().getCredentialService();
                const credential = await credentialService.getActiveCredential(userId, 'google_drive');
                if (credential) {
                  const credentialData = credentialService.decryptCredentialData(credential);
                  if (credentialData.folderId) {
                    fileMetadata.parents = [credentialData.folderId];
                  }
                }

                // Upload to Google Drive
                const response = await drive.files.create({
                  requestBody: fileMetadata,
                  media: {
                    mimeType: mimeType,
                    body: fileStream,
                  },
                  fields: 'id, name, webViewLink, webContentLink, size',
                });

                logger.info(`Successfully uploaded ${filename} to user's Google Drive: ${response.data.id}`);

                results.push({
                  name: filename,
                  size: fileBuffer.length,
                  googleDriveId: response.data.id || undefined,
                  googleDriveUrl: response.data.webViewLink || response.data.webContentLink || undefined,
                });
              } catch (uploadError) {
                logger.error(`Failed to upload ${filename} to Google Drive:`, { 
                  error: uploadError instanceof Error ? uploadError.message : String(uploadError) 
                });
                results.push({
                  name: filename,
                  size: chunks.reduce((acc, chunk) => acc + chunk.length, 0),
                  error: uploadError instanceof Error ? uploadError.message : 'Upload failed',
                });
              }
              resolveUpload();
            });

            file.on('error', (error: Error) => {
              logger.error(`File stream error for ${filename}:`, { error: error.message });
              results.push({
                name: filename,
                size: 0,
                error: error.message,
              });
              resolveUpload();
            });
          } else {
            // Mock implementation for users without credentials
            const chunks: Buffer[] = [];
            
            file.on('data', (chunk: Buffer) => {
              chunks.push(chunk);
            });

            file.on('end', () => {
              const totalSize = chunks.reduce((acc, chunk) => acc + chunk.length, 0);
              logger.info(`[MOCK] Would upload ${filename} (${totalSize} bytes) to user ${userId}'s Google Drive`);
              
              results.push({
                name: filename,
                size: totalSize,
                googleDriveId: 'mock-drive-id-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9),
                googleDriveUrl: `https://drive.google.com/file/d/mock-${Date.now()}/view`,
              });
              resolveUpload();
            });

            file.on('error', (error: Error) => {
              logger.error(`File stream error for ${filename}:`, { error: error.message });
              results.push({
                name: filename,
                size: 0,
                error: error.message,
              });
              resolveUpload();
            });
          }
        } catch (error) {
          logger.error(`Error processing file ${filename}:`, { 
            error: error instanceof Error ? error.message : String(error) 
          });
          results.push({
            name: filename,
            size: 0,
            error: error instanceof Error ? error.message : 'Processing failed',
          });
          resolveUpload();
        }
      });

      uploadPromises.push(uploadPromise);
    });

    bb.on('finish', async () => {
      try {
        // Wait for all uploads to complete
        await Promise.all(uploadPromises);
        
        const successCount = results.filter(r => !r.error).length;
        const failureCount = results.filter(r => r.error).length;
        
        logger.info(`Upload complete for user ${userId}: ${successCount} succeeded, ${failureCount} failed`);
        
        resolve(c.json({
          success: failureCount === 0,
          workflowId,
          executionId: 'exec-' + Date.now(),
          userId,
          results,
          summary: {
            total: results.length,
            succeeded: successCount,
            failed: failureCount,
          },
          message: drive 
            ? `Uploaded ${successCount} file(s) to your Google Drive` 
            : `[MOCK MODE] Simulated upload of ${successCount} file(s). Please add Google Drive credentials in settings.`,
        }));
      } catch (error) {
        logger.error('Error in finish handler:', { 
          error: error instanceof Error ? error.message : String(error) 
        });
        resolve(c.json({ 
          error: 'Processing failed',
          details: error instanceof Error ? error.message : 'Unknown error'
        }, 500));
      }
    });

    bb.on('error', (error: Error) => {
      logger.error('Busboy error:', { error: error.message });
      resolve(c.json({ 
        error: 'Upload failed',
        details: error.message 
      }, 500));
    });

    // Pipe request stream to busboy
    const stream = c.req.raw.body;
    if (stream) {
      const reader = stream.getReader();
      const processStream = async () => {
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) {
              bb.end();
              break;
            }
            bb.write(value);
          }
        } catch (error) {
          logger.error('Stream processing error:', { 
            error: error instanceof Error ? error.message : String(error) 
          });
          bb.end();
        }
      };
      processStream();
    } else {
      bb.end();
    }
  });
});

// Health check endpoint
app.get('/health', async (c: Context) => {
  // Get user ID from header (TODO: Replace with proper auth when implemented)
  const userId = c.req.header('x-user-id') || 'default-user';
  
  // Check if user has Google Drive configured
  const credentialService = Container.getInstance().getCredentialService();
  const hasGoogleDrive = await credentialService.getActiveCredential(userId, 'google_drive')
    .then(cred => !!cred)
    .catch(() => false);
  
  return c.json({
    status: 'ok',
    userId,
    googleDriveConfigured: hasGoogleDrive,
    timestamp: new Date().toISOString(),
  });
});

// OAuth2 callback endpoint for Google authentication
app.get('/oauth2/callback', async (c: Context) => {
  const code = c.req.query('code');
  const state = c.req.query('state'); // Should contain userId and clientId/clientSecret
  
  if (!code || !state) {
    return c.json({ error: 'Missing code or state parameter' }, 400);
  }
  
  try {
    // Parse state to get userId and OAuth credentials
    const { userId, clientId, clientSecret } = JSON.parse(Buffer.from(state, 'base64').toString());
    
    if (!clientId || !clientSecret) {
      return c.json({ error: 'Missing OAuth client credentials' }, 400);
    }
    
    // Exchange code for tokens using user-provided credentials
    const oauth2Client = new google.auth.OAuth2(
      clientId,
      clientSecret,
      `${c.req.header('origin') || 'http://localhost:3100'}/api/v1/workflow-execution/oauth2/callback`
    );
    
    const { tokens } = await oauth2Client.getToken(code);
    
    // Save credentials for user
    const credentialService = Container.getInstance().getCredentialService();
    await credentialService.createCredential({
      userId,
      service: 'google_drive',
      type: 'oauth2',
      name: 'Google Drive (OAuth2)',
      data: {
        clientId,
        clientSecret,
        refreshToken: tokens.refresh_token || undefined,
        accessToken: tokens.access_token || undefined,
      },
      expiresAt: tokens.expiry_date ? new Date(tokens.expiry_date) : undefined,
    });
    
    // Redirect to success page
    const webUrl = c.req.header('origin')?.replace(':3100', ':5173') || 'http://localhost:5173';
    return c.redirect(`${webUrl}/settings/credentials?success=true`);
  } catch (error) {
    logger.error('OAuth2 callback error:', { 
      error: error instanceof Error ? error.message : String(error) 
    });
    const webUrl = c.req.header('origin')?.replace(':3100', ':5173') || 'http://localhost:5173';
    return c.redirect(`${webUrl}/settings/credentials?error=auth_failed`);
  }
});

// Generate OAuth2 authorization URL
// Note: This endpoint is no longer used as users provide their own OAuth credentials
// Keeping for backward compatibility but returns an error
app.get('/oauth2/authorize', async (c: Context) => {
  return c.json({ 
    error: 'OAuth2 flow requires user-provided credentials. Please enter your Google Cloud OAuth2 credentials manually in the settings.',
    instructions: 'Visit https://console.cloud.google.com to create OAuth2 credentials for your project.'
  }, 400);
});

export default app;