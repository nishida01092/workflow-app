# ローカル環境で workflow-app を完全に動かす手順

## 前提条件
- Node.js 22.x 以上
- pnpm 10.12.4 以上
- Docker Desktop（PostgreSQLのため）

## セットアップ手順

### 1. 依存関係のインストール
```bash
# プロジェクトルートで実行
pnpm install
```

### 2. 環境変数の設定
`.env`ファイルが自動生成されていることを確認（DATABASE_URLをSQLite用に修正済み）

### 3. PostgreSQLの起動
```bash
# Docker Composeで起動
docker-compose up -d postgres

# または Makefileを使用
make docker-up
```

### 4. データベースの初期化
```bash
# APIディレクトリに移動
cd apps/api

# マイグレーションファイルの生成
pnpm db:generate

# マイグレーションの実行
pnpm db:migrate

# プロジェクトルートに戻る
cd ../..
```

### 5. アプリケーションの起動
```bash
# プロジェクトルートで実行
pnpm dev

# または Makefileを使用
make start
```

## アクセスURL
- **フロントエンド**: http://localhost:5173
- **API**: http://localhost:3100
- **API ドキュメント**: http://localhost:3100/api/docs

## 動作確認

### 1. ワークフローの作成
1. http://localhost:5173 にアクセス
2. 「Create Workflow」をクリック
3. ワークフロー名を入力して作成

### 2. ノードの配置
1. 左サイドバーから以下のノードをドラッグ＆ドロップ
   - Webhook Trigger（開始ノード）
   - Resize（画像リサイズ）
   - Webhook Output（結果出力）
2. ノード間を接続（出力ポートから入力ポートへドラッグ）

### 3. ノードの設定
- **Webhook Trigger**: 設定不要（自動でWebhook URLが生成される）
- **Resize**: 幅・高さを設定（例: 800x600）
- **Webhook Output**: 送信先URLを設定

### 4. ワークフローの保存・有効化
1. 「Save」ボタンでワークフローを保存
2. ステータスを「Active」に変更

### 5. テスト実行
```bash
# Webhook URLは作成したワークフローの詳細画面で確認
curl -X POST http://localhost:3100/api/v1/webhooks/{workflowId} \
  -H "Content-Type: application/json" \
  -d '{
    "imageUrl": "https://example.com/image.jpg"
  }'
```

## トラブルシューティング


### データベースエラーの場合
```bash
cd apps/api
rm -f dev.db  # 既存のDBを削除
pnpm db:migrate  # 再度マイグレーション実行
```

### ポートが使用中の場合
```bash
# 使用中のポートを確認
lsof -i :3100  # API
lsof -i :5173  # フロントエンド

# プロセスを終了してから再実行
```

## 開発に便利なコマンド

```bash
# テスト実行
make test

# リント
make lint

# フォーマット
make format

# 型チェック
make typecheck

# 全てクリーンアップ
make clean
```