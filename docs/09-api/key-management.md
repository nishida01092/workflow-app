# APIキー管理システム設計書

## 概要
workflow-appは「Bring Your Own API Key (BYOK)」モデルを採用し、ユーザーが自身のAPIキーを使用して各サービスと連携します。これにより、コストの透明性とセキュリティを確保します。

## 設計原則

### 1. Zero-Knowledge Architecture
- workflow-appのサーバーはAPIキーを保存しない
- すべての認証情報はクライアント側で暗号化
- 処理時のみメモリ上で復号化し、即座に破棄

### 2. ユーザー責任モデル
- **コスト管理**: ユーザーが直接APIプロバイダーと契約
- **利用制限**: 各ユーザーのプランに応じた制限
- **請求**: APIプロバイダーから直接請求

## APIキー管理フロー

### 1. 登録フロー
```typescript
interface APIKeyRegistration {
  // ステップ1: ユーザーがAPIキーを入力
  input: {
    service: string;          // 'cloudinary' | 'openai' | 'remove-bg' etc.
    credentials: {
      apiKey: string;
      apiSecret?: string;
      endpoint?: string;
    };
  };
  
  // ステップ2: クライアント側で暗号化
  encryption: {
    method: 'AES-256-GCM';
    key: DerivedFromUserPassword;  // ユーザーのマスターパスワードから派生
    output: EncryptedCredentials;
  };
  
  // ステップ3: 暗号化された認証情報を保存
  storage: {
    location: 'browser_local_storage' | 'secure_cloud_storage';
    data: {
      encryptedCredentials: string;
      serviceMetadata: {
        service: string;
        addedAt: Date;
        lastUsed?: Date;
        isValid: boolean;
      };
    };
  };
}
```

### 2. 使用フロー
```typescript
interface APIKeyUsage {
  // ワークフロー実行時
  runtime: {
    // 1. 必要なAPIキーを特定
    required: string[];  // ['cloudinary', 'openai']
    
    // 2. 暗号化されたキーを取得
    retrieve: EncryptedCredentials[];
    
    // 3. メモリ上で復号化（一時的）
    decrypt: {
      inMemory: true;
      ttl: 'execution_duration';
    };
    
    // 4. APIコール実行
    execute: {
      service: string;
      credentials: DecryptedCredentials;
    };
    
    // 5. 実行後即座にメモリから削除
    cleanup: {
      clearMemory: true;
      timing: 'immediate';
    };
  };
}
```

## サービス別設定

### 画像処理サービス

#### Cloudinary
```typescript
interface CloudinaryCredentials {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  // オプション: プライベートCDN
  privateCdn?: boolean;
  secureCdn?: boolean;
}

// 利用可能な機能
const features = {
  resize: true,
  crop: true,
  effects: true,
  optimize: true,
  ai_background_removal: true,  // 追加料金
  ai_enhancement: true,          // 追加料金
};
```

#### Remove.bg
```typescript
interface RemoveBgCredentials {
  apiKey: string;
  // プランによる制限
  plan: 'free' | 'pay-as-you-go' | 'subscription';
  monthlyLimit?: number;
}
```

#### imgix
```typescript
interface ImgixCredentials {
  apiKey: string;
  sourceUrl: string;  // ユーザーのS3/GCS等
}
```

### AI サービス

#### OpenAI
```typescript
interface OpenAICredentials {
  apiKey: string;
  organization?: string;
  // 利用モデルの制限
  allowedModels?: string[];  // ['gpt-4-vision', 'dall-e-3']
}
```

#### Stable Diffusion (Replicate)
```typescript
interface ReplicateCredentials {
  apiToken: string;
  // ハードウェア設定
  hardware?: 'cpu' | 'gpu-t4' | 'gpu-a100';
}
```

## セキュリティ対策

### 1. 暗号化
```typescript
class CredentialEncryption {
  // マスターキー導出
  deriveMasterKey(password: string, salt: Buffer): Buffer {
    return crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256');
  }
  
  // 認証情報の暗号化
  encrypt(credentials: any, masterKey: Buffer): EncryptedData {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-gcm', masterKey, iv);
    
    const encrypted = Buffer.concat([
      cipher.update(JSON.stringify(credentials)),
      cipher.final()
    ]);
    
    return {
      data: encrypted.toString('base64'),
      iv: iv.toString('base64'),
      tag: cipher.getAuthTag().toString('base64')
    };
  }
  
  // 認証情報の復号化
  decrypt(encrypted: EncryptedData, masterKey: Buffer): any {
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      masterKey,
      Buffer.from(encrypted.iv, 'base64')
    );
    
    decipher.setAuthTag(Buffer.from(encrypted.tag, 'base64'));
    
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encrypted.data, 'base64')),
      decipher.final()
    ]);
    
    return JSON.parse(decrypted.toString());
  }
}
```

### 2. 検証機能
```typescript
class APIKeyValidator {
  // APIキーの有効性を確認
  async validate(service: string, credentials: any): Promise<ValidationResult> {
    try {
      switch (service) {
        case 'cloudinary':
          return await this.validateCloudinary(credentials);
        case 'openai':
          return await this.validateOpenAI(credentials);
        case 'remove-bg':
          return await this.validateRemoveBg(credentials);
        default:
          throw new Error(`Unknown service: ${service}`);
      }
    } catch (error) {
      return {
        valid: false,
        error: error.message,
        timestamp: new Date()
      };
    }
  }
  
  private async validateCloudinary(creds: CloudinaryCredentials): Promise<ValidationResult> {
    // Cloudinary Admin APIを使用して検証
    const response = await fetch(`https://api.cloudinary.com/v1_1/${creds.cloudName}/ping`, {
      headers: {
        'Authorization': `Basic ${Buffer.from(`${creds.apiKey}:${creds.apiSecret}`).toString('base64')}`
      }
    });
    
    return {
      valid: response.ok,
      quota: response.ok ? await this.getCloudinaryQuota(creds) : null,
      timestamp: new Date()
    };
  }
  
  private async validateOpenAI(creds: OpenAICredentials): Promise<ValidationResult> {
    // OpenAI APIを使用して検証
    const response = await fetch('https://api.openai.com/v1/models', {
      headers: {
        'Authorization': `Bearer ${creds.apiKey}`,
        'OpenAI-Organization': creds.organization || ''
      }
    });
    
    return {
      valid: response.ok,
      availableModels: response.ok ? await response.json() : null,
      timestamp: new Date()
    };
  }
}
```

## UI/UX設計

### APIキー設定画面
```typescript
interface APIKeySettingsUI {
  // サービス一覧
  services: Array<{
    id: string;
    name: string;
    icon: string;
    description: string;
    pricing: 'free-tier' | 'pay-as-you-go' | 'subscription';
    configured: boolean;
  }>;
  
  // 設定フォーム
  configurationForm: {
    service: string;
    fields: Array<{
      name: string;
      type: 'text' | 'password' | 'select';
      required: boolean;
      helper: string;  // "Get your API key at https://..."
    }>;
    testConnection: boolean;  // 接続テストボタン
  };
  
  // 使用状況表示
  usage: {
    service: string;
    quota: {
      used: number;
      limit: number;
      resetDate: Date;
    };
    estimatedCost?: number;
  };
}
```

### ワークフロー実行時の確認
```typescript
interface ExecutionConfirmation {
  // 必要なAPIキーの確認
  requiredServices: string[];
  
  // 不足している認証情報
  missingCredentials: string[];
  
  // 推定コスト（可能な場合）
  estimatedCost?: {
    service: string;
    operations: number;
    unitCost: number;
    total: number;
  }[];
  
  // ユーザー確認
  confirmation: {
    message: string;
    actions: ['proceed', 'cancel', 'configure'];
  };
}
```

## エラーハンドリング

### APIキー関連エラー
```typescript
enum APIKeyError {
  MISSING = 'API_KEY_MISSING',
  INVALID = 'API_KEY_INVALID',
  EXPIRED = 'API_KEY_EXPIRED',
  QUOTA_EXCEEDED = 'QUOTA_EXCEEDED',
  RATE_LIMITED = 'RATE_LIMITED',
  INSUFFICIENT_PERMISSIONS = 'INSUFFICIENT_PERMISSIONS',
  DECRYPTION_FAILED = 'DECRYPTION_FAILED'
}

class APIKeyErrorHandler {
  handle(error: APIKeyError, service: string): UserAction {
    switch (error) {
      case APIKeyError.MISSING:
        return {
          message: `${service} API key is not configured`,
          action: 'REDIRECT_TO_SETTINGS',
          helper: `Please add your ${service} API key in settings`
        };
        
      case APIKeyError.QUOTA_EXCEEDED:
        return {
          message: `${service} quota exceeded`,
          action: 'SHOW_UPGRADE_OPTIONS',
          helper: `Upgrade your ${service} plan or wait for quota reset`
        };
        
      case APIKeyError.INVALID:
        return {
          message: `${service} API key is invalid`,
          action: 'REVALIDATE_CREDENTIALS',
          helper: `Please check your ${service} API key`
        };
        
      default:
        return {
          message: `Error with ${service} API`,
          action: 'CONTACT_SUPPORT',
          helper: 'Please try again or contact support'
        };
    }
  }
}
```

## プライバシーとコンプライアンス

### データ処理ポリシー
1. **No Storage Policy**: APIキーは暗号化された形でのみ保存
2. **Zero-Knowledge**: workflow-appサーバーは復号化キーを持たない
3. **User Control**: ユーザーはいつでもAPIキーを削除可能
4. **Audit Trail**: API使用履歴の記録（キー自体は記録しない）

### 法的考慮事項
1. **Terms of Service**: 各APIプロバイダーのToSに準拠
2. **Data Residency**: ユーザーのデータは選択したリージョンに保存
3. **GDPR/CCPA**: 個人データの処理に関する規制遵守

## まとめ

このAPIキー管理システムにより：

1. **セキュリティ**: ユーザーのAPIキーは安全に管理される
2. **透明性**: コストと使用量が明確
3. **柔軟性**: 様々なサービスとの統合が可能
4. **スケーラビリティ**: ユーザー数が増えてもworkflow-app側のAPI制限を受けない

ユーザーは自身のAPIキーを使用することで、完全にコントロールを保持しながら、workflow-appの便利な統合機能を利用できます。