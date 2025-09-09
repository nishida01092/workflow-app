# Google Cloud Platform デプロイメントガイド

## 概要

このガイドでは、workflow-appプラットフォームをGoogle Cloud Platform (GCP)にデプロイする手順を説明します。

workflow-appは以下の技術スタックを使用しています：
- **APIサーバー**: Hono + TypeScript + Drizzle ORM (Cloud Run)
- **ワーカー**: Sharp + Google Cloud Pub/Sub (Cloud Run)
- **データベース**: PostgreSQL 15 (Cloud SQL)
- **メッセージング**: Google Cloud Pub/Sub
- **ストレージ**: Google Cloud Storage
- **ビルドツール**: pnpm + Turbo + esbuild
- **インフラ管理**: Terraform

## 前提条件

- GCPアカウントと請求が有効なプロジェクト
- gcloud CLIがインストール済み (最新版)
- Docker Desktop または Docker Engine
- Terraform >= 1.10.0
- pnpm >= 10.12.4
- Node.js >= 22.0.0
- Make コマンド（Makefileの実行用）

## デプロイメント手順

### 1. クイックスタート（Makefileを使用）

最も簡単な方法は、プロジェクトのMakefileコマンドを使用することです：

```bash
# 1. GCPとTerraformの初期化
make gcp-init

# 2. インフラストラクチャのデプロイ
make gcp-infrastructure

# 3. アプリケーションの完全デプロイ
make gcp-full-deploy
```

詳細な手順は以下のセクションを参照してください。

### 2. 詳細な環境準備

#### 2.1 GCPプロジェクトの設定

```bash
# GCPにログイン
make gcp-auth
# または手動で実行
gcloud auth login
gcloud auth application-default login

# プロジェクトとAPIの設定
make gcp-setup
# これは以下を実行します：
# - プロジェクトIDの設定
# - 必要なGCP APIの有効化
# - Terraform用のストレージバケット作成
```

### 2. アプリケーションの準備

#### 2.1 コードの変更

##### データベース接続の設定

現在のプロジェクトでは、本番環境と開発環境の両方でPostgreSQLを使用します：

```typescript
// apps/api/src/repository/db.ts
import postgres from 'postgres';
import { env } from '../config/env';

export function getDatabase() {
  if (!env.DATABASE_URL.startsWith('postgres://') && !env.DATABASE_URL.startsWith('postgresql://')) {
    throw new Error('Invalid DATABASE_URL. Must be a PostgreSQL connection string');
  }

  const sql = postgres(env.DATABASE_URL, {
    max: 10,
    idle_timeout: 30,
    connect_timeout: 10,
    transform: {
      undefined: null,
    }
  });
  
  return sql;
}
```

データベーススキーマの管理は`scripts/schema.sql`で行い、`make gcp-db-apply`コマンドで適用します。

##### メッセージングサービスの設定

現在のプロジェクトではGoogle Cloud Pub/Subを使用しています：

```typescript
// apps/api/src/services/pubsub.service.ts
import { PubSub } from '@google-cloud/pubsub';
import { IPubSubService } from '../interfaces/services/pubsub-service.interface';
import { logger } from '../config/logger';

export class PubSubService implements IPubSubService {
  private pubsub: PubSub;
  private topicName: string;

  constructor() {
    this.pubsub = new PubSub({
      projectId: process.env.GCP_PROJECT_ID,
    });
    this.topicName = `${process.env.GCP_PROJECT_ID}-image-processing`;
  }

  async publishMessage(data: any, attributes?: Record<string, string>): Promise<string> {
    try {
      const topic = this.pubsub.topic(this.topicName);
      
      const message = {
        jobId: crypto.randomUUID(),
        ...data,
        createdAt: new Date().toISOString(),
      };

      const messageBuffer = Buffer.from(JSON.stringify(message));
      const messageId = await topic.publishMessage({
        data: messageBuffer,
        attributes,
      });

      logger.info('Message published to Pub/Sub', { messageId, jobId: message.jobId });
      return message.jobId;
    } catch (error) {
      logger.error('Failed to publish message to Pub/Sub', error);
      throw error;
    }
  }

  async close(): Promise<void> {
    await this.pubsub.close();
  }
}
```

##### 依存性注入コンテナの設定

現在のプロジェクトではtsyringeの代わりにカスタムコンテナを使用しています：

```typescript
// apps/api/src/config/container.ts
export class Container {
  private static instance: Container;

  // Service instances
  private pubsubService: IPubSubService;

  private constructor() {
    // Initialize infrastructure services
    this.pubsubService = new PubSubService();

    // Initialize repositories and use cases...
  }

  static getInstance(): Container {
    if (!this.instance) {
      this.instance = new Container();
    }
    return this.instance;
  }

  getPubSubService(): IPubSubService {
    return this.pubsubService;
  }
}
```

#### 2.2 Dockerfileの構成確認

現在のDockerfileは既に最適化されています。API用Dockerfile:

```dockerfile
# apps/api/Dockerfile
# Build stage
FROM node:22-alpine AS builder

# Install pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

# Set working directory
WORKDIR /app

# Copy workspace files
COPY pnpm-lock.yaml ./
COPY pnpm-workspace.yaml ./
COPY package.json ./
COPY turbo.json ./

# Copy package files
COPY apps/api/package.json ./apps/api/
COPY packages/ ./packages/

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy source files and build
COPY . .
RUN pnpm run build --filter=@workflow-app/api...

# Build with esbuild
WORKDIR /app/apps/api
RUN pnpm run build:esbuild
RUN pnpm run typespec:compile

# Production stage
FROM node:22-alpine AS production

# Create non-root user
RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001

# Set working directory
WORKDIR /app

# Copy built application
COPY --from=builder --chown=nodejs:nodejs /app/apps/api/build ./apps/api/build
COPY --from=builder --chown=nodejs:nodejs /app/apps/api/package.json ./apps/api/

# Switch to non-root user
USER nodejs

# Expose port
EXPOSE 3100

# Set environment
ENV NODE_ENV=production

# Health check using the CLI healthcheck command
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD node /app/apps/api/build/cmd/cli.mjs healthcheck || exit 1

# Set working directory for the app
WORKDIR /app/apps/api

# Set the entrypoint to the CLI
ENTRYPOINT ["node", "build/cmd/cli.mjs"]

# Default command - starts the server
CMD ["server"]
```

### 3. インフラストラクチャのデプロイ

#### 3.1 Terraform設定

```bash
cd infrastructure/terraform/main

# 環境固有の設定ファイルを確認
# 開発環境の場合
ls tfvars/dev/
# -> backend-config.hcl  terraform.tfvars
```

```hcl
project_id  = "your-project-id"
region      = "asia-northeast1"
environment = "dev"
app_name    = "workflow-app"

# 開発環境向けの最小構成
cloud_run_api_config = {
  cpu               = "1"
  memory            = "2Gi"
  min_instances     = 0
  max_instances     = 5
  max_concurrency   = 50
  timeout_seconds   = 300
}

database_config = {
  tier                    = "db-f1-micro"
  disk_size              = 10
  disk_type              = "PD_SSD"
  availability_type      = "ZONAL"
  backup_start_time      = "02:00"
  point_in_time_recovery = false
}

# Pub/Sub設定
pubsub_config = {
  message_retention_duration = "86400s"  # 1 day
  ack_deadline_seconds      = 600        # 10 minutes
  max_delivery_attempts     = 5
  enable_dead_letter        = true
}

enable_monitoring = false
```

#### 3.2 Terraformの実行

Makefileを使用して簡単に実行できます：

```bash
# 1. GCPの初期化
export GCP_PROJECT_ID="workflow-app"
export ENVIRONMENT="dev"
make gcp-init

# 2. インフラストラクチャのデプロイ
make gcp-infrastructure

# 手動で実行する場合：
# cd infrastructure/terraform/main
# terraform init -backend-config="tfvars/dev/backend-config.hcl"
# terraform plan -var-file="tfvars/dev/terraform.tfvars"
# terraform apply -var-file="tfvars/dev/terraform.tfvars"
```

#### 3.3 出力値の確認

```bash
# 重要な出力値を確認
terraform output

# 環境変数として保存
export ARTIFACT_REGISTRY_URL=$(terraform output -raw artifact_registry_url)
export CLOUD_RUN_API_URL=$(terraform output -raw cloud_run_api_url)
```

### 4. アプリケーションのデプロイ

#### 4.1 Docker認証の設定

```bash
# Artifact Registryへの認証
gcloud auth configure-docker ${REGION}-docker.pkg.dev
```

#### 4.2 イメージのビルドとプッシュ

```bash
# APIイメージのビルド
docker build -f apps/api/Dockerfile -t ${ARTIFACT_REGISTRY_URL}/api:latest .

# Workerイメージのビルド
docker build -f apps/worker/Dockerfile -t ${ARTIFACT_REGISTRY_URL}/worker:latest .

# イメージのプッシュ
docker push ${ARTIFACT_REGISTRY_URL}/api:latest
docker push ${ARTIFACT_REGISTRY_URL}/worker:latest
```

#### 4.3 アプリケーションのデプロイ

Makefileを使用して簡単にデプロイできます：

```bash
# 完全デプロイメント
# (ビルド + プッシュ + デプロイ + マイグレーション + ヘルスチェック)
make gcp-full-deploy

# 順次実行する場合：
# 1. Docker認証とビルド
make gcp-docker-auth
make gcp-docker-build

# 2. デプロイ
make gcp-deploy

# 3. データベースマイグレーション (別ターミナルでプロキシ起動後)
make gcp-db-migrate

# 4. ヘルスチェック
make gcp-health
```

### 5. データベースの初期化

#### 5.1 マイグレーションの実行

データベースマイグレーションはMakefileコマンドで簡単に実行できます：

```bash
# ターミナル1: Cloud SQL Proxyを起動
make gcp-db-proxy

# ターミナル2: マイグレーションを実行
make gcp-db-migrate

# 手動で実行する場合：
# 1. Cloud SQL Proxyのインストール (初回のみ)
# curl -o cloud-sql-proxy https://storage.googleapis.com/cloud-sql-connectors/cloud-sql-proxy/v2.7.1/cloud-sql-proxy.darwin.amd64
# chmod +x cloud-sql-proxy
#
# 2. プロキシ起動
# ./cloud-sql-proxy --port 5432 $(cd infrastructure/terraform/main && terraform output -raw database_connection_name) &
#
# 3. スキーマ適用
# make gcp-db-apply
```

### 6. 動作確認

#### 6.1 ヘルスチェック

```bash
# APIエンドポイントの確認
make gcp-health

# 手動で実行する場合：
# curl $(cd infrastructure/terraform/main && terraform output -raw cloud_run_api_url)/health

# 期待される応答:
# {"status":"healthy","timestamp":"2024-01-20T10:00:00.000Z","database":"connected","pubsub":"connected"}
```

#### 6.2 基本的なテスト

```bash
# API URLを取得
API_URL=$(cd infrastructure/terraform/main && terraform output -raw cloud_run_api_url)

# ワークフロー作成のテスト
curl -X POST $API_URL/api/v1/workflows \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Workflow","description":"Initial test workflow","nodes":[],"edges":[]}'

# ワークフロー一覧の取得
curl $API_URL/api/v1/workflows
```

### 7. CI/CDパイプラインの設定

#### 7.1 Cloud Buildトリガーの作成

```yaml
# cloudbuild.yaml
steps:
  # APIイメージのビルド
  - name: 'gcr.io/cloud-builders/docker'
    args:
      - 'build'
      - '-f'
      - 'apps/api/Dockerfile'
      - '-t'
      - '${_REGION}-docker.pkg.dev/${PROJECT_ID}/${_REPOSITORY}/api:${SHORT_SHA}'
      - '-t'
      - '${_REGION}-docker.pkg.dev/${PROJECT_ID}/${_REPOSITORY}/api:latest'
      - '.'
  
  # イメージのプッシュ
  - name: 'gcr.io/cloud-builders/docker'
    args:
      - 'push'
      - '--all-tags'
      - '${_REGION}-docker.pkg.dev/${PROJECT_ID}/${_REPOSITORY}/api'
  
  # Cloud Runへのデプロイ
  - name: 'gcr.io/google.com/cloudsdktool/cloud-sdk'
    entrypoint: 'gcloud'
    args:
      - 'run'
      - 'deploy'
      - 'workflow-app-api-${_ENVIRONMENT}'
      - '--image'
      - '${_REGION}-docker.pkg.dev/${PROJECT_ID}/${_REPOSITORY}/api:${SHORT_SHA}'
      - '--region'
      - '${_REGION}'

substitutions:
  _REGION: asia-northeast1
  _REPOSITORY: workflow-app-dev
  _ENVIRONMENT: dev

options:
  logging: CLOUD_LOGGING_ONLY
```

### 8. モニタリングとログ

#### 8.1 ログの確認

Makefileコマンドで簡単にログを確認できます：

```bash
# APIサービスのログを表示
make gcp-logs-api

# Workerサービスのログを表示
make gcp-logs-worker

# エラーログのみ表示
make gcp-logs-errors

# 手動で実行する場合：
# gcloud logging read "resource.type=cloud_run_revision AND resource.labels.service_name=workflow-app-api-dev" --limit 50 --format json
# gcloud logging read "resource.type=cloud_run_revision AND severity>=ERROR" --limit 20
```

#### 8.2 メトリクスの確認

```bash
# Terraform出力を確認
make tf-output

# GCPコンソールで確認
# Cloud RunのメトリクスはGCPコンソールからアクセスできます
# https://console.cloud.google.com/run
```

### 9. トラブルシューティング

#### 一般的な問題と解決方法

1. **Cloud SQL接続エラー**
   ```bash
   # VPCコネクタの確認
   gcloud compute networks vpc-access connectors describe workflow-app-api-connector-dev \
     --region asia-northeast1
   ```

2. **権限エラー**
   ```bash
   # サービスアカウントの権限確認
   gcloud iam service-accounts get-iam-policy workflow-app-api-dev@${GCP_PROJECT_ID}.iam.gserviceaccount.com
   ```

3. **イメージプルエラー**
   ```bash
   # Artifact Registryの権限確認
   gcloud artifacts repositories get-iam-policy workflow-app-dev \
     --location asia-northeast1
   ```

4. **Pub/Subメッセージが処理されない**
   ```bash
   # Pub/Sub接続とサブスクリプションの確認
   make gcp-health
   
   # Workerログの確認
   make gcp-logs-worker
   
   # Pub/Subメトリクスの確認
   gcloud pubsub subscriptions describe workflow-app-image-processing-worker
   
   # 未処理メッセージの確認
   gcloud monitoring read \
     --filter='metric.type="pubsub.googleapis.com/subscription/num_undelivered_messages"'
   ```

### 10. クリーンアップ

開発環境が不要になった場合：

```bash
# すべてのGCPリソースを削除
make gcp-clean

# 手動で実行する場合：
# cd infrastructure/terraform/main
# terraform destroy -var-file="tfvars/${ENVIRONMENT}/terraform.tfvars"
#
# プロジェクトを完全に削除する場合 (注意)
# gcloud projects delete $GCP_PROJECT_ID
```

## 次のステップ

1. **本番環境の準備**
   - ドメインの設定
   - SSL証明書の設定
   - 高可用性の設定

2. **セキュリティの強化**
   - WAFの設定
   - VPC Service Controlsの設定
   - Binary Authorizationの設定

3. **パフォーマンスの最適化**
   - CDNの設定
   - データベースのチューニング
   - オートスケーリングの調整