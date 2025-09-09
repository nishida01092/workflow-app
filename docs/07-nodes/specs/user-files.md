# User Files ノード仕様書

**バージョン**: 2.0.0  
**ステータス**: ✅ 実装完了  
**最終更新**: 2025-09-05  
**カテゴリ**: I/O  
**アーキテクチャ**: Action-based (Direct Streaming対応)  

## 概要

User Filesノードは、ユーザーがブラウザを通じてファイルをアップロード・ダウンロードするためのインターフェースを提供します。**v2.0では直接ストリーミングアーキテクチャを採用し、中間ストレージを経由せずにブラウザから目的地（Google Drive等）へ直接ファイルを転送できます。**

## 主要機能

1. **ファイルアップロード**: ユーザーがブラウザでファイルを選択してワークフローに入力
2. **ファイルダウンロード**: ワークフローの出力をユーザーのPCにダウンロード
3. **ドラッグ&ドロップ**: 直感的なファイル操作UI
4. **プレビュー**: アップロード前のファイルプレビュー機能
5. **進捗表示**: アップロード/ダウンロードの進捗状況表示
6. **直接ストリーミング**: 中間ストレージを経由しない高速転送（v2.0新機能）

## Node Metadata

```typescript
interface UserFilesNodeMetadata {
  id: 'user-files';
  name: 'User Files';
  description: 'ブラウザからのファイルアップロード・ダウンロード';
  version: '1.0.0';
  category: 'io';
  icon: '📤';
  actions: NodeAction[];
}
```

## Actions（アクション一覧）

### 入力アクション

#### 1. ファイルをアップロード (upload-files)
**Category**: Input  
**Internal Mode**: input  
**Description**: ユーザーがブラウザからファイルをアップロード  
**Icon**: 📤  

**Parameters**:
- `multiple` (boolean): 複数ファイルの選択を許可
- `accept` (string): 受け付けるファイルタイプ（例: "image/*", ".pdf"）
- `maxFileSize` (number): 最大ファイルサイズ（MB）
- `maxFiles` (number): 最大ファイル数
- `autoStart` (boolean): 選択後自動的にワークフローを開始

**UI Components**:
- ドラッグ&ドロップエリア
- ファイル選択ボタン
- ファイルリストプレビュー
- アップロード進捗バー

**Output**:
```typescript
{
  files: Array<{
    id: string;          // ファイル識別子
    name: string;        // オリジナルファイル名
    size: number;        // ファイルサイズ（バイト）
    type: string;        // MIMEタイプ
    lastModified: Date;  // 最終更新日時
    url: string;         // 一時アクセスURL
    data?: Buffer;       // ファイルデータ（小さいファイルのみ）
  }>;
  totalSize: number;     // 合計サイズ
  uploadedAt: Date;      // アップロード日時
}
```

#### 2. カメラで撮影 (capture-camera)
**Category**: Input  
**Internal Mode**: input  
**Description**: ブラウザのカメラAPIを使用して画像を撮影  
**Icon**: 📷  

**Parameters**:
- `facingMode` (select): カメラの向き ['user', 'environment']
- `quality` (number): 画像品質（0-1）
- `format` (select): 画像フォーマット ['jpeg', 'png', 'webp']
- `maxWidth` (number): 最大幅（ピクセル）
- `maxHeight` (number): 最大高さ（ピクセル）

**UI Components**:
- カメラプレビュー
- 撮影ボタン
- カメラ切り替えボタン
- 撮影後プレビュー

**Output**:
```typescript
{
  image: {
    data: Buffer;        // 画像データ
    format: string;      // 画像フォーマット
    width: number;       // 画像幅
    height: number;      // 画像高さ
    size: number;        // ファイルサイズ
  };
  capturedAt: Date;      // 撮影日時
  metadata: {
    deviceId?: string;   // カメラデバイスID
    facingMode: string;  // カメラの向き
  };
}
```

#### 3. クリップボードから貼り付け (paste-clipboard)
**Category**: Input  
**Internal Mode**: input  
**Description**: クリップボードから画像やテキストを貼り付け  
**Icon**: 📋  

**Parameters**:
- `acceptTypes` (array): 受け付けるデータタイプ ['image', 'text', 'html']
- `autoDetect` (boolean): データタイプを自動判定

**UI Components**:
- 貼り付けエリア
- クリップボード内容プレビュー
- 形式選択オプション

**Output**:
```typescript
{
  content: {
    type: 'image' | 'text' | 'html';
    data: Buffer | string;
    format?: string;     // 画像の場合のフォーマット
    size: number;        // データサイズ
  };
  pastedAt: Date;        // 貼り付け日時
}
```

### 出力アクション

#### 4. ファイルをダウンロード (download-file)
**Category**: Output  
**Internal Mode**: output  
**Description**: 処理済みファイルをユーザーのPCにダウンロード  
**Icon**: 📥  

**Parameters**:
- `filename` (string): ダウンロードファイル名
- `autoDownload` (boolean): 自動ダウンロード開始
- `showPreview` (boolean): ダウンロード前にプレビュー表示
- `compression` (select): 圧縮形式 ['none', 'zip', 'gzip']

**Input Required**: 
- 前のノードからのファイルデータ

**UI Components**:
- ダウンロードボタン
- ファイルプレビュー（画像/テキスト）
- ダウンロード進捗表示

**Output**:
```typescript
{
  downloaded: boolean;   // ダウンロード成功フラグ
  filename: string;      // ダウンロードファイル名
  size: number;          // ファイルサイズ
  downloadedAt?: Date;   // ダウンロード日時
}
```

#### 5. 複数ファイルをZIPダウンロード (download-zip)
**Category**: Output  
**Internal Mode**: output  
**Description**: 複数のファイルをZIPアーカイブとしてダウンロード  
**Icon**: 🗜️  

**Parameters**:
- `archiveName` (string): ZIPファイル名
- `compressionLevel` (number): 圧縮レベル（0-9）
- `includeMetadata` (boolean): メタデータファイルを含める

**Input Required**:
- 複数のファイルデータ

**Output**:
```typescript
{
  archiveName: string;   // アーカイブファイル名
  fileCount: number;     // 含まれるファイル数
  totalSize: number;     // 圧縮前の合計サイズ
  compressedSize: number; // 圧縮後のサイズ
  downloadedAt?: Date;   // ダウンロード日時
}
```

### 表示アクション

#### 6. ファイルをプレビュー (preview-file)
**Category**: Display  
**Internal Mode**: transform  
**Description**: ファイルをブラウザ内でプレビュー表示  
**Icon**: 👁️  

**Parameters**:
- `displayMode` (select): 表示モード ['inline', 'modal', 'new-tab']
- `maxPreviewSize` (number): プレビュー最大サイズ（MB）
- `enableZoom` (boolean): ズーム機能を有効化
- `enableDownload` (boolean): プレビューからダウンロード可能

**Supported Formats**:
- 画像: JPEG, PNG, GIF, WebP, SVG
- 動画: MP4, WebM
- 音声: MP3, WAV, OGG
- ドキュメント: PDF, テキスト
- データ: JSON, CSV

**Output**:
```typescript
{
  previewed: boolean;    // プレビュー表示成功
  fileType: string;      // ファイルタイプ
  viewerType: string;    // 使用したビューアー
  userAction?: string;   // ユーザーアクション（download, close等）
}
```

## 実装アーキテクチャ

### v2.0 直接ストリーミングアーキテクチャ

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as API Server
    participant D as Destination (Google Drive等)
    
    B->>A: Multipart File Upload
    A->>D: Stream Directly
    D-->>A: Upload Confirmation
    A-->>B: Success Response
```

### Workflow Execution エンドポイント

```typescript
// 新規追加: ワークフロー実行エンドポイント
POST /api/v1/workflow-execution/:workflowId/execute

// 直接ストリーミング実装
interface WorkflowExecutionService {
  // ファイルを直接目的地にストリーミング
  streamToDestination(
    file: ReadableStream,
    destination: 'google-drive' | 's3' | 'cloudinary',
    config: DestinationConfig
  ): Promise<UploadResult>;
}
```

### フロントエンド（Web）

```typescript
// UIコンポーネント
interface UserFilesUI {
  // ファイルアップロードコンポーネント（v2.0更新）
  FileUploader: React.FC<{
    workflowId: string;
    onExecute: (files: File[]) => void;
    streamingEnabled?: boolean; // 直接ストリーミングを有効化
  }>;
  
  // 実行モーダル（v2.0新規）
  ExecutionModal: React.FC<{
    isOpen: boolean;
    workflowId: string;
    onClose: () => void;
  }>;
  
  // ファイルプレビューコンポーネント
  FilePreview: React.FC<{
    file: ProcessedFile;
    config: PreviewConfig;
  }>;
  
  // ダウンロードボタンコンポーネント
  DownloadButton: React.FC<{
    fileData: Buffer;
    filename: string;
    config: DownloadConfig;
  }>;
}
```

### バックエンド（API）

```typescript
// ファイルストレージサービス（v2.0: オプショナル使用）
interface FileStorageService {
  // 直接ストリーミングモード（推奨）
  streamDirect?: boolean;
  
  // 従来の一時ファイル保存（フォールバック用）
  saveTemporary?(file: Buffer, metadata: FileMetadata): Promise<string>;
  
  // 一時ファイルの取得（フォールバック用）
  getTemporary?(fileId: string): Promise<Buffer>;
  
  // 一時ファイルの削除（フォールバック用）
  deleteTemporary?(fileId: string): Promise<void>;
  
  // クリーンアップ（期限切れファイル削除）
  cleanup?(olderThan: Date): Promise<number>;
}
```

### Worker処理

```typescript
// Worker側のファイル処理（v2.0: 簡素化）
interface UserFilesProcessor {
  // 直接ストリーミングモードでは不要
  // 複雑な処理が必要な場合のみ使用
  
  // ファイル変換（必要時のみ）
  convertFormat?(data: Buffer, from: string, to: string): Promise<Buffer>;
}
```

## セキュリティ考慮事項

### ファイルアップロード
1. **サイズ制限**: デフォルト50MB、設定可能
2. **タイプ制限**: MIMEタイプとファイル拡張子の検証
3. **ウイルススキャン**: アップロード時のマルウェアチェック
4. **サニタイゼーション**: ファイル名の無害化

### ファイルダウンロード
1. **アクセス制御**: ユーザー認証とセッション検証
2. **一時URL**: 時限付きダウンロードURL生成
3. **レート制限**: ダウンロード回数制限

### データ保護
1. **暗号化**: 一時ファイルの暗号化保存
2. **自動削除**: 処理完了後の自動削除（デフォルト1時間）
3. **アクセスログ**: ファイル操作の監査ログ

## パフォーマンス最適化

### アップロード最適化
- **チャンクアップロード**: 大容量ファイルの分割アップロード
- **並列アップロード**: 複数ファイルの同時アップロード
- **再開可能**: 中断からの再開機能
- **圧縮**: アップロード前の自動圧縮オプション

### ダウンロード最適化
- **CDN配信**: 静的ファイルのCDN経由配信
- **レンジリクエスト**: 部分ダウンロードのサポート
- **キャッシング**: ブラウザキャッシュの活用

## エラーハンドリング

```typescript
enum UserFilesErrorCode {
  UPLOAD_SIZE_EXCEEDED = 'UF_001',
  UPLOAD_TYPE_NOT_ALLOWED = 'UF_002',
  UPLOAD_FAILED = 'UF_003',
  FILE_NOT_FOUND = 'UF_004',
  DOWNLOAD_FAILED = 'UF_005',
  PREVIEW_NOT_SUPPORTED = 'UF_006',
  SESSION_EXPIRED = 'UF_007',
  QUOTA_EXCEEDED = 'UF_008',
  CONVERSION_FAILED = 'UF_009',
  PERMISSION_DENIED = 'UF_010'
}
```

## UI/UX ガイドライン

### アップロードUI
1. **ドラッグ&ドロップ**: 大きなドロップゾーン
2. **進捗表示**: リアルタイムの進捗バー
3. **プレビュー**: サムネイル表示
4. **検証フィードバック**: エラーの即座表示

### ダウンロードUI
1. **確認ダイアログ**: 大容量ファイルの警告
2. **進捗通知**: ダウンロード状況の表示
3. **完了通知**: ダウンロード完了の通知

## 使用例

### 画像一括処理ワークフロー
1. 「ファイルをアップロード」で複数画像を選択
2. 画像処理ノードでリサイズ・フィルター適用
3. 「複数ファイルをZIPダウンロード」で一括ダウンロード

### ドキュメント変換ワークフロー
1. 「ファイルをアップロード」でPDFアップロード
2. テキスト抽出ノードで処理
3. 「ファイルをダウンロード」でテキストファイルとして保存

### リアルタイム画像編集
1. 「カメラで撮影」で写真撮影
2. 画像編集ノードで加工
3. 「ファイルをプレビュー」で確認
4. 「ファイルをダウンロード」で保存

## 制限事項

1. **ファイルサイズ**: 最大500MB/ファイル
2. **同時アップロード**: 最大10ファイル
3. **一時保存期間**: 1時間（設定可能）
4. **対応ブラウザ**: Chrome, Firefox, Safari, Edge（最新版）

## v2.0 変更点

### 新機能
1. **直接ストリーミング**: 中間ストレージを経由しないファイル転送
2. **ワークフロー実行エンドポイント**: `/api/v1/workflow-execution/:workflowId/execute`
3. **実行モーダルUI**: ワークフロー実行用の統合UI
4. **パフォーマンス向上**: 転送速度の大幅改善

### アーキテクチャ変更
- **Before**: Browser → API → Cloud Storage → Worker → Google Drive
- **After**: Browser → API → Google Drive (直接ストリーミング)

### 互換性
- v1.0のAPIは引き続きサポート（非推奨）
- 段階的な移行が可能

## 今後の拡張予定

1. **他クラウドストレージ対応**: Dropbox, OneDrive連携
2. **リアルタイム同期**: ファイル変更の自動検知
3. **共有機能**: ファイル共有リンクの生成
4. **バージョン管理**: ファイルの履歴管理
5. **OCR機能**: 画像からのテキスト抽出