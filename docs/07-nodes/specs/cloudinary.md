# Cloudinary 統合ノード仕様書

**バージョン**: 2.0.0  
**ステータス**: ✅ アクションベース実装  
**最終更新**: 2025-09-03  
**カテゴリ**: Image Processing  
**アーキテクチャ**: Action-based  

## 概要

Cloudinaryクラウド画像処理サービスとの連携を行うノード。ユーザーは技術的な「モード」を意識することなく、自然な言葉で表現されたアクションを選択して、画像のアップロード、変換、管理、監視などの操作を実行できます。

## Node Metadata

```typescript
interface CloudinaryNodeMetadata {
  id: 'cloudinary';
  name: 'Cloudinary';
  description: '画像処理とクラウド管理';
  version: '2.0.0';
  category: 'image-processing';
  icon: '☁️';
  actions: NodeAction[];
}
```

## Actions（アクション一覧）

### トリガーアクション

#### 1. 新しい画像を監視 (watch-new-uploads)
**Category**: Trigger  
**Internal Mode**: trigger  
**Description**: 新しい画像がアップロードされたらワークフローを開始  
**Icon**: 📸  

**Parameters**:
- `folder` (string): 監視するフォルダ
- `resourceType` (select): リソースタイプ ['image', 'video', 'raw', 'auto']
- `tags` (array): タグフィルタ
- `pollInterval` (number): ポーリング間隔（秒）

**Output**:
```typescript
{
  image: Buffer,           // 画像データ
  metadata: {
    publicId: string,
    url: string,
    secureUrl: string,
    format: string,
    width: number,
    height: number,
    bytes: number,
    resourceType: string,
    createdAt: Date,
    tags: string[],
    folder: string
  }
}

#### 2. タグ付けを検知 (watch-tagging)
**Category**: Trigger  
**Internal Mode**: trigger  
**Description**: 画像にタグが追加・削除されたら通知  
**Icon**: 🏷️  

**Parameters**:
- `tags` (array): 監視するタグ
- `action` (select): 監視するアクション ['added', 'removed', 'both']
- `resourceTypes` (array): リソースタイプ

**Output**:
```typescript
{
  publicId: string,
  resourceType: string,
  action: 'added' | 'removed',
  tags: string[],
  previousTags?: string[],
  url: string,
  timestamp: Date
}

### データ取得アクション

#### 3. 画像を取得 (get-image)
**Category**: Query  
**Internal Mode**: input  
**Description**: Cloudinaryから画像を取得  
**Icon**: 📥  

**Availability**:
- requiresInput: false
- canBeFirst: true
- canOutput: true

**Parameters**:
- `publicId` (string, required): Public ID
- `transformation` (object): 変換オプション
- `format` (select): 出力フォーマット ['jpg', 'png', 'webp', 'auto']
- `quality` (select): 品質 ['auto', 'best', 'good', 'eco', 'low']

**Output**:
```typescript
{
  image: Buffer,
  url: string,
  secureUrl: string,
  publicId: string,
  format: string,
  width: number,
  height: number,
  bytes: number,
  transformation?: string
}

#### 4. 画像リストを取得 (list-images)
**Category**: Query  
**Internal Mode**: input  
**Description**: フォルダ内の画像リストを取得  
**Icon**: 📋  

**Parameters**:
- `folder` (string): フォルダパス
- `maxResults` (number): 最大取得件数
- `resourceType` (select): リソースタイプ
- `tags` (array): タグフィルタ
- `sortBy` (select): ソート基準 ['created_at', 'uploaded_at', 'public_id']
- `direction` (select): ソート方向 ['asc', 'desc']

**Output**:
```typescript
{
  images: Array<{
    publicId: string,
    url: string,
    secureUrl: string,
    format: string,
    resourceType: string,
    type: string,
    createdAt: Date,
    uploadedAt: Date,
    bytes: number,
    width: number,
    height: number,
    folder: string,
    tags: string[]
  }>,
  nextCursor?: string,
  totalCount: number
}

#### 5. 画像情報を取得 (get-image-info)
**Category**: Query  
**Internal Mode**: input  
**Description**: 画像の詳細メタデータを取得  
**Icon**: ℹ️  

**Parameters**:
- `publicId` (string, required): Public ID
- `includeVersions` (boolean): バージョン情報を含める
- `includeColors` (boolean): カラー情報を含める
- `includeFaces` (boolean): 顔検出情報を含める
- `includeExif` (boolean): EXIF情報を含める

**Output**:
```typescript
{
  publicId: string,
  format: string,
  version: number,
  resourceType: string,
  type: string,
  createdAt: Date,
  uploadedAt: Date,
  bytes: number,
  width: number,
  height: number,
  url: string,
  secureUrl: string,
  tags: string[],
  metadata?: object,
  colors?: Array<[string, number]>,
  predominantColor?: string,
  faces?: Array<[number, number, number, number]>,
  coordinates?: object,
  exif?: object,
  imageMetadata?: object,
  pages?: number,
  versions?: Array<{
    versionId: string,
    createdAt: Date
  }>
}

### データ操作アクション

#### 6. 画像をアップロード (upload-image)
**Category**: Action  
**Internal Mode**: output  
**Description**: 画像をCloudinaryにアップロード  
**Icon**: ☁️  

**Availability**:
- requiresInput: true
- canBeFirst: false
- canOutput: true

**Parameters**:
- `folder` (string): 保存先フォルダ
- `publicId` (string): カスタムPublic ID
- `overwrite` (boolean): 既存ファイルを上書き
- `tags` (array): タグ
- `context` (object): コンテキストメタデータ
- `eager` (array): 事前変換設定
- `autoTagging` (number): 自動タグ付けの信頼度閾値

**Input Required**:
- 画像データ（Buffer）

**Output**:
```typescript
{
  publicId: string,
  version: number,
  signature: string,
  width: number,
  height: number,
  format: string,
  resourceType: string,
  createdAt: Date,
  tags: string[],
  bytes: number,
  type: string,
  etag: string,
  url: string,
  secureUrl: string,
  originalFilename: string,
  eager?: Array<{
    transformation: string,
    url: string,
    secureUrl: string
  }>,
  autoTagging?: Array<{
    tag: string,
    confidence: number
  }>
}

#### 7. 画像を変換 (transform-image)
**Category**: Action  
**Internal Mode**: transform  
**Description**: 画像に変換を適用  
**Icon**: 🎨  

**Availability**:
- requiresInput: true
- canBeFirst: false
- canOutput: true

**Parameters**:
- `width` (number): 幅
- `height` (number): 高さ
- `crop` (select): クロップモード ['scale', 'fit', 'fill', 'lfill', 'limit', 'mfit', 'pad', 'lpad', 'mpad', 'crop', 'thumb', 'imagga_crop', 'imagga_scale']
- `gravity` (select): グラビティ ['center', 'north', 'north_east', 'east', 'south_east', 'south', 'south_west', 'west', 'north_west', 'face', 'face:center', 'faces', 'body', 'edges']
- `effect` (array): エフェクト ['grayscale', 'sepia', 'blur', 'sharpen', 'pixelate', 'oil_paint', 'vignette']
- `angle` (number): 回転角度
- `radius` (string): 角丸設定
- `overlay` (object): オーバーレイ設定
- `background` (string): 背景色

**Input Required**:
- 画像データ（Buffer）またはPublic ID

**Output**:
```typescript
{
  image: Buffer,
  url: string,
  secureUrl: string,
  publicId: string,
  transformation: string,
  format: string,
  width: number,
  height: number,
  bytes: number,
  originalWidth: number,
  originalHeight: number,
  originalFormat: string
}

#### 8. 画像を削除 (delete-image)
**Category**: Action  
**Internal Mode**: transform  
**Description**: Cloudinaryから画像を削除  
**Icon**: 🗑️  

**Parameters**:
- `publicId` (string, required): Public ID
- `resourceType` (select): リソースタイプ
- `invalidate` (boolean): CDNキャッシュを無効化

**Output**:
```typescript
{
  result: 'ok' | 'not found',
  publicId: string,
  deletedAt: Date,
  invalidated?: boolean
}

#### 9. 画像にタグ付け (tag-images)
**Category**: Action  
**Internal Mode**: transform  
**Description**: 画像にタグを追加・削除  
**Icon**: 🏷️  

**Parameters**:
- `publicIds` (array, required): Public IDの配列
- `tags` (array, required): タグの配列
- `action` (select): アクション ['add', 'remove', 'replace']

**Output**:
```typescript
{
  publicIds: string[],
  updatedCount: number,
  action: 'add' | 'remove' | 'replace',
  tags: string[],
  errors?: Array<{
    publicId: string,
    error: string
  }>
}

#### 10. 一括処理 (batch-process)
**Category**: Action  
**Internal Mode**: transform  
**Description**: 複数画像を一括処理  
**Icon**: 📦  

**Parameters**:
- `sourceFolder` (string): ソースフォルダ
- `transformation` (object): 変換設定
- `targetFolder` (string): 保存先フォルダ
- `prefix` (string): プレフィックス
- `overwrite` (boolean): 上書き
- `async` (boolean): 非同期処理
- `notificationUrl` (string): 完了通知URL

**Output**:
```typescript
{
  batchId?: string,
  status: 'processing' | 'completed' | 'failed',
  processedCount: number,
  totalCount: number,
  results?: Array<{
    publicId: string,
    url: string,
    secureUrl: string,
    success: boolean,
    error?: string
  }>,
  completedAt?: Date
}

### モニターアクション

#### 11. 使用量を監視 (monitor-usage)
**Category**: Monitor  
**Internal Mode**: monitor  
**Description**: アカウント使用量を継続監視  
**Icon**: 📊  

**Parameters**:
- `checkInterval` (number): チェック間隔（分）
- `alertThreshold` (object): アラート閾値設定
  - `storage` (number): ストレージ使用率（%）
  - `bandwidth` (number): 帯域幅使用率（%）
  - `transformations` (number): 変換回数
- `includeDetails` (boolean): 詳細情報を含める

**Output**:
```typescript
{
  usage: {
    storage: {
      used: number,
      limit: number,
      percentage: number
    },
    bandwidth: {
      used: number,
      limit: number,
      percentage: number
    },
    transformations: {
      used: number,
      limit: number,
      percentage: number
    }
  },
  details?: {
    plan: string,
    credits: number,
    derivedImages: number,
    apiCalls: number,
    resources: number
  },
  alerts?: Array<{
    type: string,
    message: string,
    value: number,
    threshold: number
  }>,
  timestamp: Date
}

## Common Parameters
全アクションで共通のパラメータ：

```typescript
{
  // 認証情報
  cloudName: string;        // Cloudinary cloud name
  apiKey: string;           // API key
  apiSecret: string;        // API secret (sensitive)
  
  // オプション設定
  secure: boolean;          // HTTPSを使用
  cdnSubdomain: boolean;    // CDNサブドメインを使用
  privateCdn: boolean;      // プライベートCDNを使用
  
  // タイムアウト設定
  uploadTimeout: number;    // アップロードタイムアウト（ミリ秒）
  requestTimeout: number;   // リクエストタイムアウト（ミリ秒）
}
```

## エラーハンドリング

### エラーコード
```typescript
enum CloudinaryErrorCode {
  AUTH_FAILED = 'CLD_001',
  RESOURCE_NOT_FOUND = 'CLD_002',
  UPLOAD_FAILED = 'CLD_003',
  TRANSFORMATION_FAILED = 'CLD_004',
  QUOTA_EXCEEDED = 'CLD_005',
  INVALID_PARAMETERS = 'CLD_006',
  RATE_LIMITED = 'CLD_007',
  NETWORK_ERROR = 'CLD_008',
  UNSUPPORTED_FORMAT = 'CLD_009',
  FILE_TOO_LARGE = 'CLD_010'
}
```

## アクション選択のガイドライン

### ワークフローの開始点として使える
- 📸 新しい画像を監視
- 🏷️ タグ付けを検知
- 📥 画像を取得
- 📋 画像リストを取得
- ℹ️ 画像情報を取得
- 📊 使用量を監視

### 前のノードからの入力が必要
- ☁️ 画像をアップロード
- 🎨 画像を変換

### 独立して実行可能
- 🗑️ 画像を削除
- 🏷️ 画像にタグ付け
- 📦 一括処理

## 使用例

### 画像最適化ワークフロー
1. 「新しい画像を監視」で原画フォルダを監視
2. 「画像を変換」で複数サイズにリサイズ
3. 「画像にタグ付け」で処理済みタグを追加
4. 「画像を削除」で原画を削除

### CDN配信ワークフロー
1. 「画像をアップロード」でCloudinaryに保存
2. 「画像を変換」で最適化
3. CDNのURLを次のノードに渡す

### バックアップ管理
1. 「画像リストを取得」で古い画像を検索
2. 「一括処理」でアーカイブフォルダに移動
3. 「画像を削除」で元フォルダから削除

## 変換機能の詳細

### サポートされる変換
- **リサイズ**: scale, fit, fill, limit, pad, crop, thumb
- **エフェクト**: blur, sharpen, grayscale, sepia, pixelate
- **調整**: brightness, contrast, saturation, hue, gamma
- **回転・反転**: angle, flip, transpose
- **オーバーレイ**: 画像、テキスト、ロゴの合成
- **形式変換**: jpg, png, webp, avif, gif
- **品質**: auto, best, good, eco, low (1-100)
- **最適化**: 自動品質調整、フォーマット選択

## 制限事項

1. **ファイルサイズ**: 無料プラン10MB、有料プラン100MB〜
2. **同時アップロード**: デフォルト10並列
3. **レート制限**: プランによる（500-50,000リクエスト/時）
4. **ストレージ**: プランによる（10GB〜）

## パフォーマンス最適化

1. **Eager変換**: アップロード時に事前変換を生成
2. **自動フォーマット**: ブラウザに最適なフォーマットを自動選択
3. **自動品質**: ファイルサイズと品質のバランスを自動調整
4. **レスポンシブ画像**: 複数サイズを自動生成
5. **CDN配信**: グローバルCDNによる高速配信
