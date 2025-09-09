# Slack 統合ノード仕様書

**バージョン**: 2.0.0  
**ステータス**: ✅ アクションベース実装  
**最終更新**: 2025-09-03  
**カテゴリ**: Communication  
**アーキテクチャ**: Action-based  

## 概要

Slack APIとの連携を行うノード。ユーザーは技術的な「モード」を意識することなく、自然な言葉で表現されたアクションを選択して、メッセージの送受信、チャンネル管理、ユーザー連携などのコミュニケーション機能を活用できます。

## Node Metadata

```typescript
interface SlackNodeMetadata {
  id: 'slack';
  name: 'Slack';
  description: 'チームコミュニケーション連携';
  version: '2.0.0';
  category: 'communication';
  icon: '💬';
  actions: NodeAction[];
}
```

## Actions（アクション一覧）

### トリガーアクション

#### 1. メッセージを受信 (on-message-received)
**Category**: Trigger  
**Internal Mode**: trigger  
**Description**: 新しいメッセージを受信したらワークフローを開始  
**Icon**: 📨  

**Parameters**:
- `channel` (string): チャンネルID（空の場合は全チャンネル）
- `userFilter` (array): 特定ユーザーからのメッセージ
- `keywords` (array): キーワードフィルタ
- `includeBot` (boolean): Botメッセージも含める

**Output**:
```typescript
{
  message: {
    text: string;
    ts: string;
    thread_ts?: string;
    user: string;
    channel: string;
    attachments?: Array<object>;
    files?: Array<object>;
  };
  user: {
    id: string;
    name: string;
    real_name: string;
    is_bot: boolean;
  };
  channel: {
    id: string;
    name: string;
    is_private: boolean;
  };
}
```

#### 2. メンションを受信 (on-mention)
**Category**: Trigger  
**Internal Mode**: trigger  
**Description**: メンションされたら通知  
**Icon**: 🔔  

**Parameters**:
- `mentionTypes` (array): メンションタイプ ['direct', 'channel', 'here', 'everyone']
- `channels` (array): 監視するチャンネル
- `responseTime` (number): 応答時間の閾値（秒）

#### 3. リアクションを検知 (on-reaction)
**Category**: Trigger  
**Internal Mode**: trigger  
**Description**: リアクションが追加されたら通知  
**Icon**: 👍  

**Parameters**:
- `reactions` (array): 監視するリアクション
- `channels` (array): 監視するチャンネル
- `userFilter` (array): 特定ユーザーのリアクション

### データ取得アクション

#### 4. チャンネル一覧を取得 (list-channels)
**Category**: Query  
**Internal Mode**: input  
**Description**: ワークスペースのチャンネル一覧を取得  
**Icon**: 📋  

**Availability**:
- requiresInput: false
- canBeFirst: true
- canOutput: true

**Parameters**:
- `types` (array): チャンネルタイプ ['public', 'private', 'im', 'mpim']
- `excludeArchived` (boolean): アーカイブ済みを除外
- `limit` (number): 取得件数

**Output**:
```typescript
{
  channels: Array<{
    id: string;
    name: string;
    is_channel: boolean;
    is_group: boolean;
    is_im: boolean;
    is_mpim: boolean;
    is_private: boolean;
    is_archived: boolean;
    created: number;
    creator: string;
    members: string[];
    topic: object;
    purpose: object;
  }>;
  totalCount: number;
}
```

#### 5. メッセージ履歴を取得 (get-message-history)
**Category**: Query  
**Internal Mode**: input  
**Description**: チャンネルのメッセージ履歴を取得  
**Icon**: 📜  

**Parameters**:
- `channel` (string, required): チャンネルID
- `count` (number): 取得件数
- `oldest` (string): 最古のタイムスタンプ
- `latest` (string): 最新のタイムスタンプ
- `inclusive` (boolean): 境界を含める

#### 6. ユーザー情報を取得 (get-user-info)
**Category**: Query  
**Internal Mode**: input  
**Description**: ユーザーの詳細情報を取得  
**Icon**: 👤  

**Parameters**:
- `userId` (string): ユーザーID
- `email` (string): メールアドレス（ユーザーIDの代わり）
- `includePresence` (boolean): プレゼンス情報を含める

#### 7. ファイル一覧を取得 (list-files)
**Category**: Query  
**Internal Mode**: input  
**Description**: 共有ファイル一覧を取得  
**Icon**: 📁  

**Parameters**:
- `channel` (string): チャンネルID
- `user` (string): ユーザーID
- `types` (array): ファイルタイプ
- `count` (number): 取得件数

### データ操作アクション

#### 8. メッセージを送信 (send-message)
**Category**: Action  
**Internal Mode**: output  
**Description**: チャンネルにメッセージを送信  
**Icon**: 📤  

**Availability**:
- requiresInput: true
- canBeFirst: false
- canOutput: true

**Parameters**:
- `channel` (string, required): 送信先チャンネル
- `text` (string): メッセージテキスト
- `thread_ts` (string): スレッドのタイムスタンプ
- `blocks` (array): Block Kit形式のメッセージ
- `attachments` (array): 添付ファイル
- `as_user` (boolean): ユーザーとして送信
- `username` (string): Bot名
- `icon_emoji` (string): Botアイコン
- `mrkdwn` (boolean): Markdown有効

**Output**:
```typescript
{
  ok: boolean;
  channel: string;
  ts: string;
  message: {
    text: string;
    user: string;
    ts: string;
    thread_ts?: string;
  };
}
```

#### 9. ファイルを送信 (upload-file)
**Category**: Action  
**Internal Mode**: output  
**Description**: ファイルをアップロード・共有  
**Icon**: 📎  

**Availability**:
- requiresInput: true
- canBeFirst: false
- canOutput: true

**Parameters**:
- `channels` (array, required): 共有先チャンネル
- `filename` (string): ファイル名
- `title` (string): タイトル
- `initial_comment` (string): 初期コメント
- `thread_ts` (string): スレッドのタイムスタンプ

**Input Required**: 
- ファイルデータ（Buffer）

#### 10. スレッドに返信 (reply-to-thread)
**Category**: Action  
**Internal Mode**: output  
**Description**: スレッドに返信を送信  
**Icon**: 💬  

**Availability**:
- requiresInput: true
- canBeFirst: false
- canOutput: true

**Parameters**:
- `channel` (string, required): チャンネルID
- `thread_ts` (string, required): スレッドのタイムスタンプ
- `text` (string, required): 返信テキスト
- `broadcast` (boolean): チャンネルにも表示

#### 11. リアクションを追加 (add-reaction)
**Category**: Action  
**Internal Mode**: transform  
**Description**: メッセージにリアクションを追加  
**Icon**: 😊  

**Parameters**:
- `channel` (string, required): チャンネルID
- `timestamp` (string, required): メッセージのタイムスタンプ
- `name` (string, required): リアクション名（例: thumbsup）

#### 12. チャンネルを作成 (create-channel)
**Category**: Action  
**Internal Mode**: transform  
**Description**: 新しいチャンネルを作成  
**Icon**: ➕  

**Parameters**:
- `name` (string, required): チャンネル名
- `is_private` (boolean): プライベートチャンネル
- `description` (string): チャンネルの説明
- `team_id` (string): チームID

#### 13. ユーザーを招待 (invite-user)
**Category**: Action  
**Internal Mode**: transform  
**Description**: チャンネルにユーザーを招待  
**Icon**: 👥  

**Parameters**:
- `channel` (string, required): チャンネルID
- `users` (array, required): ユーザーIDの配列

#### 14. メッセージを更新 (update-message)
**Category**: Action  
**Internal Mode**: transform  
**Description**: 送信済みメッセージを更新  
**Icon**: ✏️  

**Parameters**:
- `channel` (string, required): チャンネルID
- `ts` (string, required): メッセージのタイムスタンプ
- `text` (string, required): 新しいテキスト
- `blocks` (array): 新しいBlock Kit

#### 15. メッセージを削除 (delete-message)
**Category**: Action  
**Internal Mode**: transform  
**Description**: メッセージを削除  
**Icon**: 🗑️  

**Parameters**:
- `channel` (string, required): チャンネルID
- `ts` (string, required): メッセージのタイムスタンプ

### モニターアクション

#### 16. チャンネル活動を監視 (monitor-channel-activity)
**Category**: Monitor  
**Internal Mode**: monitor  
**Description**: チャンネルの活動を継続監視  
**Icon**: 📊  

**Availability**:
- requiresInput: false
- canBeFirst: true
- canOutput: true

**Parameters**:
- `channels` (array, required): 監視するチャンネル
- `checkInterval` (number): チェック間隔（秒）
- `metrics` (array): 監視メトリクス ['message_count', 'active_users', 'reaction_count']
- `alertThreshold` (object): アラート閾値

**Output**:
```typescript
{
  activity: {
    channel: string;
    period: string;
    metrics: {
      messageCount: number;
      activeUsers: number;
      reactionCount: number;
      threadCount: number;
      fileCount: number;
    };
    topUsers: Array<{
      id: string;
      name: string;
      messageCount: number;
    }>;
    trends: {
      messageGrowth: number;
      userGrowth: number;
    };
  };
  alerts?: Array<{
    type: string;
    message: string;
    value: number;
    threshold: number;
  }>;
}
```

## Common Parameters
全アクションで共通のパラメータ：

```typescript
{
  // 認証情報
  token: string;            // Slack Bot Token (sensitive)
  workspace?: string;       // Workspace ID
  
  // Bot設定
  botName?: string;         // Botの表示名
  botIcon?: string;         // Botのアイコン
  
  // オプション設定
  retryOnRateLimit?: boolean;  // レート制限時のリトライ
  timeout?: number;             // タイムアウト（ミリ秒）
}
```

## エラーハンドリング

### エラーコード
```typescript
enum SlackErrorCode {
  AUTH_FAILED = 'SLK_001',
  CHANNEL_NOT_FOUND = 'SLK_002',
  USER_NOT_FOUND = 'SLK_003',
  MESSAGE_NOT_FOUND = 'SLK_004',
  RATE_LIMITED = 'SLK_005',
  PERMISSION_DENIED = 'SLK_006',
  INVALID_REQUEST = 'SLK_007',
  NETWORK_ERROR = 'SLK_008',
  FILE_TOO_LARGE = 'SLK_009',
  WORKSPACE_INACTIVE = 'SLK_010'
}
```

## アクション選択のガイドライン

### ワークフローの開始点として使える
- 📨 メッセージを受信
- 🔔 メンションを受信
- 👍 リアクションを検知
- 📋 チャンネル一覧を取得
- 📜 メッセージ履歴を取得
- 👤 ユーザー情報を取得
- 📁 ファイル一覧を取得
- 📊 チャンネル活動を監視

### 前のノードからの入力が必要
- 📤 メッセージを送信
- 📎 ファイルを送信
- 💬 スレッドに返信

### 独立して実行可能
- 😊 リアクションを追加
- ➕ チャンネルを作成
- 👥 ユーザーを招待
- ✏️ メッセージを更新
- 🗑️ メッセージを削除

## 使用例

### 自動応答ボット
1. 「メッセージを受信」でキーワードを検知
2. 「メッセージを送信」で自動応答
3. 「リアクションを追加」で確認マーク

### ファイル配信ワークフロー
1. 「ファイルを送信」で複数チャンネルに配信
2. 「スレッドに返信」で説明を追加
3. 「メンションを受信」で質問に対応

### チャンネル管理
1. 「チャンネル活動を監視」で活動状況を把握
2. 「チャンネル一覧を取得」で整理対象を特定
3. 「チャンネルを作成」で新規チャンネル作成

## Block Kit対応

### サポートされるブロック
- **Section**: テキストとアクセサリ
- **Divider**: 区切り線
- **Image**: 画像表示
- **Actions**: ボタン、選択メニュー
- **Context**: 補足情報
- **Input**: フォーム入力
- **Header**: ヘッダー
- **File**: ファイル表示
- **Video**: ビデオ埋め込み

## 制限事項

1. **レート制限**: Tier別（1-50+ requests/min）
2. **メッセージサイズ**: 最大40,000文字
3. **ファイルサイズ**: フリープラン5MB、有料プラン1GB
4. **チャンネル数**: ワークスペースによる制限

## パフォーマンス最適化

1. **バッチ処理**: 複数メッセージの一括送信
2. **キャッシング**: ユーザー情報のキャッシュ
3. **レート制限対策**: 自動リトライとバックオフ
4. **接続プーリング**: WebSocket接続の再利用
5. **ペイロード最適化**: 不要なフィールドの除外

## セキュリティ考慮事項

1. **トークン管理**: Bot Tokenの安全な保管
2. **スコープ制限**: 最小限の権限設定
3. **メッセージ検証**: 署名の検証
4. **プライバシー**: DM・プライベートチャンネルの扱い
5. **監査ログ**: 重要操作のログ記録
