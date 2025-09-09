# 統合ノード設計提案

## 概要
現在のノードタイプ分類（トリガー、処理、アウトプット）を廃止し、SaaS/サービスごとに統合されたノードタイプを実装する新しい設計を提案します。

## 重要な設計原則
**標準化されたハンドラー構成**: すべてのノードは、その種類や機能に関わらず、必ず**2つの接続ハンドラー（input/output）**を持ちます。これにより：
- **複数ノード接続**: 各ハンドラーは複数のノードと接続可能
- **一貫性**: すべてのノードが同じ接続インターフェースを持つ
- **簡潔性**: 接続ロジックがシンプルで予測可能

## 現在の課題
1. **柔軟性の欠如**: 同じSaaSが複数の役割を持つ場合、別々のノードを作成する必要がある
   - 例: Google DriveはInput/Output両方の機能を持つが、`google-drive-input`と`google-drive-output`という2つのノードが必要
2. **メンテナンスの複雑性**: 同じSaaSの認証ロジックやAPIクライアントコードが複数箇所に重複
3. **ユーザー体験の低下**: ユーザーは同じサービスに対して複数のノードを使い分ける必要がある

## 新しい設計

### 1. ノード動作モード (Node Operation Mode)
各ノードは「モード」パラメータを持ち、そのモードによって動作が変化します：

```typescript
export type NodeOperationMode = 
  | 'trigger'     // イベントをトリガーとしてワークフローを開始
  | 'input'       // データを取得して次のノードに渡す
  | 'output'      // 前のノードからのデータを保存/送信
  | 'transform'   // データを変換/処理
  | 'passthrough' // データを取得して変換し、次のノードに渡す
  | 'monitor'     // データの変化を監視
```

### 2. 統一ハンドラー構成
すべてのノードは2つの標準化されたハンドラーを持ちます：

```typescript
export interface StandardNodeHandlers {
  // 入力ハンドラー（左側）- 複数のソースから接続を受信可能
  input: {
    id: 'input';
    type: 'target';
    position: 'left';
    maxConnections: Infinity;
  };
  // 出力ハンドラー（右側）- 複数のターゲットへ接続可能
  output: {
    id: 'output';
    type: 'source';
    position: 'right';
    maxConnections: Infinity;
  };
}

export interface DynamicNodeMetadata extends NodeMetadata {
  // 標準化されたハンドラー構成（全ノード共通）
  handlers: StandardNodeHandlers;
  
  // サポートされるモード
  supportedModes: NodeOperationMode[];
  // デフォルトモード
  defaultMode: NodeOperationMode;
  
  // モードによってハンドラーの使用方法が変わる
  handlerBehavior: {
    [mode in NodeOperationMode]?: {
      input: {
        active: boolean;  // このモードで入力を受け付けるか
        dataType: string; // 受け付けるデータタイプ
      };
      output: {
        active: boolean;  // このモードで出力を生成するか
        dataType: string; // 出力するデータタイプ
      };
    };
  };
}
```

### 3. 統合ノードの実装例: Google Drive

#### モード別の動作

**Trigger Mode** (トリガーモード)
- 機能: Google Driveの特定フォルダを監視し、新しいファイルがアップロードされたらワークフローを開始
- Input Handler: 非アクティブ（ワークフローの開始点）
- Output Handler: アクティブ
  - 送信データ: ファイルデータとメタデータ
  - 複数ノードへの分岐送信可能

**Input Mode** (入力モード)
- 機能: 指定されたファイルを取得
- Input Handler: アクティブ（オプショナル）
  - 受信データ: `fileId` または `searchQuery`（前のノードから受け取る場合）
- Output Handler: アクティブ
  - 送信データ: ファイルデータとメタデータ
  - 複数ノードへの分岐送信可能

**Output Mode** (出力モード)
- 機能: ファイルをGoogle Driveに保存
- Input Handler: アクティブ
  - 受信データ: 保存するファイルデータ（複数のソースから受信可能）
- Output Handler: アクティブ
  - 送信データ: 保存結果（fileId、URL）
  - 次のノードへの継続処理可能

**Transform Mode** (変換モード)
- 機能: Google Drive内でファイルを移動/リネーム
- Input Handler: アクティブ
  - 受信データ: ファイルIDと操作情報
- Output Handler: アクティブ
  - 送信データ: 操作結果とステータス
  - パイプライン処理の継続可能

### 4. 実装の利点

1. **コードの再利用性向上**
   - 認証ロジックの一元化
   - APIクライアントの共有
   - 共通のエラーハンドリング

2. **ユーザー体験の向上**
   - 一つのノードで複数の機能を提供
   - 直感的な設定フロー
   - 学習コストの削減

3. **拡張性の向上**
   - 新しいモードの追加が容易
   - 既存ノードへの機能追加が簡単
   - プラグイン形式での機能拡張が可能

### 5. 移行計画

#### Phase 1: 基盤の準備
1. `DynamicNodeMetadata`インターフェースの実装
2. 動的ポート構成システムの実装
3. モード切り替えUIの実装

#### Phase 2: 統合ノードの実装
1. Google Driveノードの統合実装
2. 既存の分離ノードとの互換性維持
3. テストとバリデーション

#### Phase 3: 段階的移行
1. 新規ユーザーには統合ノードを提供
2. 既存ユーザーには移行ガイドを提供
3. 旧ノードの段階的廃止

### 6. UIの変更案

ノードパレットの構成を以下のように変更：

**現在:**
```
- Triggers
  - Webhook Trigger
  - Google Drive Input
- Processing
  - Resize
  - Rotate
- Outputs
  - Webhook Output
  - Google Drive Output
```

**新設計:**
```
- Services
  - Google Drive (trigger/input/output/transform)
  - Webhook (trigger/output)
  - AWS S3 (trigger/input/output)
  - Dropbox (trigger/input/output)
- Processing
  - Image Resize
  - Image Rotate
  - Format Convert
```

### 7. 設定画面の例

```typescript
// Google Driveノードの設定UI
interface GoogleDriveNodeConfig {
  // 基本設定
  mode: 'trigger' | 'input' | 'output' | 'transform';
  
  // 認証設定
  authMethod: 'oauth2' | 'service_account';
  credentials: string; // 暗号化された認証情報
  
  // モード別設定
  modeConfig: {
    // Trigger Mode
    trigger?: {
      folderId: string;
      pollInterval: number;
      fileTypes: string[];
    };
    
    // Input Mode
    input?: {
      source: 'id' | 'path' | 'search';
      fileId?: string;
      filePath?: string;
      searchQuery?: string;
    };
    
    // Output Mode
    output?: {
      destination: 'folder' | 'root';
      folderId?: string;
      namingStrategy: 'timestamp' | 'uuid' | 'custom';
      overwrite: boolean;
    };
    
    // Transform Mode
    transform?: {
      operation: 'move' | 'rename' | 'copy';
      targetFolderId?: string;
      newName?: string;
    };
  };
}
```

## 技術的実装詳細

### BaseUnifiedNode クラス

```typescript
export abstract class BaseUnifiedNode extends BaseNode {
  protected currentMode: NodeOperationMode;
  protected readonly handlers: StandardNodeHandlers;
  
  constructor(metadata: DynamicNodeMetadata) {
    super(metadata);
    this.currentMode = metadata.defaultMode;
    // すべてのノードが同じハンドラー構成を持つ
    this.handlers = {
      input: {
        id: 'input',
        type: 'target',
        position: 'left',
        maxConnections: Infinity
      },
      output: {
        id: 'output',
        type: 'source',
        position: 'right',
        maxConnections: Infinity
      }
    };
  }
  
  // モード変更（ハンドラーの構成は変わらない、動作のみ変化）
  public setMode(mode: NodeOperationMode): void {
    if (!this.isModeSupported(mode)) {
      throw new Error(`Mode ${mode} is not supported by this node`);
    }
    this.currentMode = mode;
  }
  
  // ハンドラーの有効性を確認
  public isInputActive(): boolean {
    const behavior = this.metadata.handlerBehavior[this.currentMode];
    return behavior?.input?.active ?? false;
  }
  
  public isOutputActive(): boolean {
    const behavior = this.metadata.handlerBehavior[this.currentMode];
    return behavior?.output?.active ?? true;
  }
  
  // モードに応じた実行ロジック
  public async execute(inputs: NodeInput[], context: NodeContext): Promise<NodeExecutionResult> {
    // 複数の入力を処理（マージ機能）
    const mergedInputs = this.mergeInputs(inputs);
    
    switch (this.currentMode) {
      case 'trigger':
        return this.executeTrigger(mergedInputs, context);
      case 'input':
        return this.executeInput(mergedInputs, context);
      case 'output':
        return this.executeOutput(mergedInputs, context);
      case 'transform':
        return this.executeTransform(mergedInputs, context);
      default:
        throw new Error(`Unsupported mode: ${this.currentMode}`);
    }
  }
  
  // 複数の入力をマージ
  protected mergeInputs(inputs: NodeInput[]): NodeInput {
    // デフォルトの実装：最後の入力を使用
    // 子クラスでカスタムマージロジックを実装可能
    return inputs[inputs.length - 1] || {};
  }
  
  // 各モードの実装を子クラスで定義
  protected abstract executeTrigger(inputs: NodeInput, context: NodeContext): Promise<NodeExecutionResult>;
  protected abstract executeInput(inputs: NodeInput, context: NodeContext): Promise<NodeExecutionResult>;
  protected abstract executeOutput(inputs: NodeInput, context: NodeContext): Promise<NodeExecutionResult>;
  protected abstract executeTransform(inputs: NodeInput, context: NodeContext): Promise<NodeExecutionResult>;
}
```

## まとめ

この新しい統合ノード設計により、以下の目標を達成できます：

1. **柔軟性**: 一つのノードで複数の機能を提供
2. **保守性**: コードの重複を削減し、メンテナンスを簡素化
3. **拡張性**: 新しい機能やモードの追加が容易
4. **ユーザビリティ**: より直感的で使いやすいインターフェース

この設計により、workflow-appプラットフォームはより強力で柔軟な画像処理ワークフローツールとなります。