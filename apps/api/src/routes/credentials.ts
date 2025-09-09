import { Hono } from 'hono';
import { z } from 'zod';
import { Container } from '../config/container';
import { logger } from '../utils/logger';

const credentialsRouter = new Hono();

// Schema validations
const createCredentialSchema = z.object({
  service: z.string().min(1),
  type: z.enum(['oauth2', 'api_key', 'service_account', 'access_token']),
  name: z.string().min(1).max(255),
  data: z.record(z.any()),
  expiresAt: z.string().datetime().optional(),
});

const updateCredentialSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  data: z.record(z.any()).optional(),
  isActive: z.boolean().optional(),
});

// List user credentials
credentialsRouter.get('/', async (c) => {
  try {
    // TODO: Implement proper authentication
    const userId = c.req.header('x-user-id') || 'default-user';
    const service = c.req.query('service');
    
    const credentialService = Container.getInstance().getCredentialService();
    
    let credentials;
    if (service) {
      credentials = await credentialService.getUserCredentials(userId);
      credentials = credentials.filter((cred) => cred.service === service);
    } else {
      credentials = await credentialService.getUserCredentials(userId);
    }

    // Remove sensitive data from response
    const sanitized = credentials.map((cred) => ({
      id: cred.id,
      service: cred.service,
      type: cred.type,
      name: cred.name,
      isActive: cred.isActive,
      lastUsed: cred.lastUsed,
      createdAt: cred.createdAt,
      updatedAt: cred.updatedAt,
      expiresAt: cred.expiresAt,
    }));

    return c.json({ credentials: sanitized });
  } catch (error) {
    logger.error('Failed to list credentials', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return c.json({ error: 'Failed to list credentials' }, 500);
  }
});

// Get specific credential
credentialsRouter.get('/:id', async (c) => {
  try {
    // TODO: Implement proper authentication
    const userId = c.req.header('x-user-id') || 'default-user';
    const credentialId = c.req.param('id');
    
    const credentialService = Container.getInstance().getCredentialService();
    const credential = await credentialService.getCredential(credentialId, userId);
    
    if (!credential) {
      return c.json({ error: 'Credential not found' }, 404);
    }

    // Remove sensitive data from response
    const sanitized = {
      id: credential.id,
      service: credential.service,
      type: credential.type,
      name: credential.name,
      isActive: credential.isActive,
      lastUsed: credential.lastUsed,
      createdAt: credential.createdAt,
      updatedAt: credential.updatedAt,
      expiresAt: credential.expiresAt,
    };

    return c.json({ credential: sanitized });
  } catch (error) {
    logger.error('Failed to get credential', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return c.json({ error: 'Failed to get credential' }, 500);
  }
});

// Create new credential
credentialsRouter.post('/', async (c) => {
  try {
    // TODO: Implement proper authentication
    const userId = c.req.header('x-user-id') || 'default-user';
    const body = await c.req.json();
    
    const validated = createCredentialSchema.parse(body);
    
    const credentialService = Container.getInstance().getCredentialService();
    
    // Check if user already has an active credential for this service
    const existing = await credentialService.getActiveCredential(userId, validated.service);
    if (existing) {
      return c.json(
        { error: 'Active credential already exists for this service. Please deactivate it first.' },
        400
      );
    }
    
    const credential = await credentialService.createCredential({
      userId,
      ...validated,
      expiresAt: validated.expiresAt ? new Date(validated.expiresAt) : undefined,
    });

    logger.info('Credential created', {
      userId,
      credentialId: credential.id,
      service: credential.service,
    });

    // Remove sensitive data from response
    const sanitized = {
      id: credential.id,
      service: credential.service,
      type: credential.type,
      name: credential.name,
      isActive: credential.isActive,
      createdAt: credential.createdAt,
    };

    return c.json({ credential: sanitized }, 201);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Invalid request data', details: error.errors }, 400);
    }
    
    logger.error('Failed to create credential', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return c.json({ error: 'Failed to create credential' }, 500);
  }
});

// Update credential
credentialsRouter.patch('/:id', async (c) => {
  try {
    // TODO: Implement proper authentication
    const userId = c.req.header('x-user-id') || 'default-user';
    const credentialId = c.req.param('id');
    const body = await c.req.json();
    
    const validated = updateCredentialSchema.parse(body);
    
    const credentialService = Container.getInstance().getCredentialService();
    const credential = await credentialService.updateCredential(credentialId, userId, validated);

    logger.info('Credential updated', {
      userId,
      credentialId: credential.id,
    });

    // Remove sensitive data from response
    const sanitized = {
      id: credential.id,
      service: credential.service,
      type: credential.type,
      name: credential.name,
      isActive: credential.isActive,
      updatedAt: credential.updatedAt,
    };

    return c.json({ credential: sanitized });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Invalid request data', details: error.errors }, 400);
    }
    
    logger.error('Failed to update credential', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return c.json({ error: 'Failed to update credential' }, 500);
  }
});

// Delete credential
credentialsRouter.delete('/:id', async (c) => {
  try {
    // TODO: Implement proper authentication
    const userId = c.req.header('x-user-id') || 'default-user';
    const credentialId = c.req.param('id');
    
    const credentialService = Container.getInstance().getCredentialService();
    await credentialService.deleteCredential(credentialId, userId);

    logger.info('Credential deleted', {
      userId,
      credentialId,
    });

    return c.json({ message: 'Credential deleted successfully' });
  } catch (error) {
    logger.error('Failed to delete credential', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return c.json({ error: 'Failed to delete credential' }, 500);
  }
});

// Validate credential
credentialsRouter.post('/:id/validate', async (c) => {
  try {
    // TODO: Implement proper authentication
    const userId = c.req.header('x-user-id') || 'default-user';
    const credentialId = c.req.param('id');
    
    const credentialService = Container.getInstance().getCredentialService();
    const credential = await credentialService.getCredential(credentialId, userId);
    
    if (!credential) {
      return c.json({ error: 'Credential not found' }, 404);
    }

    let isValid = false;
    
    // Validate based on service type
    if (credential.service === 'google_drive') {
      isValid = await credentialService.validateGoogleDriveCredentials(credential);
    } else {
      // For other services, just check if required fields exist
      isValid = true; // TODO: Implement validation for other services
    }

    return c.json({ 
      valid: isValid,
      service: credential.service,
      type: credential.type,
    });
  } catch (error) {
    logger.error('Failed to validate credential', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return c.json({ error: 'Failed to validate credential' }, 500);
  }
});

export default credentialsRouter;