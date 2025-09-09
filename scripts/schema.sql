-- workflow-app Database Schema
-- This is the master schema file for workflow-app
-- Use this as the source of truth for database structure

-- Create ENUM types (with existence check for PostgreSQL compatibility)
DO $$ BEGIN
    CREATE TYPE "execution_status" AS ENUM('queued', 'processing', 'completed', 'failed', 'cancelled');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "job_status" AS ENUM('pending', 'processing', 'completed', 'failed');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "log_level" AS ENUM('debug', 'info', 'warn', 'error');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "system_log_level" AS ENUM('debug', 'info', 'warn', 'error', 'fatal');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "workflow_status" AS ENUM('draft', 'active', 'inactive');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Users table
CREATE TABLE IF NOT EXISTS "users" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "email" varchar(255) NOT NULL UNIQUE,
    "name" varchar(255),
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
);

-- Workflows table
CREATE TABLE IF NOT EXISTS "workflows" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "name" text NOT NULL,
    "description" text,
    "graph" jsonb NOT NULL,
    "version" integer DEFAULT 1 NOT NULL,
    "status" "workflow_status" DEFAULT 'draft' NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL,
    "published_at" timestamp,
    "created_by" text NOT NULL
);

-- Executions table
CREATE TABLE IF NOT EXISTS "executions" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "workflow_id" uuid NOT NULL,
    "status" "execution_status" DEFAULT 'queued' NOT NULL,
    "trigger" jsonb NOT NULL,
    "error" jsonb,
    "started_at" timestamp DEFAULT now() NOT NULL,
    "completed_at" timestamp
);

-- Execution steps table
CREATE TABLE IF NOT EXISTS "execution_steps" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "execution_id" uuid NOT NULL,
    "node_id" text NOT NULL,
    "status" "execution_status" DEFAULT 'queued' NOT NULL,
    "input" jsonb NOT NULL,
    "output" jsonb,
    "error" text,
    "started_at" timestamp DEFAULT now() NOT NULL,
    "completed_at" timestamp
);

-- Jobs table
CREATE TABLE IF NOT EXISTS "jobs" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "workflow_id" uuid NOT NULL,
    "execution_id" uuid,
    "user_id" text NOT NULL,
    "status" "job_status" DEFAULT 'pending' NOT NULL,
    "job_type" text NOT NULL,
    "input_data" jsonb NOT NULL,
    "output_data" jsonb,
    "error" text,
    "message_id" text,
    "priority" integer DEFAULT 0,
    "attempt_count" integer DEFAULT 0,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "started_at" timestamp,
    "completed_at" timestamp,
    "updated_at" timestamp DEFAULT now() NOT NULL
);

-- Execution logs table
CREATE TABLE IF NOT EXISTS "execution_logs" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "execution_id" uuid NOT NULL,
    "node_id" text,
    "level" "log_level" DEFAULT 'info' NOT NULL,
    "message" text NOT NULL,
    "metadata" jsonb,
    "timestamp" timestamp DEFAULT now() NOT NULL
);

-- System logs table
CREATE TABLE IF NOT EXISTS "system_logs" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "component" text NOT NULL,
    "level" "system_log_level" DEFAULT 'info' NOT NULL,
    "message" text NOT NULL,
    "error" jsonb,
    "context" jsonb,
    "timestamp" timestamp DEFAULT now() NOT NULL,
    "request_id" text
);

-- Add foreign key constraints (with existence check)
DO $$ BEGIN
    ALTER TABLE "execution_steps" ADD CONSTRAINT "execution_steps_execution_id_executions_id_fk" 
        FOREIGN KEY ("execution_id") REFERENCES "executions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "executions" ADD CONSTRAINT "executions_workflow_id_workflows_id_fk" 
        FOREIGN KEY ("workflow_id") REFERENCES "workflows"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "execution_logs" ADD CONSTRAINT "execution_logs_execution_id_executions_id_fk" 
        FOREIGN KEY ("execution_id") REFERENCES "executions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS "users_email_idx" ON "users" ("email");
CREATE INDEX IF NOT EXISTS "users_created_at_idx" ON "users" ("created_at");
CREATE INDEX IF NOT EXISTS "execution_logs_execution_id_idx" ON "execution_logs" ("execution_id");
CREATE INDEX IF NOT EXISTS "execution_logs_timestamp_idx" ON "execution_logs" ("timestamp");
CREATE INDEX IF NOT EXISTS "execution_logs_level_idx" ON "execution_logs" ("level");
CREATE INDEX IF NOT EXISTS "system_logs_component_idx" ON "system_logs" ("component");
CREATE INDEX IF NOT EXISTS "system_logs_timestamp_idx" ON "system_logs" ("timestamp");
CREATE INDEX IF NOT EXISTS "system_logs_level_idx" ON "system_logs" ("level");
CREATE INDEX IF NOT EXISTS "system_logs_request_id_idx" ON "system_logs" ("request_id");