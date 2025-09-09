# ワークフローエディタ仕様書

## 概要
workflow-appのワークフローエディタは、画像処理パイプラインを視覚的に構築・管理するためのインタラクティブなノードベースエディタです。

## 技術スタック
- **React Flow** (@xyflow/react): ノードベースエディタの基盤
- **HeroUI**: UIコンポーネントライブラリ
- **Zustand**: 状態管理
- **Tailwind CSS**: スタイリング

## エディタの主要機能

### 1. ノード操作
#### 1.1 ノードの追加
- **方法**: ノードパレットからドラッグ＆ドロップ
- **フィードバック**: ドラッグ中のカーソル変更、ドロップ可能エリアのハイライト

#### 1.2 ノードの移動
- **方法**: ノードをドラッグして位置を変更
- **制約**: キャンバス内での移動のみ許可
- **グリッドスナップ**: 12pxグリッドにスナップ（オプション）

#### 1.3 ノードの選択
- **シングル選択**: ノードをクリック
- **複数選択**: Shift+クリック または 範囲選択
- **選択表示**: 選択されたノードは青い枠線で強調

#### 1.4 ノードの削除
- **方法**: 選択してDeleteキーまたは削除ボタン
- **確認**: 重要なノードの削除時は確認ダイアログ

### 2. エッジ（接続）操作

#### 接続ルール
- **ハンドル構成**: 各ノードは必ず2つのハンドル（input: 左側、output: 右側）を持つ
- **複数接続**: 
  - 1つのinputハンドルは複数のoutputハンドルから接続を受け取れる（マージ）
  - 1つのoutputハンドルは複数のinputハンドルへ接続できる（ブランチ）
- **データフロー**: outputハンドルからinputハンドルへ単方向にデータが流れる

#### 2.1 接続の作成
- **方法**: outputハンドル（右側）からinputハンドル（左側）へドラッグ
- **検証**: 
  - 接続前に互換性チェック
  - 循環参照の検出（接続によってループが発生しないか確認）
  - 同じノード間の重複接続防止
- **フィードバック**: 
  - 接続可能な場合は緑で表示
  - 不可能な場合は赤で表示
  - 既に接続済みの場合は黄色で表示

#### 2.2 接続の削除
- **方法**: エッジを選択してDeleteキー
- **確認**: なし（即座に削除）

#### 2.3 接続の視覚表現
```typescript
interface EdgeStyle {
  // 通常状態
  default: {
    stroke: '#6b7280';
    strokeWidth: 2;
    animated: false;
  };
  // 選択状態
  selected: {
    stroke: '#3b82f6';
    strokeWidth: 3;
    animated: true;
  };
  // 実行中
  executing: {
    stroke: '#10b981';
    strokeWidth: 2;
    animated: true;
    animationSpeed: 'fast';
  };
  // エラー状態
  error: {
    stroke: '#ef4444';
    strokeWidth: 2;
    animated: false;
  };
}

### 3. キャンバス操作
#### 3.1 パン（移動）
- **方法**: スペースキー+ドラッグ または マウスホイールクリック+ドラッグ
- **範囲**: 無制限

#### 3.2 ズーム
- **方法**: マウスホイール または コントロールバーのズームボタン
- **範囲**: 10% - 200%
- **フィットビュー**: すべてのノードを表示する自動ズーム

### 4. UI/UXデザイン

#### 4.1 カラーテーマ
```css
/* ライトテーマ（デフォルト） */
--canvas-background: #f9fafb;
--canvas-grid: #e5e7eb;
--node-background: #ffffff;
--node-border: #d1d5db;
--node-selected: #3b82f6;
--edge-default: #6b7280;
--edge-selected: #3b82f6;
--text-primary: #111827;
--text-secondary: #6b7280;
```

```css
/* ダークテーマ */
--canvas-background: #1f2937;
--canvas-grid: #374151;
--node-background: #374151;
--node-border: #4b5563;
--node-selected: #60a5fa;
--edge-default: #9ca3af;
--edge-selected: #60a5fa;
--text-primary: #f3f4f6;
--text-secondary: #d1d5db;
```

#### 4.2 レイアウト
```
+----------------------------------+
| Header (60px)                    |
| - Title                          |
| - Save/Test buttons              |
| - Validation status              |
+----------------------------------+
| Main Content                     |
| +----------+--------------------+|
| | Node     | Canvas             ||
| | Palette  | - React Flow       ||
| | (250px)  | - Controls         ||
| |          | - MiniMap          ||
| +----------+--------------------+|
| | Config Panel (300px)           ||
| | (Conditional)                  ||
| +--------------------------------+|
+----------------------------------+
```

### 5. ノードタイプ

**重要**: すべてのノードは種類に関わらず、統一された接続ハンドル構成を持ちます：
- **Input Handler（左側）**: データを受け取るための接続ポイント
- **Output Handler（右側）**: データを送信するための接続ポイント

#### 5.1 トリガーノード
- **Webhook Trigger**: 外部からのWebhook呼び出しを受信
  - 設定項目: エンドポイント、メソッド、認証
  - Input: なし（ワークフローの開始点）
  - Output: 受信したデータを次のノードへ送信

#### 5.2 処理ノード
- **Resize**: 画像のリサイズ
  - 設定項目: 幅、高さ、アスペクト比維持、フィット方法
  - Input: 画像データを受信
  - Output: リサイズ済み画像を送信
- **Format Convert**: 画像フォーマット変換
  - 設定項目: 出力フォーマット（JPEG, PNG, WebP）
  - Input: 画像データを受信
  - Output: 変換済み画像を送信
- **Compress**: 画像圧縮
  - 設定項目: 品質（1-100）、最適化レベル
  - Input: 画像データを受信
  - Output: 圧縮済み画像を送信

#### 5.3 出力ノード
- **Webhook Output**: 処理結果を外部へ送信
  - 設定項目: URL、メソッド、ヘッダー、認証
  - Input: 送信するデータを受信
  - Output: 送信結果のステータス（成功/失敗）

### 6. バリデーション

#### 6.1 ノードバリデーション
- 必須設定の確認
- 入力値の範囲チェック
- フォーマット検証

#### 6.2 フローバリデーション
- 開始ノードの存在確認
- 終了ノードの存在確認
- 循環参照の検出
- 孤立ノードの検出

#### 6.3 エラー表示
- ノード上にエラーアイコン表示
- ヘッダーにエラーサマリー
- エラーパネルで詳細表示

### 7. データバインディング機能

#### 7.1 概要
ノード間でデータを動的に受け渡すための高度な設定機能。ノードのパラメータを上流ノードの出力データにバインドできる。

#### 7.2 バインディングモード

| モード | 説明 | 使用例 |
|--------|------|---------|
| **Static** | 固定値を直接入力 | 定数値、設定値 |
| **Dynamic** | 接続されたノードの出力を参照 | 前処理結果の利用 |
| **Expression** | JavaScript式で値を計算 | データの変換、条件分岐 |

#### 7.3 Data Selectorコンポーネント

##### UI構成
```typescript
interface DataSelectorUI {
  // モード選択タブ
  tabs: ['Static', 'Dynamic', 'Expression'];
  
  // Dynamicモードのフィールド
  dynamicMode: {
    sourceNodeDropdown: SelectComponent;  // 接続ノード選択
    fieldSearchBox: InputComponent;       // フィールド検索
    fieldList: ScrollableList;            // 利用可能フィールド一覧
    preview: DataPreview;                 // サンプルデータ表示
  };
  
  // Expressionモードのフィールド
  expressionMode: {
    codeEditor: TextArea;                 // 式エディタ
    inputHints: ChipList;                 // 利用可能な入力変数
    validation: ErrorMessage;              // 検証結果
  };
}
```

##### 動作フロー
1. **ノード接続検出**: 現在のノードに接続されている上流ノードを自動検出
2. **フィールド探索**: 選択したノードの出力フィールドを階層的に表示
3. **バインディング設定**: 選択したフィールドをパラメータにバインド
4. **プレビュー**: サンプルデータで結果を事前確認

#### 7.4 サンプルデータ生成

各ノードタイプに応じた現実的なサンプルデータを自動生成：

```typescript
// Google Driveノードのサンプル
{
  fileId: '1234567890abcdef',
  fileUrl: 'https://drive.google.com/file/d/...',
  fileName: 'example.jpg',
  mimeType: 'image/jpeg',
  size: 1024000,
  uploadedAt: '2025-09-01T10:00:00Z'
}

// Webhookノードのサンプル
{
  body: { 
    message: 'Sample webhook data',
    timestamp: 1693564800000,
    userId: 'user123'
  },
  headers: {
    'content-type': 'application/json',
    'x-webhook-signature': 'abc123'
  }
}
```

#### 7.5 データフロー可視化

- **接続線のアニメーション**: データフロー中の接続を動的に表示
- **バインディングインジケーター**: バインドされたパラメータにアイコン表示
- **タイプチップ**: データ型を色分けしたチップで表示

### 8. 保存とロード

#### 8.1 自動保存
- 変更から5秒後に自動保存（デバウンス）
- 保存中のインジケーター表示

#### 8.2 手動保存
- Ctrl+S または 保存ボタン
- 成功/失敗のトースト通知

#### 8.3 データ構造
```typescript
interface WorkflowData {
  id: string;
  name: string;
  description?: string;
  nodes: Array<{
    id: string;
    type: string;
    position: { x: number; y: number };
    config: Record<string, any>;
    bindings?: Record<string, DataBinding>; // パラメータバインディング
  }>;
  edges: Array<{
    id: string;
    source: string;
    target: string;
    sourceHandle?: string;
    targetHandle?: string;
  }>;
  config: {
    maxExecutionTime: number;
    retryAttempts: number;
  };
  status: 'draft' | 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
}

interface DataBinding {
  type: 'static' | 'dynamic' | 'expression';
  static?: { value: any };
  dynamic?: {
    sourceNodeId: string;
    fieldPath: string;
    transform?: any;
    fallback?: any;
  };
  expression?: {
    code: string;
    inputs: string[];
    sandbox?: boolean;
    timeout?: number;
  };
}
```

### 9. パフォーマンス最適化

#### 9.1 仮想化
- 大量のノード（100+）の場合、ビューポート外のノードは非レンダリング

#### 9.2 デバウンス
- ノード移動: 100ms
- 自動保存: 5000ms
- バリデーション: 500ms

#### 9.3 メモ化
- ノードコンポーネント: React.memo
- 計算処理: useMemo
- コールバック: useCallback

### 10. アクセシビリティ

#### 10.1 キーボード操作
- Tab: ノード間の移動
- Enter: ノードの選択/編集
- Delete: 削除
- Ctrl+C/V: コピー/ペースト
- Ctrl+Z/Y: アンドゥ/リドゥ

#### 9.2 スクリーンリーダー対応
- ARIAラベル
- ロール属性
- ライブリージョン

### 10. エラーハンドリング

#### 10.1 ネットワークエラー
- 自動リトライ（3回）
- オフラインモード（ローカル保存）
- エラー通知

#### 10.2 バリデーションエラー
- インラインエラー表示
- エラーサマリー
- 修正提案

## 実装優先順位

### Phase 1: 基本機能修正（必須）
1. ノードのドラッグ機能修正
2. エッジ接続機能修正
3. 背景とテーマの改善
4. 基本的な保存機能

### Phase 2: UX改善
1. ノード設定パネル
2. バリデーション機能
3. キーボードショートカット
4. アンドゥ/リドゥ

### Phase 3: 高度な機能
1. 自動保存
2. ノードテンプレート
3. エクスポート/インポート
4. コラボレーション機能

## テスト要件

### 単体テスト
- 各ノードコンポーネント
- ストア機能
- バリデーションロジック

### 統合テスト
- ワークフロー作成フロー
- 保存/ロード機能
- エラーハンドリング

### E2Eテスト
- ワークフロー作成から実行まで
- エラーケース
- パフォーマンステスト

## 成功基準
1. ユーザーがノードをドラッグして配置できる
2. ノード間を接続してフローを作成できる
3. 作成したワークフローを保存できる
4. 保存したワークフローが一覧画面で確認できる
5. 視覚的に見やすく、操作しやすいUI