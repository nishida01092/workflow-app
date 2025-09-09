# workflow-app Node実装計画書

**作成日**: 2025年8月20日
**バージョン**: 2.0.0
**ステータス**: 実装中
**最終更新**: 2025年8月21日 - 統合ノード設計への移行

## 目次
1. [概要](#概要)
2. [統合ノード設計原則](#統合ノード設計原則)
3. [Node実装ロードマップ](#node実装ロードマップ)
4. [詳細仕様](#詳細仕様)
5. [外部サービス統合戦略](#外部サービス統合戦略)
6. [実装優先順位](#実装優先順位)
7. [技術的考察](#技術的考察)

## 概要

本ドキュメントは、workflow-appプラットフォームにおける統合ノード設計に基づく包括的な実装計画を定義します。従来の機能別分類から、サービス中心の統合ノード設計へ移行し、より直感的で保守性の高いシステムを実現します。

### 基本方針
- **サービス統合**: 一つのサービスを一つのノードで完結
- **プライバシーファースト**: 画像データは処理後即座に破棄
- **動的構成**: モードに応じたポート・パラメータの動的変更
- **拡張性重視**: プラグイン形式で新規統合ノードを容易に追加
- **型安全性**: TypeScriptによる厳密な型定義とモード間の型保証

## 統合ノード設計原則

### 1. ノードの新分類

| カテゴリ | 説明 | 実装方式 | 例 |
|---------|------|---------|-----|
| **Service Nodes** | 外部サービスの全機能を統合したノード | `BaseUnifiedNode` | Google Drive, Slack, Shopify |
| **Processing Nodes** | 画像処理・変換専門ノード（外部サービス非依存） | `BaseNode` | Resize, Watermark, Composite |
| **AI Service Nodes** | AI/MLサービスを統合したノード | `BaseUnifiedNode` | OpenAI, Stable Diffusion |
| **Utility Nodes** | 条件分岐・フロー制御等のユーティリティ | `BaseNode` | Conditional, Loop, Cache |

### 2. アクションベース設計 (Action-Based Architecture)

ユーザーが「モード」という技術的概念を意識せず、直感的に操作できる設計。

#### 機能グループ
| グループ | 説明 | 例 | ポート特性 |
|----------|------|-----|------------|
| **Triggers** | ワークフローを開始するイベント | Slackメンション、ファイル追加、Webhook | 出力ポートのみ |
| **Actions** | データに対する操作 | メッセージ送信、ファイルアップロード | 入出力ポート |
| **Queries** | データの取得・検索 | 履歴取得、ユーザー情報、ファイルリスト | 入出力ポート |
| **Monitors** | 継続的な監視 | プレゼンス監視、アクティビティ追跡 | 設定入力、イベント出力 |

#### 複数機能の同時利用
```
[Slack 統合ノード]
├─ Triggers
│  ├─ 🔔 On Mention → [mention_data]
│  ├─ 📎 On File Upload → [file_data]
│  └─ ⚡ On Command → [command_data]
├─ Actions
│  ├─ 💬 Send Message ← [text] → [result]
│  └─ 📤 Upload File ← [file] → [url]
└─ Queries
   └─ 🔍 Get History ← [config] → [messages]
```

### 3. 統合ノード設計の核心原則

#### 「1サービス = 1ノード」ルール
- **統合前**: Slack通知、Slackファイルアップロード、Slackメッセージ取得→別々のノード
- **統合後**: Slack統合ノード（複数機能を同時に利用可能）

#### 動的ポートシステム
```typescript
interface UnifiedNodeConfig {
  service: string;
  enabledFeatures: {
    triggers?: TriggerConfig[];
    actions?: ActionConfig[];
    queries?: QueryConfig[];
    monitors?: MonitorConfig[];
  };
}

// 各機能が独立したポートを持つ
interface FeaturePort {
  id: string;
  type: 'trigger' | 'action' | 'query' | 'monitor';
  name: string;
  inputs?: PortDefinition[];
  outputs?: PortDefinition[];
}
```

#### ユーザー体験の向上
- **直感的な操作**: 「送る」「受け取る」といった具体的なアクションを選択
- **柔軟な構成**: 1つのノードで複数のトリガーやアクションを設定可能
- **ビジュアルフィードバック**: 各機能が独立したポートとして表示

### 4. データフロー原則
- すべてのノードは非同期処理（Promise/async-await）
- ストリーミング処理対応（大容量ファイル対応）
- メモリ効率を考慮したバッファ管理
- エラーハンドリングとリトライ機構

## Node実装ロードマップ

### Phase 1: Core Service Integration (MVP)
すべての機能を統合サービスノードとして実装

#### 1.1 ストレージサービス統合ノード
| Node名 | 利用可能な機能 | 認証方式 | ステータス |
|--------|--------------|----------|-----------|
| **google-drive** | Triggers(ファイル追加/変更), Actions(アップロード/移動/削除), Queries(ファイル一覧/検索) | OAuth2 / Service Account | ✅ 実装済み |
| **user-files** | Actions(アップロード/ダウンロード), Display(プレビュー), Input(カメラ撮影/クリップボード) | Session Based | 📋 計画中 |
| **aws-s3** | Triggers(S3イベント), Actions(アップロード/ダウンロード), Queries(オブジェクト一覧) | Access Key/Secret | 📋 計画中 |

#### 1.2 AI画像処理サービス統合ノード（ユーザーAPIキー使用）
| Node名 | サポートモード | 提供サービス例 | 必要な認証 |
|--------|--------------|------------|-----------|
| **cloudinary** | transform(resize, crop, effects, optimize) | Cloudinary | API Key + Secret |
| **imgix** | transform(resize, enhance, effects) | imgix | API Key |
| **bannerbear** | transform(template, composite, auto-generate) | Bannerbear | API Key |
| **remove-bg** | transform(background-remove, replace) | Remove.bg | API Key |
| **photopea-api** | transform(full-editing) | Photopea API | API Key |
| **canva-api** | transform(design, template) | Canva API | OAuth2 |

### Phase 2: Extended Service Integration
追加の統合サービスノード実装

#### 2.1 クラウドストレージ統合ノード
| Node名 | サポートモード | 認証方式 | 優先度 |
|--------|--------------|----------|--------|
| **dropbox** | trigger, input, output, transform | OAuth2 | 高 |
| **onedrive** | trigger, input, output, transform | OAuth2 | 中 |
| **box** | trigger, input, output, transform | OAuth2 | 中 |
| **google-cloud-storage** | trigger, input, output | Service Account | 高 |
| **azure-blob** | trigger, input, output, transform | Connection String | 中 |

#### 2.2 コミュニケーション統合ノード
| Node名 | 利用可能な機能グループ | 認証方式 | 優先度 |
|--------|----------------------|----------|--------|
| **slack** | Triggers(メンション/スラッシュコマンド/ファイル共有), Actions(メッセージ送信/ファイルアップロード), Queries(履歴取得/ユーザー情報), Monitors(プレゼンス) | Bot Token / OAuth2 | 高 |
| **discord** | Triggers(コマンド/メッセージ), Actions(メッセージ送信/Embed作成), Queries(チャンネル情報), Monitors(プレゼンス) | Bot Token / OAuth2 | 中 |
| **teams** | Triggers(Webhook), Actions(メッセージ送信/カード作成), Queries(チーム情報) | Webhook / OAuth2 | 中 |
| **email** | Triggers(メール受信), Actions(メール送信/テンプレート送信), Queries(メールボックス検索) | SMTP/IMAP/OAuth2 | 高 |
| **line** | Triggers(Webhook), Actions(メッセージ送信/リッチメッセージ/Push通知) | Channel Access Token | 中 |
| **telegram** | Triggers(コマンド/インラインクエリ), Actions(メッセージ送信), Queries(チャット情報) | Bot Token | 低 |

#### 2.3 ソーシャルメディア統合ノード
| Node名 | サポートモード | 主な機能 | 認証方式 | 優先度 |
|--------|--------------|----------|----------|--------|
| **twitter-x** | input, output, monitor | ツイート投稿、メディアアップロード、タイムライン取得、メンション監視 | OAuth2 | 中 |
| **instagram** | input, output | 投稿作成、ストーリー投稿、メディア取得、インサイト取得 | OAuth2 / Graph API | 低 |
| **facebook** | input, output, monitor | 投稿作成、ページ管理、アルバム管理、インサイト監視 | OAuth2 / Graph API | 低 |
| **pinterest** | input, output | ピン作成、ボード管理、画像検索 | OAuth2 | 低 |
| **linkedin** | output | 投稿作成、記事公開、企業ページ更新 | OAuth2 | 低 |

### Phase 3: AI/ML Service Integration
AI/機械学習サービスの統合ノード実装

#### 3.1 AI Vision統合ノード
| Node名 | サポートモード | 機能 | 認証方式 |
|--------|--------------|------|----------|
| **openai** | input(vision), output(dall-e), transform(edit) | GPT-4V分析、DALL-E生成 | API Key |
| **google-ai** | input(vision), output(imagen), transform(enhance) | Cloud Vision、Imagen | Service Account |
| **aws-ai** | input(rekognition), transform(textract) | Rekognition、Textract | Access Key |
| **azure-ai** | input(vision), output(dall-e), transform(enhance) | Computer Vision、DALL-E | API Key |

#### 3.2 画像生成統合ノード
| Node名 | サポートモード | 機能 | 認証方式 |
|--------|--------------|------|----------|
| **stable-diffusion** | output(generate), transform(img2img) | 画像生成、画像変換 | API Key |
| **midjourney** | output(generate), transform(variation) | 画像生成、バリエーション | Discord Token |
| **leonardo-ai** | output(generate), transform(enhance) | 画像生成、高画質化 | API Key |

#### 3.3 特殊処理統合ノード
| Node名 | サポートモード | 機能 | 認証方式 |
|--------|--------------|------|----------|
| **background-ai** | transform(remove, replace) | 背景除去・置換 | API Key |
| **upscale-ai** | transform(enhance, restore) | 高解像度化、復元 | API Key |
| **moderation-ai** | input(detect), transform(blur) | コンテンツ検出・処理 | API Key |

### Phase 4: CMS/Platform Integration
CMS・ECプラットフォーム統合ノード群

#### 4.1 CMS統合ノード
| Node名 | サポートモード | 主な機能 | 認証方式 | 優先度 |
|--------|--------------|----------|----------|--------|
| **wordpress** | input, output, transform | メディアライブラリ管理、投稿作成、画像最適化、バックアップ | REST API / XML-RPC | 高 |
| **contentful** | input, output, transform | アセット管理、エントリー作成、ローカライゼーション | Management API | 中 |
| **strapi** | input, output, transform | メディア管理、コンテンツ作成、カスタムフィールド | REST API / GraphQL | 中 |
| **ghost** | input, output | 画像アップロード、投稿作成、メンバー管理 | Admin API | 低 |
| **directus** | input, output, transform | ファイル管理、コレクション操作、フロー実行 | REST API / GraphQL | 低 |

#### 4.2 ECプラットフォーム統合ノード
| Node名 | サポートモード | 主な機能 | 認証方式 | 優先度 |
|--------|--------------|----------|----------|--------|
| **shopify** | input, output, transform | 商品画像管理、バリアント画像、メタフィールド更新 | Admin API / Storefront API | 高 |
| **woocommerce** | input, output, transform | 商品画像管理、ギャラリー更新、カテゴリ画像 | REST API | 中 |
| **bigcommerce** | input, output | 商品画像管理、カタログ更新 | REST API | 低 |
| **magento** | input, output, transform | メディアギャラリー、商品画像、カテゴリ管理 | REST API / GraphQL | 低 |

### Phase 5: SMS/Notification Services
通知サービス統合ノード群

#### 5.1 SMS/通知サービス統合ノード
| Node名 | サポートモード | 主な機能 | 認証方式 | 優先度 |
|--------|--------------|----------|----------|--------|
| **twilio** | trigger, output | SMS送信、MMS送信、WhatsApp、音声通話 | Account SID / Auth Token | 中 |
| **sendgrid** | output, monitor | メール送信、テンプレート管理、配信追跡 | API Key | 中 |
| **pushover** | output | プッシュ通知、優先度設定、添付ファイル | App Token / User Key | 低 |
| **pushbullet** | output | デバイス間通知、ファイル送信 | Access Token | 低 |

### Phase 6: Advanced Processing
高度な処理ノード群（外部サービス非依存）

#### 6.1 Composite Operations
| Node名 | 機能 | パラメータ |
|--------|------|-----------|
| **watermark** | 透かし追加 | image, position, opacity |
| **composite** | 画像合成 | images[], blend, gravity |
| **collage** | コラージュ作成 | images[], layout, spacing |
| **sprite-sheet** | スプライトシート生成 | images[], columns, rows |
| **gif-create** | GIFアニメーション作成 | images[], delay, loop |

#### 6.2 Analytics Nodes
| Node名 | 機能 | 出力 |
|--------|------|------|
| **image-analysis** | 画像解析 | metadata, histogram, dominant colors |
| **quality-score** | 品質スコア算出 | score, metrics |
| **similarity-check** | 類似度チェック | similarity percentage |
| **duplicate-detection** | 重複検出 | hash, duplicates |

#### 6.3 Utility Nodes
| Node名 | 機能 | パラメータ |
|--------|------|-----------|
| **conditional** | 条件分岐 | condition, true_path, false_path |
| **loop** | ループ処理 | iterations, batch_size |
| **batch-processor** | バッチ処理 | images[], parallel |
| **rate-limiter** | レート制限 | requests_per_second |
| **cache** | キャッシュ処理 | ttl, storage |
| **logger** | ログ出力 | level, format |
| **error-handler** | エラーハンドリング | retry, fallback |

## 外部サービス統合戦略

### 統合ノード認証アーキテクチャ

```typescript
interface UnifiedServiceCredentials {
  serviceType: 'oauth2' | 'api_key' | 'service_account' | 'basic_auth';
  encryptedData: string; // AES-256-GCM暗号化
  expiresAt?: Date;
  refreshToken?: string;
  scope?: string[];
  // 機能グループ別スコープ
  featureScopes?: {
    triggers?: string[];
    actions?: string[];
    queries?: string[];
    monitors?: string[];
  };
}

interface UnifiedNodeServiceConfig {
  nodeId: string;
  service: string;
  credentials: UnifiedServiceCredentials;
  // 機能別設定
  featureConfigs?: {
    [featureId: string]: {
      rateLimits?: RateLimitConfig;
      retryPolicy?: RetryConfig;
      permissions?: string[];
    };
  };
}
```

### セキュリティ考慮事項

1. **認証情報の暗号化**
   - AES-256-GCM による暗号化
   - Google Cloud Secret Manager での鍵管理
   - 定期的な鍵ローテーション

2. **アクセス制御**
   - 最小権限の原則
   - サービスごとのスコープ制限
   - 一時的なアクセストークン使用

3. **監査ログ**
   - すべての外部API呼び出しをログ記録
   - アクセスパターンの監視
   - 異常検知アラート

### エラーハンドリング戦略

```typescript
interface ErrorHandlingStrategy {
  retryAttempts: number;
  retryDelay: number; // ms
  exponentialBackoff: boolean;
  fallbackAction?: 'skip' | 'default' | 'error';
  circuitBreaker?: {
    threshold: number;
    timeout: number;
    halfOpenRequests: number;
  };
}
```

## 実装優先順位

### Priority 1: MVP必須機能（進行中）
1. **google-drive** - 統合Google Driveノード ✅ (実装済み)
2. **user-files** - ユーザーファイルノード（ブラウザアップロード/ダウンロード） 📋 (計画中)
3. **webhook** - Webhook統合ノード 🚧 (移行中)
4. **cloudinary** - Cloudinary統合ノード（画像処理API） 📋 (計画中)
5. **openai** - OpenAI統合ノード（Vision + DALL-E） 📋 (計画中)
6. **slack** - Slack統合ノード（全機能統合） 📋 (計画中)

### Priority 2: コアコミュニケーション統合（1週間）
1. **email** - Email統合ノード（SMTP/IMAP/OAuth2）
2. **discord** - Discord統合ノード

### Priority 3: ストレージサービス統合（2週間）  
1. **aws-s3** - AWS S3統合ノード
2. **dropbox** - Dropbox統合ノード
3. **google-cloud-storage** - GCS統合ノード
4. **onedrive** - OneDrive統合ノード
5. **azure-blob** - Azure Storage統合ノード

### Priority 4: AI/画像処理サービス統合（1ヶ月）
1. **cloudinary** - Cloudinary統合ノード（画像処理API）
2. **openai** - OpenAI統合ノード（Vision + DALL-E）
3. **stable-diffusion** - Stable Diffusion統合ノード
4. **remove-bg** - Remove.bg統合ノード
5. **imgix** - imgix統合ノード

### Priority 5: EC/CMSプラットフォーム統合（2ヶ月）
1. **shopify** - Shopify統合ノード
2. **wordpress** - WordPress統合ノード
3. **contentful** - Contentful統合ノード
4. **woocommerce** - WooCommerce統合ノード

### Priority 6: ソーシャルメディア・その他統合（3ヶ月）
1. **twitter-x** - X(Twitter)統合ノード
2. **twilio** - Twilio統合ノード（SMS/WhatsApp）
3. **line** - LINE統合ノード
4. **teams** - Microsoft Teams統合ノード
5. その他ソーシャルメディア統合

## 技術的考察

### パフォーマンス最適化

#### 1. ストリーミング処理
```typescript
interface StreamProcessor {
  processStream(
    inputStream: ReadableStream,
    outputStream: WritableStream,
    options: ProcessOptions
  ): Promise<void>;
}
```

大容量ファイルに対してメモリ効率的な処理を実現：
- チャンク単位での処理
- バックプレッシャー対応
- プログレッシブレンダリング

#### 2. 並列処理
```typescript
interface ParallelProcessor {
  concurrency: number;
  queue: Queue<Task>;
  workers: Worker[];
  
  processBatch(tasks: Task[]): Promise<Result[]>;
}
```

複数画像の並列処理：
- Worker Threads活用
- 動的な並列度調整
- リソース使用量監視

#### 3. キャッシング戦略
```typescript
interface CacheStrategy {
  storage: 'memory' | 'gcs';
  ttl: number;
  maxSize: number;
  evictionPolicy: 'lru' | 'lfu' | 'fifo';
}
```

処理結果のキャッシング：
- 頻繁にアクセスされる画像のキャッシュ
- 中間処理結果の保存
- 分散キャッシュ対応

### スケーラビリティ考慮

#### 1. 水平スケーリング
- ステートレスなノード設計
- Cloud Pub/Sub による負荷分散
- Cloud Run の自動スケーリング（0からのスケール対応）

#### 2. レート制限
```typescript
interface RateLimiter {
  limit: number;
  window: 'second' | 'minute' | 'hour';
  strategy: 'fixed' | 'sliding' | 'token-bucket';
  
  async acquire(): Promise<void>;
  release(): void;
}
```

外部API制限への対応：
- トークンバケットアルゴリズム
- 適応的レート調整
- バースト処理対応

### 開発者体験（DX）の向上

#### 1. Node開発テンプレート
```bash
# 新規ノード作成コマンド
pnpm create-node --name my-custom-node --type processor --category "Custom"
```

#### 2. 自動テスト生成
```typescript
// ノードごとの自動テストスイート
describe('MyCustomNode', () => {
  testNodeInterface(MyCustomNode);
  testNodeValidation(MyCustomNode);
  testNodeExecution(MyCustomNode, fixtures);
});
```

#### 3. ローカル開発環境
```yaml
# docker-compose.yml
services:
  localstack:  # AWS サービスのローカルエミュレーション
  azurite:     # Azure Storage エミュレーター
  fake-gcs:    # GCS エミュレーター
```

### モニタリング・可観測性

#### 1. メトリクス収集
```typescript
interface NodeMetrics {
  executionTime: Histogram;
  successRate: Counter;
  errorRate: Counter;
  throughput: Gauge;
  memoryUsage: Gauge;
}
```

#### 2. トレーシング
- OpenTelemetry 統合
- 分散トレーシング
- パフォーマンスボトルネック検出

#### 3. ロギング
- 構造化ログ（JSON形式）
- ログレベル管理
- ログ集約・分析

## Node実装ガイドライン

### 1. ディレクトリ構造

#### 統合ノード (Unified Node)
```
packages/nodes/[service-name]/
├── src/
│   ├── index.ts                    # エクスポート
│   ├── [service]-unified-node.ts   # 統合ノード実装
│   ├── features/                   # 機能グループ別実装
│   │   ├── triggers/
│   │   │   ├── on-mention.ts
│   │   │   └── on-file-upload.ts
│   │   ├── actions/
│   │   │   ├── send-message.ts
│   │   │   └── upload-file.ts
│   │   ├── queries/
│   │   │   └── get-history.ts
│   │   └── monitors/
│   │       └── watch-presence.ts
│   ├── types.ts                    # 型定義
│   ├── auth.ts                     # 認証ロジック
│   └── client.ts                   # APIクライアント
├── tests/
│   ├── unit/                       # 単体テスト
│   │   └── [feature].test.ts
│   └── integration.test.ts         # 統合テスト
├── docs/
│   └── README.md                   # ドキュメント
├── package.json
└── tsconfig.json
```

#### 処理ノード (Processing Node)
```
packages/nodes/[node-name]/
├── src/
│   ├── index.ts           # エクスポート
│   ├── [node-name].ts     # ノード実装
│   ├── types.ts           # 型定義
│   └── utils.ts           # ユーティリティ
├── tests/
│   └── [node-name].test.ts
├── package.json
└── tsconfig.json
```

### 2. 統合ノード実装チェックリスト
- [ ] BaseUnifiedNodeクラスを継承
- [ ] 機能グループ定義（triggers, actions, queries, monitors）
- [ ] 動的ポート生成システムの実装
- [ ] 各機能の独立実装（execute[Feature]メソッド）
- [ ] 複数機能の同時実行サポート
- [ ] 共通認証処理の実装
- [ ] APIクライアントの共有化
- [ ] 機能別バリデーション
- [ ] エラーハンドリング（機能別）
- [ ] 単体テスト（各機能個別）
- [ ] 統合テスト（複数機能の組み合わせ）
- [ ] パフォーマンステスト
- [ ] セキュリティレビュー

### 3. コード品質基準
- TypeScript strict mode
- Biome によるフォーマット・リント
- 包括的な型定義
- エラーメッセージの国際化対応
- アクセシビリティ考慮

## まとめ

統合ノード設計による新しい実装計画により、workflow-appは以下を実現します：

1. **直感的なサービス統合**: 一つのサービスを一つのノードで完結させる統合設計
2. **動的な機能切り替え**: モードによる柔軟な動作変更と拡張性
3. **コードの再利用性**: 認証、APIクライアント、エラー処理の一元化
4. **優れた開発者体験**: 統一されたインターフェースと充実したツール
5. **段階的な移行**: 既存システムとの互換性を保ちながらの進化

### 統合ノード設計の利点
- **学習コストの削減**: ユーザーは各サービスに対して一つのノードを学習するだけ
- **保守性の向上**: コードの重複を排除し、メンテナンスを簡素化
- **拡張性の確保**: 新しいモードやサービスの追加が容易
- **エコシステムの構築**: サードパーティによる統合ノード開発の促進

この新しい設計パラダイムにより、workflow-appはより強力で使いやすい画像処理プラットフォームへと進化します。