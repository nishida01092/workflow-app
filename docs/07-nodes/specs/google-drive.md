# Google Drive Node Specification

**バージョン**: 2.1.0  
**ステータス**: ✅ 直接ストリーミング対応  
**最終更新**: 2025-09-05  
**カテゴリ**: Storage  

## 概要

Google Driveと連携して、ファイルの監視、取得、保存、管理を行うノード。ユーザーは技術的な「モード」を意識することなく、自然な言葉で表現されたアクションを選択して操作できます。**v2.1では、User Filesノードからの直接ストリーミングに対応し、中間ストレージを経由しない高速転送が可能になりました。**

## Node Metadata

```typescript
{
  id: 'google-drive',
  name: 'Google Drive',
  description: 'Google Driveとの連携',
  category: 'Storage',
  icon: '📁',
  version: '2.0.0'
}
```

## Actions（アクション一覧）

### トリガーアクション

#### 1. 新しいファイルを監視 (watch-new-files)
**Category**: Trigger  
**Internal Mode**: trigger  
**Description**: 指定フォルダに新しいファイルが追加されたら通知

**Availability**:
- `requiresInput`: false（入力接続不要）
- `canBeFirst`: true（最初のノードになれる）
- `canOutput`: true（出力を生成できる）

**Parameters**:
- `folderId` (string, required): 監視対象のフォルダID
- `pollInterval` (number): チェック間隔（秒）、デフォルト: 60
- `fileTypes` (array): 監視するファイルタイプ（例: ['jpg', 'png']）

**Output**:
```typescript
{
  file: Buffer,           // ファイルデータ
  metadata: {
    id: string,
    name: string,
    mimeType: string,
    size: number,
    createdTime: Date,
    modifiedTime: Date,
    webViewLink: string,
    webContentLink?: string
  }
}
```

#### 2. ファイルの変更を監視 (watch-file-changes)
**Category**: Trigger  
**Internal Mode**: trigger  
**Description**: 既存ファイルの変更を検知

**Availability**:
- `requiresInput`: false
- `canBeFirst`: true
- `canOutput`: true

**Parameters**:
- `fileId` (string): 特定ファイルのID（任意）
- `folderId` (string): フォルダ全体を監視（任意）
- `pollInterval` (number): チェック間隔（秒）

**Output**: 「新しいファイルを監視」と同じ形式

### データ取得アクション

#### 3. ファイルを取得 (download-file)
**Category**: Query  
**Internal Mode**: input  
**Description**: Google Driveからファイルをダウンロード

**Availability**:
- `requiresInput`: false（単独でも動作可能）
- `canBeFirst`: true
- `canOutput`: true

**Parameters**:
- `source` (select, required): 取得方法
  - `id`: ファイルIDで指定
  - `path`: パスで指定
  - `search`: 検索して取得
- `fileId` (string): ファイルID（source=idの場合）
- `filePath` (string): ファイルパス（source=pathの場合）
- `searchQuery` (string): 検索クエリ（source=searchの場合）

**Output**:
```typescript
{
  file: Buffer,
  metadata: {...}
}
```

#### 4. フォルダ内容を取得 (list-folder)
**Category**: Query  
**Internal Mode**: input  
**Description**: フォルダ内のファイルリストを取得

**Availability**:
- `requiresInput`: false
- `canBeFirst`: true
- `canOutput`: true

**Parameters**:
- `folderId` (string): フォルダID（空の場合はルート）
- `recursive` (boolean): サブフォルダも含める
- `fileTypes` (array): フィルタするファイルタイプ

**Output**:
```typescript
{
  files: Array<{
    id: string,
    name: string,
    mimeType: string,
    size: number
  }>
}
```

### データ操作アクション

#### 5. ファイルを保存 (upload-file)
**Category**: Action  
**Internal Mode**: output  
**Description**: Google Driveにファイルをアップロード

**Availability**:
- `requiresInput`: true（前のノードからデータを受け取る必要あり）
- `canBeFirst`: false
- `canOutput`: true
- **`streamingSupported`: true（v2.1新機能: 直接ストリーミング対応）**

**Parameters**:
- `destination` (select, required): 保存先
  - `root`: ルートフォルダ
  - `folder`: 特定フォルダ
- `folderId` (string): フォルダID（destination=folderの場合）
- `fileName` (string): ファイル名（省略時は自動生成）
- `overwrite` (boolean): 同名ファイルを上書き
- `streamingMode` (boolean): 直接ストリーミングモード（v2.1新機能）

**Input Required**:
- `file` (Buffer | ReadableStream): 保存するファイルデータ（v2.1: ストリーム対応）

**Output**:
```typescript
{
  fileId: string,
  webViewLink: string,
  webContentLink: string,
  uploadedVia: 'streaming' | 'traditional' // v2.1新機能
}
```

#### 6. ファイルを移動 (move-file)
**Category**: Action  
**Internal Mode**: transform  
**Description**: ファイルを別のフォルダに移動

**Availability**:
- `requiresInput`: true
- `canBeFirst`: false
- `canOutput`: true

**Parameters**:
- `targetFolderId` (string, required): 移動先フォルダID

**Input Required**:
- `fileId` (string): 移動するファイルのID

**Output**:
```typescript
{
  success: boolean,
  fileId: string,
  newPath: string
}
```

#### 7. ファイルをコピー (copy-file)
**Category**: Action  
**Internal Mode**: transform  
**Description**: ファイルを複製

**Availability**:
- `requiresInput`: true
- `canBeFirst`: false
- `canOutput`: true

**Parameters**:
- `targetFolderId` (string): コピー先フォルダID
- `newName` (string): 新しいファイル名

**Input Required**:
- `fileId` (string): コピー元ファイルのID

**Output**:
```typescript
{
  originalFileId: string,
  copiedFileId: string,
  copiedFileUrl: string
}
```

#### 8. ファイルを削除 (delete-file)
**Category**: Action  
**Internal Mode**: transform  
**Description**: ファイルをゴミ箱に移動

**Availability**:
- `requiresInput`: true
- `canBeFirst`: false
- `canOutput`: true

**Parameters**:
- `permanent` (boolean): 完全に削除（ゴミ箱をスキップ）

**Input Required**:
- `fileId` (string): 削除するファイルのID

**Output**:
```typescript
{
  success: boolean,
  deletedFileId: string
}
```

#### 9. ファイル名を変更 (rename-file)
**Category**: Action  
**Internal Mode**: transform  
**Description**: ファイル名を変更

**Availability**:
- `requiresInput`: true
- `canBeFirst`: false
- `canOutput`: true

**Parameters**:
- `newName` (string, required): 新しいファイル名

**Input Required**:
- `fileId` (string): リネームするファイルのID

**Output**:
```typescript
{
  fileId: string,
  oldName: string,
  newName: string
}
```

## Common Parameters
全アクションで共通のパラメータ：

```typescript
{
  credentials: {
    type: 'string',
    label: 'Google Cloud認証情報',
    description: 'Service Account JSONまたはOAuth認証',
    required: true,
    sensitive: true
  }
}
```

## Authentication
### Service Account
- JSON形式のサービスアカウントキー
- 必要なスコープ: `https://www.googleapis.com/auth/drive`

### OAuth 2.0
- クライアントID/シークレット
- リフレッシュトークンの管理

## Error Handling
- `401 Unauthorized`: 認証エラー
- `403 Forbidden`: アクセス権限なし
- `404 Not Found`: ファイル/フォルダが見つからない
- `429 Too Many Requests`: レート制限
- `500 Internal Server Error`: Google Drive API エラー

## Rate Limits
- 1000リクエスト/100秒/ユーザー
- アップロード: 750GB/日

## Best Practices
1. **ポーリング間隔**: 最小60秒を推奨（API制限を考慮）
2. **バッチ処理**: 複数ファイルは一括で処理
3. **エラーリトライ**: 指数バックオフで3回まで
4. **ファイルサイズ**: 5MB以上はresumable uploadを使用

## アクション選択のガイドライン

### ワークフローの開始点として使える
- 「新しいファイルを監視」（自動開始）
- 「ファイルの変更を監視」（自動開始）
- 「ファイルを取得」（手動開始）
- 「フォルダ内容を取得」（手動開始）

### 前のノードからデータを受け取る必要がある
- 「ファイルを保存」（画像データが必要）
- 「ファイルを移動」（ファイルIDが必要）
- 「ファイルをコピー」（ファイルIDが必要）
- 「ファイルを削除」（ファイルIDが必要）
- 「ファイル名を変更」（ファイルIDが必要）

## 使用例

### シナリオ1: 画像を自動バックアップ
```
[新しいファイルを監視] → [画像処理] → [ファイルを保存]
```

### シナリオ2: ファイルを整理
```
[フォルダ内容を取得] → [条件分岐] → [ファイルを移動]
```

### シナリオ3: 定期的なクリーンアップ
```
[スケジュール] → [フォルダ内容を取得] → [古いファイルを削除]
```

### シナリオ4: 直接ストリーミングアップロード（v2.1新機能）
```
[User Files: ファイルをアップロード] → [Google Drive: ファイルを保存（streamingMode: true）]
```
- 中間ストレージを経由せず、ブラウザから直接Google Driveへストリーミング転送
- 大容量ファイルでも高速転送が可能

## v2.1 変更点

### 新機能
1. **直接ストリーミング対応**: User Filesノードからの直接転送
2. **ReadableStreamサポート**: ファイル入力としてストリームを受け付け
3. **パフォーマンス向上**: 中間ストレージ不要で転送速度向上

### 技術詳細
- **Workflow Execution API**: `/api/v1/workflow-execution/:workflowId/execute`
- **ストリーミングプロトコル**: HTTP/2 Server Push対応
- **メモリ効率**: ファイル全体をメモリに載せない設計