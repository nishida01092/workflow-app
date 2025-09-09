import crypto from 'crypto';
import type { ICredentialRepository } from '../repository/interfaces/credential.repository';
import type { Credential, CreateCredentialInput, CredentialData } from '../entity/credential';
import { env } from '../config/env';
import { logger } from '../utils/logger';

export interface ICredentialService {
  createCredential(input: CreateCredentialInput): Promise<Credential>;
  getCredential(credentialId: string, userId: string): Promise<Credential | null>;
  getUserCredentials(userId: string): Promise<Credential[]>;
  getActiveCredential(userId: string, service: string): Promise<Credential | null>;
  updateCredential(credentialId: string, userId: string, updates: any): Promise<Credential>;
  deleteCredential(credentialId: string, userId: string): Promise<void>;
  decryptCredentialData(credential: Credential): CredentialData;
  validateGoogleDriveCredentials(credential: Credential): Promise<boolean>;
}

export class CredentialService implements ICredentialService {
  private encryptionKey: Buffer;
  private algorithm = 'aes-256-gcm';

  constructor(private credentialRepository: ICredentialRepository) {
    // Use encryption key from environment or generate one
    const key = env.CREDENTIAL_ENCRYPTION_KEY || env.ENCRYPTION_KEY || 'default-encryption-key-change-in-production';
    this.encryptionKey = crypto.createHash('sha256').update(key).digest();
  }

  async createCredential(input: CreateCredentialInput): Promise<Credential> {
    // Encrypt sensitive data before storing
    const encryptedData = this.encryptData(input.data);
    
    const credentialInput: CreateCredentialInput = {
      ...input,
      data: encryptedData,
    };

    const credential = await this.credentialRepository.create(credentialInput);
    
    logger.info('Credential created', {
      credentialId: credential.id,
      userId: credential.userId,
      service: credential.service,
    });

    // Return with decrypted data
    return {
      ...credential,
      data: this.decryptData(credential.data),
    };
  }

  async getCredential(credentialId: string, userId: string): Promise<Credential | null> {
    const credential = await this.credentialRepository.findById(credentialId);
    
    if (!credential || credential.userId !== userId) {
      return null;
    }

    // Check if expired
    if (credential.expiresAt && credential.expiresAt < new Date()) {
      logger.warn('Credential expired', { credentialId });
      await this.credentialRepository.update(credentialId, { isActive: false });
      return null;
    }

    return {
      ...credential,
      data: this.decryptData(credential.data),
    };
  }

  async getUserCredentials(userId: string): Promise<Credential[]> {
    const credentials = await this.credentialRepository.findByUserId(userId);
    
    return credentials.map((credential) => ({
      ...credential,
      data: this.decryptData(credential.data),
    }));
  }

  async getActiveCredential(userId: string, service: string): Promise<Credential | null> {
    const credential = await this.credentialRepository.findActiveByUserAndService(userId, service);
    
    if (!credential) {
      return null;
    }

    // Mark as used
    await this.credentialRepository.markAsUsed(credential.id);

    return {
      ...credential,
      data: this.decryptData(credential.data),
    };
  }

  async updateCredential(credentialId: string, userId: string, updates: any): Promise<Credential> {
    const credential = await this.credentialRepository.findById(credentialId);
    
    if (!credential || credential.userId !== userId) {
      throw new Error('Credential not found or unauthorized');
    }

    // Encrypt data if provided
    if (updates.data) {
      updates.data = this.encryptData(updates.data);
    }

    const updated = await this.credentialRepository.update(credentialId, updates);
    
    return {
      ...updated,
      data: this.decryptData(updated.data),
    };
  }

  async deleteCredential(credentialId: string, userId: string): Promise<void> {
    const credential = await this.credentialRepository.findById(credentialId);
    
    if (!credential || credential.userId !== userId) {
      throw new Error('Credential not found or unauthorized');
    }

    await this.credentialRepository.delete(credentialId);
    
    logger.info('Credential deleted', {
      credentialId,
      userId,
      service: credential.service,
    });
  }

  decryptCredentialData(credential: Credential): CredentialData {
    return this.decryptData(credential.data);
  }

  async validateGoogleDriveCredentials(credential: Credential): Promise<boolean> {
    try {
      const data = this.decryptData(credential.data);
      
      if (credential.type === 'oauth2') {
        // Check if access token is still valid
        if (!data.accessToken) {
          return false;
        }
        
        // TODO: Make a test API call to Google Drive
        // For now, just check if token exists
        return true;
      } else if (credential.type === 'service_account') {
        // Validate service account key structure
        if (!data.serviceAccountKey) {
          return false;
        }
        
        try {
          const key = JSON.parse(data.serviceAccountKey);
          return !!(key.client_email && key.private_key);
        } catch {
          return false;
        }
      }
      
      return false;
    } catch (error) {
      logger.error('Failed to validate credentials', {
        credentialId: credential.id,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      return false;
    }
  }

  private encryptData(data: CredentialData): any {
    const sensitiveFields = [
      'accessToken',
      'refreshToken',
      'clientSecret',
      'serviceAccountKey',
      'apiKey',
      'secretAccessKey',
    ];

    const encrypted: any = { ...data };

    for (const field of sensitiveFields) {
      if (data[field as keyof CredentialData]) {
        const value = data[field as keyof CredentialData];
        if (typeof value === 'string') {
          encrypted[field] = this.encrypt(value);
        }
      }
    }

    return encrypted;
  }

  private decryptData(data: any): CredentialData {
    const decrypted: any = { ...data };

    const sensitiveFields = [
      'accessToken',
      'refreshToken',
      'clientSecret',
      'serviceAccountKey',
      'apiKey',
      'secretAccessKey',
    ];

    for (const field of sensitiveFields) {
      if (data[field] && typeof data[field] === 'string') {
        try {
          // Check if it's encrypted (has the expected format)
          if (data[field].includes(':')) {
            decrypted[field] = this.decrypt(data[field]);
          }
        } catch (error) {
          logger.error('Failed to decrypt field', {
            field,
            error: error instanceof Error ? error.message : 'Unknown error',
          });
        }
      }
    }

    return decrypted;
  }

  private encrypt(text: string): string {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(this.algorithm, this.encryptionKey, iv) as any;
    
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();
    
    return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
  }

  private decrypt(encrypted: string): string {
    const parts = encrypted.split(':');
    if (parts.length !== 3) {
      throw new Error('Invalid encrypted format');
    }

    const [ivHex, authTagHex, encryptedText] = parts;
    const iv = Buffer.from(ivHex!, 'hex');
    const authTag = Buffer.from(authTagHex!, 'hex');
    
    const decipher = crypto.createDecipheriv(this.algorithm, this.encryptionKey, iv) as any;
    decipher.setAuthTag(authTag);
    
    let decrypted = decipher.update(encryptedText!, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  }
}