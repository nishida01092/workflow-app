-- Create credentials table for storing user service credentials
CREATE TABLE IF NOT EXISTS credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  service VARCHAR(50) NOT NULL, -- 'google_drive', 'dropbox', 's3', etc.
  type VARCHAR(20) NOT NULL, -- 'oauth2', 'api_key', 'service_account', 'access_token'
  name VARCHAR(255) NOT NULL, -- User-friendly name
  data JSONB NOT NULL, -- Encrypted credential data
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_used TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  
  -- Ensure only one active credential per service per user
  CONSTRAINT unique_user_service_active UNIQUE (user_id, service, is_active)
);

-- Create indexes for efficient queries
CREATE INDEX idx_credentials_user_id ON credentials(user_id);
CREATE INDEX idx_credentials_service ON credentials(service);
CREATE INDEX idx_credentials_user_service ON credentials(user_id, service);
CREATE INDEX idx_credentials_active ON credentials(is_active) WHERE is_active = true;
CREATE INDEX idx_credentials_expires ON credentials(expires_at) WHERE expires_at IS NOT NULL;

-- Add trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_credentials_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER credentials_updated_at_trigger
BEFORE UPDATE ON credentials
FOR EACH ROW
EXECUTE FUNCTION update_credentials_updated_at();

-- Add comments for documentation
COMMENT ON TABLE credentials IS 'Stores encrypted external service credentials for users';
COMMENT ON COLUMN credentials.service IS 'External service identifier (google_drive, dropbox, s3, etc.)';
COMMENT ON COLUMN credentials.type IS 'Authentication type (oauth2, api_key, service_account, access_token)';
COMMENT ON COLUMN credentials.data IS 'Encrypted JSON containing service-specific credential data';
COMMENT ON COLUMN credentials.is_active IS 'Whether this credential is currently active (only one active per service per user)';
COMMENT ON COLUMN credentials.last_used IS 'Last time this credential was used in a workflow';