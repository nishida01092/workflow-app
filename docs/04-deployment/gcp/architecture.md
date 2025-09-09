# Google Cloud Platform アーキテクチャ

## システム構成図

```mermaid
graph TB
    subgraph "Internet"
        Users[Users]
        GitHub[GitHub]
    end

    subgraph "Google Cloud Platform"
        subgraph "Network Layer"
            LB[Cloud Load Balancer]
            CDN[Cloud CDN]
        end

        subgraph "Compute Layer"
            CR[Cloud Run<br/>API Service]
            CRW[Cloud Run<br/>Worker Service]
        end

        subgraph "Data Layer"
            CS[Cloud SQL<br/>PostgreSQL 15]
            PS[Cloud Pub/Sub<br/>Message Queue]
            GCS[Cloud Storage<br/>Images & Assets]
        end

        subgraph "Security & Management"
            SM[Secret Manager]
            IAM[Identity & Access Management]
            LOG[Cloud Logging]
            MON[Cloud Monitoring]
        end

        subgraph "CI/CD"
            CB[Cloud Build]
            AR[Artifact Registry]
        end
    end

    %% User Flow
    Users -->|HTTPS| CDN
    CDN -->|Cache Miss| LB
    LB -->|Route| CR

    %% API Connections
    CR -->|Query| CS
    CR -->|Publish| PS
    CR -->|Upload| GCS
    CR -->|Secrets| SM

    %% Worker Connections
    CRW -->|Subscribe| PS
    CRW -->|Process| GCS
    CRW -->|Update| CS
    CRW -->|Publish Events| PS
    CRW -->|Secrets| SM

    %% CI/CD Flow
    GitHub -->|Webhook| CB
    CB -->|Build| AR
    AR -->|Deploy| CR
    AR -->|Deploy| CRW

    %% Monitoring
    CR -->|Logs| LOG
    CRW -->|Logs| LOG
    CR -->|Metrics| MON
    CRW -->|Metrics| MON
```

## コンポーネント詳細

### 1. ネットワーク層

#### Cloud Load Balancer
- **役割**: HTTPS終端、負荷分散
- **設定**:
  - SSL証明書の管理
  - URLマップベースのルーティング
  - ヘルスチェック

#### Cloud CDN
- **役割**: 静的アセットのキャッシュ
- **設定**:
  - キャッシュポリシー
  - エッジロケーション

### 2. コンピュート層

#### Cloud Run (API Service)
- **スペック**:
  - CPU: 2 vCPU
  - Memory: 4GB
  - Min instances: 2
  - Max instances: 100
  - Concurrency: 1000
- **環境変数**:
  - Database connection
  - Message queue connection
  - GCS bucket names
  - Service accounts

#### Cloud Run (Worker Service)
- **スペック**:
  - CPU: 4 vCPU
  - Memory: 8GB
  - Min instances: 1
  - Max instances: 50
  - Concurrency: 1
  - Request timeout: 60 minutes
- **特徴**:
  - CPU always allocated
  - 長時間実行のジョブに対応

### 3. データ層

#### Cloud SQL for PostgreSQL
- **スペック**:
  - Version: PostgreSQL 15
  - Instance type: db-n1-standard-2
  - Storage: 100GB SSD
  - High Availability: 有効
  - Backup: 毎日自動バックアップ
- **接続**:
  - Private IP
  - Cloud SQL Proxy
  - Connection pooling

#### Cloud Pub/Sub
- **トピック**:
  - `image-processing`: 画像処理タスクキュー
  - `workflow-events`: ワークフローイベントストリーム
  - `dead-letter`: デッドレターキュー
- **サブスクリプション**:
  - Pull型: Workerサービス用
  - Push型: APIサービスへのイベント通知
- **設定**:
  - Exactly Once Delivery
  - メッセージ保持: 24時間
  - 最大再試行: 5回

#### Cloud Storage
- **バケット構成**:
  - `workflow-app-uploads`: ユーザーアップロード
  - `workflow-app-processed`: 処理済み画像
  - `workflow-app-temp`: 一時ファイル
- **設定**:
  - Lifecycle policies
  - CORS configuration
  - Signed URLs for direct upload

### 4. セキュリティ

#### Secret Manager
- **管理対象**:
  - Database credentials
  - API keys
  - JWT secrets
  - OAuth credentials

#### IAM
- **サービスアカウント**:
  - `api-service@`: Cloud Run API
  - `worker-service@`: Cloud Run Worker
  - `ci-cd@`: Cloud Build
- **ロール**:
  - Least privilege principle
  - Workload Identity

### 5. モニタリング

#### Cloud Logging
- **ログ収集**:
  - Application logs
  - Access logs
  - Error logs
- **保持期間**: 30日

#### Cloud Monitoring
- **メトリクス**:
  - Request latency
  - Error rate
  - CPU/Memory usage
  - Database connections
- **アラート**:
  - SLO違反
  - エラー率上昇
  - リソース使用率

## ネットワーク設計

### VPC 構成
```
VPC: workflow-app-vpc (10.0.0.0/16)
├── Subnet: api-subnet (10.0.1.0/24)
│   └── Cloud Run (VPC Connector)
├── Subnet: data-subnet (10.0.2.0/24)
│   ├── Cloud SQL
│   └── Memorystore
└── Subnet: worker-subnet (10.0.3.0/24)
    └── Cloud Run Worker (VPC Connector)
```

### セキュリティグループ
- **Ingress**: Cloud Runからのみ許可
- **Egress**: 必要最小限のポートのみ

## スケーリング戦略

### 水平スケーリング
- **Cloud Run**: リクエストベースの自動スケーリング
- **メトリクス**: CPU使用率 > 60%

### 垂直スケーリング
- **Cloud SQL**: Read replicaの追加
- **Memorystore**: メモリサイズの増加

## コスト最適化

### 予想月額コスト
- Cloud Run: $100-200
- Cloud SQL: $150-200
- Cloud Pub/Sub: $40-60
- Cloud Storage: $20-30
- Load Balancer: $18
- **合計**: $330-480/月

### コスト削減策
1. **Committed Use Discounts**: 1年コミットで最大37%割引
2. **リソーススケジューリング**: 夜間は最小インスタンス数を削減
3. **ライフサイクルポリシー**: 古いファイルをNearline Storageへ

## 障害対応

### RTO/RPO
- **RTO** (Recovery Time Objective): 30分
- **RPO** (Recovery Point Objective): 1時間

### バックアップ戦略
1. **データベース**: 自動バックアップ + Point-in-time recovery
2. **アプリケーション**: Container images in Artifact Registry
3. **設定**: Infrastructure as Code (Terraform)

### フェイルオーバー手順
1. Cloud SQL HAフェイルオーバー (自動)
2. Cloud Runリージョン間フェイルオーバー (手動)
3. Pub/Subメッセージのデッドレターキューへの移動 (自動)