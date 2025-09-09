# OpenAI 統合ノード仕様書

**バージョン**: 2.0.0  
**ステータス**: ✅ アクションベース実装  
**最終更新**: 2025-09-03  
**カテゴリ**: AI  
**アーキテクチャ**: Action-based  

## 概要

OpenAI APIとの連携を行うノード。ユーザーは技術的な「モード」を意識することなく、自然な言葉で表現されたアクションを選択して、テキスト生成、画像生成、分析、翻訳などのAI機能を活用できます。

## Node Metadata

```typescript
interface OpenAINodeMetadata {
  id: 'openai';
  name: 'OpenAI';
  description: 'AI処理とコンテンツ生成';
  version: '2.0.0';
  category: 'ai';
  icon: '🤖';
  actions: NodeAction[];
}
```

## Actions（アクション一覧）

### データ取得アクション

#### 1. モデル一覧を取得 (list-models)
**Category**: Query  
**Internal Mode**: input  
**Description**: 利用可能なAIモデル一覧を取得  
**Icon**: 📋  

**Availability**:
- requiresInput: false
- canBeFirst: true
- canOutput: true

**Parameters**:
- `includeDetails` (boolean): 詳細情報を含める

**Output**:
```typescript
{
  models: Array<{
    id: string;
    name: string;
    type: 'text' | 'image' | 'embedding' | 'audio';
    contextLength?: number;
    pricing?: {
      input: number;
      output: number;
    };
  }>;
  totalCount: number;
}
```

#### 2. 使用状況を確認 (check-usage)
**Category**: Query  
**Internal Mode**: input  
**Description**: APIの使用状況と残高を確認  
**Icon**: 💰  

**Availability**:
- requiresInput: false
- canBeFirst: true
- canOutput: true

**Parameters**:
- `period` (select): 期間 ['current_month', 'last_month', 'custom']
- `startDate` (string): 開始日（period=customの場合）
- `endDate` (string): 終了日（period=customの場合）

**Output**:
```typescript
{
  usage: {
    totalTokens: number;
    totalCost: number;
    remaining: number;
    limit: number;
  };
  breakdown: {
    gpt4: { tokens: number; cost: number; };
    gpt3_5: { tokens: number; cost: number; };
    dalle: { images: number; cost: number; };
    embeddings: { tokens: number; cost: number; };
  };
}
```

### データ操作アクション

#### 3. テキストを生成 (generate-text)
**Category**: Action  
**Internal Mode**: transform  
**Description**: AIでテキストを生成  
**Icon**: ✍️  

**Availability**:
- requiresInput: true
- canBeFirst: false
- canOutput: true

**Parameters**:
- `prompt` (string): プロンプト（入力がない場合）
- `model` (select): モデル選択
  - options: ['gpt-4-turbo', 'gpt-4', 'gpt-3.5-turbo', 'gpt-3.5-turbo-16k']
  - defaultValue: 'gpt-3.5-turbo'
- `temperature` (number): 創造性（0-2）
- `maxTokens` (number): 最大トークン数
- `systemMessage` (string): システムメッセージ
- `responseFormat` (select): レスポンス形式 ['text', 'json', 'markdown']

**Input Required**: 
- テキストデータまたは構造化データ

**Output**:
```typescript
{
  text: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    cost: number;
  };
  model: string;
  finishReason: string;
}
```

#### 4. 画像を生成 (generate-image)
**Category**: Action  
**Internal Mode**: transform  
**Description**: プロンプトから画像を生成  
**Icon**: 🎨  

**Availability**:
- requiresInput: false
- canBeFirst: true
- canOutput: true

**Parameters**:
- `prompt` (string, required): 画像生成プロンプト
- `model` (select): モデル ['dall-e-3', 'dall-e-2']
- `size` (select): サイズ
  - DALL-E 3: ['1024x1024', '1024x1792', '1792x1024']
  - DALL-E 2: ['256x256', '512x512', '1024x1024']
- `quality` (select): 品質 ['standard', 'hd']
- `style` (select): スタイル ['vivid', 'natural']
- `n` (number): 生成枚数（DALL-E 2のみ、1-10）

**Output**:
```typescript
{
  images: Array<{
    url: string;
    data?: Buffer;
    revisedPrompt?: string;
  }>;
  model: string;
  cost: number;
}
```

#### 5. 画像を分析 (analyze-image)
**Category**: Action  
**Internal Mode**: transform  
**Description**: 画像の内容を分析して説明  
**Icon**: 🔍  

**Availability**:
- requiresInput: true
- canBeFirst: false
- canOutput: true

**Parameters**:
- `prompt` (string): 分析指示（例：「この画像に何が写っていますか？」）
- `model` (select): モデル ['gpt-4-vision-preview', 'gpt-4-turbo']
- `maxTokens` (number): 最大トークン数
- `detail` (select): 詳細度 ['low', 'high', 'auto']

**Input Required**: 
- 画像データ（Buffer）

**Output**:
```typescript
{
  analysis: string;
  objects?: Array<{
    name: string;
    confidence: number;
    boundingBox?: object;
  }>;
  text?: string;
  colors?: string[];
  usage: {
    tokens: number;
    cost: number;
  };
}
```

#### 6. テキストを要約 (summarize-text)
**Category**: Action  
**Internal Mode**: transform  
**Description**: 長文を要約  
**Icon**: 📝  

**Availability**:
- requiresInput: true
- canBeFirst: false
- canOutput: true

**Parameters**:
- `style` (select): 要約スタイル
  - options: ['concise', 'detailed', 'bullet_points', 'key_points']
  - defaultValue: 'concise'
- `maxLength` (number): 最大文字数
- `language` (select): 出力言語 ['japanese', 'english', 'auto']
- `focusPoints` (array): 重点項目

**Input Required**: 
- テキストデータ

**Output**:
```typescript
{
  summary: string;
  keyPoints?: string[];
  wordCount: number;
  reductionRate: number;
  usage: {
    tokens: number;
    cost: number;
  };
}
```

#### 7. テキストを翻訳 (translate-text)
**Category**: Action  
**Internal Mode**: transform  
**Description**: テキストを他言語に翻訳  
**Icon**: 🌐  

**Availability**:
- requiresInput: true
- canBeFirst: false
- canOutput: true

**Parameters**:
- `targetLanguage` (select, required): 翻訳先言語
  - options: ['japanese', 'english', 'chinese', 'korean', 'spanish', 'french', 'german', 'italian', 'portuguese', 'russian', 'arabic', 'hindi']
- `sourceLanguage` (select): 元の言語 ['auto', '...']
- `tone` (select): トーン ['formal', 'casual', 'business', 'technical']
- `preserveFormatting` (boolean): フォーマット保持

**Input Required**: 
- テキストデータ

**Output**:
```typescript
{
  translatedText: string;
  sourceLanguage: string;
  targetLanguage: string;
  confidence: number;
  usage: {
    tokens: number;
    cost: number;
  };
}
```

#### 8. 埋め込みを生成 (generate-embeddings)
**Category**: Action  
**Internal Mode**: transform  
**Description**: テキストの埋め込みベクトルを生成  
**Icon**: 🔢  

**Availability**:
- requiresInput: true
- canBeFirst: false
- canOutput: true

**Parameters**:
- `model` (select): モデル
  - options: ['text-embedding-3-small', 'text-embedding-3-large', 'text-embedding-ada-002']
  - defaultValue: 'text-embedding-3-small'
- `dimensions` (number): ベクトル次元数（モデルによる）

**Input Required**: 
- テキストデータまたはテキスト配列

**Output**:
```typescript
{
  embeddings: Array<{
    text: string;
    vector: number[];
    index: number;
  }>;
  model: string;
  dimensions: number;
  usage: {
    tokens: number;
    cost: number;
  };
}
```

#### 9. チャット会話 (chat-conversation)
**Category**: Action  
**Internal Mode**: transform  
**Description**: 対話形式でAIと会話  
**Icon**: 💬  

**Availability**:
- requiresInput: false
- canBeFirst: true
- canOutput: true

**Parameters**:
- `messages` (array): 会話履歴
- `model` (select): モデル選択
- `temperature` (number): 創造性
- `maxTokens` (number): 最大トークン数
- `systemMessage` (string): システムメッセージ
- `functions` (array): 関数定義（Function Calling）
- `tools` (array): ツール定義

**Output**:
```typescript
{
  message: string;
  role: 'assistant';
  functionCall?: {
    name: string;
    arguments: object;
  };
  toolCalls?: Array<{
    id: string;
    type: string;
    function: {
      name: string;
      arguments: string;
    };
  }>;
  usage: {
    tokens: number;
    cost: number;
  };
}
```

#### 10. コードを生成 (generate-code)
**Category**: Action  
**Internal Mode**: transform  
**Description**: 指示からコードを生成  
**Icon**: 👨‍💻  

**Availability**:
- requiresInput: false
- canBeFirst: true
- canOutput: true

**Parameters**:
- `instruction` (string, required): コード生成指示
- `language` (select): プログラミング言語
  - options: ['javascript', 'typescript', 'python', 'java', 'csharp', 'go', 'rust', 'php', 'ruby', 'swift', 'kotlin', 'sql', 'html', 'css']
- `framework` (string): フレームワーク（例：React, Django）
- `style` (select): コーディングスタイル ['clean', 'compact', 'documented']
- `includeTests` (boolean): テストコード含める

**Output**:
```typescript
{
  code: string;
  language: string;
  explanation?: string;
  tests?: string;
  dependencies?: string[];
  usage: {
    tokens: number;
    cost: number;
  };
}
```

### モニターアクション

#### 11. APIクォータを監視 (monitor-quota)
**Category**: Monitor  
**Internal Mode**: monitor  
**Description**: API使用量とクォータを継続監視  
**Icon**: 📊  

**Availability**:
- requiresInput: false
- canBeFirst: true
- canOutput: true

**Parameters**:
- `checkInterval` (number): チェック間隔（分）
- `alertThreshold` (object): アラート閾値
  - `usage` (number): 使用率（%）
  - `cost` (number): コスト（$）
  - `rateLimit` (number): レート制限警告（%）
- `includeBreakdown` (boolean): 詳細内訳を含める

**Output**:
```typescript
{
  status: {
    healthy: boolean;
    warnings: string[];
    errors: string[];
  };
  metrics: {
    currentUsage: number;
    limit: number;
    percentage: number;
    estimatedCost: number;
    rateLimit: {
      remaining: number;
      reset: Date;
    };
  };
  alerts?: Array<{
    type: 'usage' | 'cost' | 'rate_limit';
    severity: 'info' | 'warning' | 'error';
    message: string;
  }>;
}
```

## Common Parameters
全アクションで共通のパラメータ：

```typescript
{
  // 認証情報
  apiKey: string;           // OpenAI API Key (sensitive)
  organization?: string;    // Organization ID
  
  // デフォルト設定
  defaultModel?: string;    // デフォルトモデル
  maxRetries?: number;      // 最大リトライ回数
  timeout?: number;         // タイムアウト（ミリ秒）
  
  // コスト管理
  maxCostPerRequest?: number;  // リクエスト毎の最大コスト
  monthlyBudget?: number;       // 月間予算
}
```

## エラーハンドリング

### エラーコード
```typescript
enum OpenAIErrorCode {
  AUTH_FAILED = 'OAI_001',
  RATE_LIMITED = 'OAI_002',
  QUOTA_EXCEEDED = 'OAI_003',
  INVALID_REQUEST = 'OAI_004',
  MODEL_NOT_AVAILABLE = 'OAI_005',
  CONTENT_POLICY = 'OAI_006',
  TIMEOUT = 'OAI_007',
  SERVICE_ERROR = 'OAI_008',
  CONTEXT_LENGTH_EXCEEDED = 'OAI_009',
  BILLING_ISSUE = 'OAI_010'
}
```

## アクション選択のガイドライン

### ワークフローの開始点として使える
- 📋 モデル一覧を取得
- 💰 使用状況を確認
- 🎨 画像を生成
- 💬 チャット会話
- 👨‍💻 コードを生成
- 📊 APIクォータを監視

### 前のノードからの入力が必要
- ✍️ テキストを生成
- 🔍 画像を分析
- 📝 テキストを要約
- 🌐 テキストを翻訳
- 🔢 埋め込みを生成

## 使用例

### コンテンツ生成ワークフロー
1. 「テキストを生成」でブログ記事を作成
2. 「画像を生成」でアイキャッチ画像を作成
3. 「テキストを要約」でSNS用の要約を生成

### 多言語対応ワークフロー
1. 「テキストを翻訳」で複数言語に翻訳
2. 各言語版で「テキストを要約」
3. 「埋め込みを生成」で検索用ベクトル化

### 画像分析ワークフロー
1. 画像を「画像を分析」で内容認識
2. 分析結果を「テキストを生成」で詳細説明
3. 「テキストを翻訳」で多言語化

## モデル詳細

### テキストモデル
- **GPT-4 Turbo**: 最新の高性能モデル（128K context）
- **GPT-4**: 高品質な推論と創造性（8K/32K context）
- **GPT-3.5 Turbo**: 高速・低コスト（4K/16K context）

### 画像モデル
- **DALL-E 3**: 高品質・高精度な画像生成
- **DALL-E 2**: 基本的な画像生成

### 埋め込みモデル
- **text-embedding-3-large**: 高精度（3072次元）
- **text-embedding-3-small**: バランス型（1536次元）
- **text-embedding-ada-002**: レガシー（1536次元）

## 制限事項

1. **レート制限**: ティアによる（3-10,000 RPM）
2. **トークン制限**: モデルによる（4K-128K）
3. **画像サイズ**: DALL-E 3は最大1792x1792
4. **コスト**: 使用量に応じた従量課金

## パフォーマンス最適化

1. **モデル選択**: タスクに適したモデルを選択
2. **プロンプトエンジニアリング**: 効果的なプロンプト設計
3. **キャッシング**: 同じリクエストの結果をキャッシュ
4. **バッチ処理**: 複数リクエストを効率的に処理
5. **ストリーミング**: 長い応答をストリーミングで取得
