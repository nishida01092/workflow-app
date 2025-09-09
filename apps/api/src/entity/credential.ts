export interface Credential {
  id: string;
  userId: string;
  service: string; // 'google_drive', 'dropbox', 's3', etc.
  type: 'oauth2' | 'api_key' | 'service_account' | 'access_token';
  name: string; // User-friendly name for the credential
  data: CredentialData;
  isActive: boolean;
  lastUsed?: Date;
  createdAt: Date;
  updatedAt: Date;
  expiresAt?: Date;
}

export interface CredentialData {
  // OAuth2
  accessToken?: string;
  refreshToken?: string;
  tokenType?: string;
  expiresIn?: number;
  scope?: string;
  clientId?: string;
  clientSecret?: string;

  // Service Account
  serviceAccountKey?: string; // JSON key for service accounts

  // API Key
  apiKey?: string;

  // AWS/S3
  accessKeyId?: string;
  secretAccessKey?: string;
  region?: string;
  bucketName?: string;

  // Additional metadata
  metadata?: Record<string, any>;
  
  // Google Drive specific
  folderId?: string;
}

export interface CreateCredentialInput {
  userId: string;
  service: string;
  type: 'oauth2' | 'api_key' | 'service_account' | 'access_token';
  name: string;
  data: CredentialData;
  expiresAt?: Date;
}

export interface UpdateCredentialInput {
  name?: string;
  data?: Partial<CredentialData>;
  isActive?: boolean;
  expiresAt?: Date;
}