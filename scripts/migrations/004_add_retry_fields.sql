-- Migration: Add retry fields to execution_steps table
-- Description: Add fields to support error retry mechanism with exponential backoff

-- Add retry-related columns to execution_steps table
ALTER TABLE execution_steps
ADD COLUMN IF NOT EXISTS retry_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS last_error TEXT,
ADD COLUMN IF NOT EXISTS next_retry_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS max_retries INTEGER DEFAULT 3;

-- Add index for finding steps that need retry
CREATE INDEX IF NOT EXISTS idx_execution_steps_retry 
ON execution_steps(status, next_retry_at) 
WHERE status IN ('retrying', 'pending');

-- Create table for tracking retry history
CREATE TABLE IF NOT EXISTS execution_step_retries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    step_id UUID NOT NULL REFERENCES execution_steps(id) ON DELETE CASCADE,
    attempt_number INTEGER NOT NULL,
    error_message TEXT,
    error_type VARCHAR(50),
    error_category VARCHAR(50),
    attempted_at TIMESTAMPTZ DEFAULT NOW(),
    delay_ms INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT unique_step_attempt UNIQUE(step_id, attempt_number)
);

-- Add index for querying retry history
CREATE INDEX IF NOT EXISTS idx_execution_step_retries_step_id 
ON execution_step_retries(step_id);

-- Add index for analyzing retry patterns
CREATE INDEX IF NOT EXISTS idx_execution_step_retries_error_type 
ON execution_step_retries(error_type, error_category);

-- Add comment to document the new columns
COMMENT ON COLUMN execution_steps.retry_count IS 'Number of times this step has been retried';
COMMENT ON COLUMN execution_steps.last_error IS 'Last error message encountered during execution';
COMMENT ON COLUMN execution_steps.next_retry_at IS 'Timestamp when the next retry should be attempted';
COMMENT ON COLUMN execution_steps.max_retries IS 'Maximum number of retry attempts allowed for this step';

COMMENT ON TABLE execution_step_retries IS 'History of retry attempts for workflow execution steps';
COMMENT ON COLUMN execution_step_retries.error_category IS 'Category of error: network, rate_limit, auth, validation, server, unknown';
COMMENT ON COLUMN execution_step_retries.delay_ms IS 'Delay in milliseconds before this retry attempt';