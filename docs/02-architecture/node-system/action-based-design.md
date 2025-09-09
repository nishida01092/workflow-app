# アクションベースノード設計

## 概要
従来のモードベース設計から、ユーザー中心のアクションベース設計への移行。ユーザーは「mode」という技術的概念を意識することなく、自然な言葉で表現されたアクションを選択するだけでノードを設定できます。

## 設計原則

### 1. ユーザー中心の言語
- 技術用語（mode, trigger, input, output）を排除
- 自然な日本語でアクションを表現
- 「〜する」「〜を取得する」「〜を監視する」といった動詞を使用

### 2. コンテキスト依存の可用性
- ワークフロー内の位置に応じて利用可能なアクションを動的にフィルタリング
- 選択不可能なアクションは非表示またはグレーアウト
- ツールチップで選択不可の理由を説明

### 3. 内部実装の隠蔽
- modeは内部的に保持されるが、ユーザーには一切表示されない
- アクションの選択により自動的に適切なmodeが設定される

## データ構造

### NodeAction インターフェース
```typescript
interface NodeAction {
  // 識別子
  id: string;                    // 例: "save-to-drive"
  
  // 表示情報
  label: string;                 // 例: "ファイルを保存"
  description: string;            // 例: "Google Driveにファイルをアップロード"
  icon: string;                   // 例: "📤"
  category: 'trigger' | 'query' | 'action' | 'monitor';
  
  // 内部設定（ユーザーには非表示）
  mode: NodeOperationMode;        // 'trigger' | 'input' | 'output' | 'transform' | 'monitor'
  
  // コンテキスト依存の可用性
  availability: {
    requiresInput: boolean;       // 入力接続が必要か
    canBeFirst: boolean;         // ワークフローの最初のノードになれるか
    canOutput: boolean;          // 出力を生成できるか
  };
  
  // アクション固有のパラメータ
  parameters: NodeParameter[];
}
```

### 更新されたDynamicNodeMetadata
```typescript
interface DynamicNodeMetadata {
  id: string;
  name: string;
  description: string;
  version: string;
  category: string;
  icon?: string;
  
  // アクションのリスト（modeの代わり）
  actions: NodeAction[];
  
  // 全アクション共通のパラメータ（認証情報など）
  commonParameters?: NodeParameter[];
  
  // 標準化されたハンドラー構成
  handlers?: StandardNodeHandlers;
}
```

## アクションカテゴリ

### Trigger（トリガー）
イベント駆動でワークフローを開始するアクション
- 「新しいファイルを監視」
- 「Webhookを受信」
- 「スケジュールで実行」
- 「メンションを検知」

### Query（クエリ）
データを取得・検索するアクション
- 「ファイルを取得」
- 「履歴を検索」
- 「ユーザー情報を取得」
- 「リストを取得」

### Action（アクション）
データに対して操作を実行するアクション
- 「ファイルを保存」
- 「メッセージを送信」
- 「画像を処理」
- 「データを変換」

### Monitor（モニター）
継続的に状態を監視するアクション
- 「フォルダを監視」
- 「プレゼンスを追跡」
- 「変更を検知」

## コンテキスト依存フィルタリング

### フィルタリングロジック
```typescript
function getAvailableActions(
  node: Node,
  workflowContext: WorkflowContext
): NodeAction[] {
  const allActions = node.data.metadata.actions;
  const hasIncomingEdges = workflowContext.edges.some(e => e.target === node.id);
  const isFirstNode = !hasIncomingEdges;
  
  return allActions.filter(action => {
    // 最初のノードの場合
    if (isFirstNode) {
      // トリガーまたは入力系アクションのみ許可
      return action.availability.canBeFirst;
    }
    
    // 入力が必要なアクションの場合
    if (action.availability.requiresInput && !hasIncomingEdges) {
      return false;
    }
    
    // 並列実行の制約チェック
    if (action.category === 'trigger' && hasIncomingEdges) {
      return false; // トリガーは最初のノードのみ
    }
    
    return true;
  });
}
```

## UI実装ガイドライン

### アクションセレクター
```jsx
<Select
  value={selectedActionId}
  onChange={handleActionChange}
  placeholder="何をしますか？"
>
  {/* グループ化された表示 */}
  <SelectSection title="イベント">
    {triggerActions.map(action => <SelectItem />)}
  </SelectSection>
  <SelectSection title="データ取得">
    {queryActions.map(action => <SelectItem />)}
  </SelectSection>
  <SelectSection title="データ操作">
    {actionActions.map(action => <SelectItem />)}
  </SelectSection>
</Select>
```

### 視覚的フィードバック
1. **利用可能なアクション**: 通常表示
2. **利用不可のアクション**: グレーアウト + ツールチップで理由表示
3. **推奨アクション**: ⭐アイコンまたはハイライト表示
4. **選択中のアクション**: チェックマークまたは背景色変更

## 移行戦略

### Phase 1: データ構造の拡張
- 既存のmode設定を維持しつつ、actionsプロパティを追加
- 後方互換性を保証

### Phase 2: UI層の更新
- FloatingConfigPanelにアクションセレクターを追加
- modeセレクターは非表示化（内部的には動作）

### Phase 3: 完全移行
- mode関連のコードを内部実装に限定
- ユーザー向けドキュメントからmode概念を削除

## ベストプラクティス

### アクションラベルの命名規則
- 動詞で始める：「保存する」「取得する」「送信する」
- 具体的に：「ファイルを保存」（○） vs 「出力」（×）
- 短く明確に：最大20文字程度

### アクション説明文の書き方
- 何をするかを明確に説明
- 必要な前提条件を含める
- 50文字以内で簡潔に

### アイコンの選択
- 直感的に理解できるもの
- カテゴリごとに統一感を持たせる
- 絵文字またはアイコンフォントを使用

## 実装チェックリスト

- [ ] NodeActionインターフェースの定義
- [ ] 各ノードのアクション定義
- [ ] コンテキストフィルタリング関数の実装
- [ ] UIコンポーネントの更新
- [ ] ドキュメントの更新
- [ ] テストケースの作成
- [ ] 移行ガイドの作成