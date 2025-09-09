# 汎用ノードUIシステム設計書

## 概要
すべてのノードが共通のUIシステムを使用し、メタデータから自動的にUIを生成する設計。これにより、新しいノードの追加が宣言的な定義のみで完結し、UIコンポーネントの個別実装が不要になります。

## 設計原則

### 1. Metadata-Driven UI
```typescript
// ノードはメタデータのみを定義
const nodeMetadata: NodeUIMetadata = {
  id: 'google-drive',
  name: 'Google Drive',
  icon: '📁',
  color: '#4285F4',
  
  // UI自動生成のための情報
  ui: {
    width: 280,
    minHeight: 120,
    maxHeight: 400,
    resizable: true,
    
    // ポート配置
    ports: {
      input: {
        position: 'left',
        style: 'circle',
        color: 'primary'
      },
      output: {
        position: 'right', 
        style: 'circle',
        color: 'success'
      }
    },
    
    // フォーム定義（JSON Schema形式）
    form: {
      schema: {
        type: 'object',
        properties: {
          mode: {
            type: 'string',
            title: 'Operation Mode',
            enum: ['trigger', 'input', 'output', 'transform'],
            default: 'input',
            ui: {
              widget: 'select',
              icon: '⚙️'
            }
          },
          fileId: {
            type: 'string',
            title: 'File ID',
            ui: {
              widget: 'text',
              placeholder: 'Enter Google Drive file ID',
              dependsOn: { mode: ['input', 'transform'] }
            }
          }
        }
      }
    }
  }
};
```

### 2. Component Registry Pattern
```typescript
// コンポーネントレジストリ
class NodeUIRegistry {
  private static instance: NodeUIRegistry;
  private nodes: Map<string, NodeUIMetadata> = new Map();
  private widgets: Map<string, React.FC<WidgetProps>> = new Map();
  
  // ノード登録（UIは自動生成）
  registerNode(metadata: NodeUIMetadata): void {
    this.nodes.set(metadata.id, metadata);
    // UIコンポーネントは自動的に生成される
  }
  
  // カスタムウィジェット登録
  registerWidget(name: string, component: React.FC<WidgetProps>): void {
    this.widgets.set(name, component);
  }
  
  // ノードUIを取得（動的生成）
  getNodeUI(nodeId: string): React.FC<NodeProps> {
    const metadata = this.nodes.get(nodeId);
    if (!metadata) throw new Error(`Node ${nodeId} not found`);
    
    // メタデータから動的にUIコンポーネントを生成
    return createNodeComponent(metadata, this.widgets);
  }
}
```

## UIコンポーネントアーキテクチャ

### 1. 基本ノードコンテナ
```typescript
// すべてのノードが使用する共通コンテナ
interface GenericNodeProps {
  id: string;
  data: NodeData;
  selected: boolean;
  metadata: NodeUIMetadata;
}

const GenericNode: React.FC<GenericNodeProps> = ({ 
  id, 
  data, 
  selected, 
  metadata 
}) => {
  return (
    <NodeContainer
      width={metadata.ui.width}
      minHeight={metadata.ui.minHeight}
      selected={selected}
      color={metadata.color}
    >
      {/* ヘッダー */}
      <NodeHeader>
        <NodeIcon>{metadata.icon}</NodeIcon>
        <NodeTitle>{metadata.name}</NodeTitle>
        <NodeStatus status={data.status} />
      </NodeHeader>
      
      {/* 動的フォーム */}
      <NodeBody>
        <DynamicForm
          schema={metadata.ui.form.schema}
          data={data.parameters}
          widgets={registeredWidgets}
          onChange={(params) => updateNodeData(id, params)}
        />
      </NodeBody>
      
      {/* ポート */}
      <NodePorts>
        {metadata.ui.ports.input && (
          <InputPort 
            style={metadata.ui.ports.input.style}
            color={metadata.ui.ports.input.color}
          />
        )}
        {metadata.ui.ports.output && (
          <OutputPort
            style={metadata.ui.ports.output.style}
            color={metadata.ui.ports.output.color}
          />
        )}
      </NodePorts>
    </NodeContainer>
  );
};
```

### 2. 動的フォームビルダー
```typescript
interface DynamicFormProps {
  schema: JSONSchema;
  data: any;
  widgets: Map<string, React.FC<WidgetProps>>;
  onChange: (data: any) => void;
}

const DynamicForm: React.FC<DynamicFormProps> = ({
  schema,
  data,
  widgets,
  onChange
}) => {
  const renderField = (
    key: string, 
    fieldSchema: any, 
    value: any
  ): React.ReactNode => {
    // 依存関係チェック
    if (fieldSchema.ui?.dependsOn) {
      const deps = fieldSchema.ui.dependsOn;
      const shouldShow = Object.entries(deps).every(([depKey, depValues]) => {
        const currentValue = data[depKey];
        return Array.isArray(depValues) 
          ? depValues.includes(currentValue)
          : depValues === currentValue;
      });
      if (!shouldShow) return null;
    }
    
    // ウィジェット選択
    const widgetType = fieldSchema.ui?.widget || getDefaultWidget(fieldSchema.type);
    const Widget = widgets.get(widgetType) || DefaultWidget;
    
    return (
      <FormField key={key}>
        <Widget
          schema={fieldSchema}
          value={value}
          onChange={(newValue) => {
            onChange({ ...data, [key]: newValue });
          }}
        />
      </FormField>
    );
  };
  
  return (
    <Form>
      {Object.entries(schema.properties || {}).map(([key, fieldSchema]) =>
        renderField(key, fieldSchema, data[key])
      )}
    </Form>
  );
};
```

### 3. ウィジェットライブラリ
```typescript
// 基本ウィジェットインターフェース
interface WidgetProps {
  schema: any;
  value: any;
  onChange: (value: any) => void;
  disabled?: boolean;
  error?: string;
}

// テキスト入力ウィジェット
const TextWidget: React.FC<WidgetProps> = ({ schema, value, onChange }) => (
  <InputGroup>
    {schema.ui?.icon && <InputIcon>{schema.ui.icon}</InputIcon>}
    <Label>{schema.title}</Label>
    <Input
      type="text"
      value={value || ''}
      placeholder={schema.ui?.placeholder}
      onChange={(e) => onChange(e.target.value)}
    />
    {schema.description && <HelpText>{schema.description}</HelpText>}
  </InputGroup>
);

// セレクトウィジェット
const SelectWidget: React.FC<WidgetProps> = ({ schema, value, onChange }) => (
  <InputGroup>
    {schema.ui?.icon && <InputIcon>{schema.ui.icon}</InputIcon>}
    <Label>{schema.title}</Label>
    <Select
      value={value || schema.default}
      onChange={(e) => onChange(e.target.value)}
    >
      {schema.enum?.map((option: string) => (
        <Option key={option} value={option}>
          {schema.enumNames?.[schema.enum.indexOf(option)] || option}
        </Option>
      ))}
    </Select>
  </InputGroup>
);

// スライダーウィジェット
const SliderWidget: React.FC<WidgetProps> = ({ schema, value, onChange }) => (
  <InputGroup>
    <Label>{schema.title}</Label>
    <SliderContainer>
      <Slider
        min={schema.minimum || 0}
        max={schema.maximum || 100}
        step={schema.multipleOf || 1}
        value={value || schema.default || 0}
        onChange={onChange}
      />
      <SliderValue>{value}</SliderValue>
    </SliderContainer>
  </InputGroup>
);

// カラーピッカーウィジェット
const ColorWidget: React.FC<WidgetProps> = ({ schema, value, onChange }) => (
  <InputGroup>
    <Label>{schema.title}</Label>
    <ColorPicker
      color={value || schema.default || '#000000'}
      onChange={onChange}
    />
  </InputGroup>
);

// ファイル選択ウィジェット
const FileWidget: React.FC<WidgetProps> = ({ schema, value, onChange }) => (
  <InputGroup>
    <Label>{schema.title}</Label>
    <FileInput
      accept={schema.ui?.accept}
      multiple={schema.ui?.multiple}
      onChange={(files) => onChange(files)}
    />
  </InputGroup>
);

// APIキー入力ウィジェット（セキュア）
const APIKeyWidget: React.FC<WidgetProps> = ({ schema, value, onChange }) => {
  const [visible, setVisible] = useState(false);
  
  return (
    <InputGroup>
      <Label>{schema.title}</Label>
      <SecureInput>
        <Input
          type={visible ? 'text' : 'password'}
          value={value || ''}
          placeholder="Enter API Key"
          onChange={(e) => onChange(e.target.value)}
        />
        <ToggleButton onClick={() => setVisible(!visible)}>
          {visible ? '🙈' : '👁️'}
        </ToggleButton>
      </SecureInput>
      {schema.ui?.helper && (
        <HelperLink href={schema.ui.helper}>
          Get API Key →
        </HelperLink>
      )}
    </InputGroup>
  );
};
```

## ノード定義の簡素化

### 従来の方法（UIコンポーネント必要）
```typescript
// ❌ 各ノードごとにUIコンポーネントを作成
const GoogleDriveNode: React.FC = () => {
  // 100行以上のUIコード...
};
```

### 新しい方法（メタデータのみ）
```typescript
// ✅ メタデータを定義するだけ
const googleDriveNode: NodeDefinition = {
  id: 'google-drive',
  name: 'Google Drive',
  icon: '📁',
  
  // 処理ロジック
  execute: async (inputs, context) => {
    // ビジネスロジックのみに集中
  },
  
  // UI定義（JSON Schema）
  ui: {
    form: {
      schema: {
        type: 'object',
        properties: {
          apiKey: {
            type: 'string',
            title: 'API Key',
            ui: { 
              widget: 'apikey',
              helper: 'https://console.cloud.google.com'
            }
          },
          mode: {
            type: 'string',
            title: 'Mode',
            enum: ['input', 'output'],
            ui: { widget: 'select' }
          }
        }
      }
    }
  }
};

// 登録するだけでUIが利用可能に
NodeRegistry.register(googleDriveNode);
```

## テーマシステム

### デザイントークン
```typescript
interface NodeTheme {
  colors: {
    primary: string;
    secondary: string;
    success: string;
    warning: string;
    error: string;
    background: string;
    surface: string;
    text: string;
    textSecondary: string;
  };
  
  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
  };
  
  borderRadius: {
    sm: number;
    md: number;
    lg: number;
    node: number;
    port: number;
  };
  
  shadows: {
    sm: string;
    md: string;
    lg: string;
    hover: string;
    selected: string;
  };
  
  animation: {
    duration: {
      fast: number;
      normal: number;
      slow: number;
    };
    easing: string;
  };
}

// ダークモード対応
const themes = {
  light: lightTheme,
  dark: darkTheme,
  highContrast: highContrastTheme
};
```

## ノードカタログUI

### 自動生成されるパレット
```typescript
const NodePalette: React.FC = () => {
  const nodes = NodeRegistry.getAllNodes();
  const categories = groupBy(nodes, 'category');
  
  return (
    <PaletteContainer>
      {Object.entries(categories).map(([category, nodes]) => (
        <CategorySection key={category}>
          <CategoryHeader>{category}</CategoryHeader>
          <NodeGrid>
            {nodes.map(node => (
              <NodeCard
                key={node.id}
                draggable
                onDragStart={(e) => handleDragStart(e, node)}
              >
                <NodeIcon>{node.icon}</NodeIcon>
                <NodeName>{node.name}</NodeName>
                <NodeDescription>{node.description}</NodeDescription>
                {node.ui.badges && (
                  <BadgeList>
                    {node.ui.badges.map(badge => (
                      <Badge key={badge} type={badge}>
                        {badge}
                      </Badge>
                    ))}
                  </BadgeList>
                )}
              </NodeCard>
            ))}
          </NodeGrid>
        </CategorySection>
      ))}
    </PaletteContainer>
  );
};
```

## バリデーションシステム

### スキーマベースバリデーション
```typescript
interface ValidationRule {
  type: 'required' | 'pattern' | 'custom';
  message: string;
  validator?: (value: any) => boolean;
}

class NodeValidator {
  validateParameters(
    nodeId: string,
    parameters: any
  ): ValidationResult {
    const metadata = NodeRegistry.getMetadata(nodeId);
    const schema = metadata.ui.form.schema;
    
    const errors: ValidationError[] = [];
    
    // JSON Schema バリデーション
    const ajv = new Ajv();
    const validate = ajv.compile(schema);
    
    if (!validate(parameters)) {
      errors.push(...validate.errors.map(err => ({
        field: err.instancePath,
        message: err.message || 'Validation error',
        type: 'schema'
      })));
    }
    
    // カスタムバリデーション
    Object.entries(schema.properties || {}).forEach(([key, fieldSchema]) => {
      if (fieldSchema.ui?.validate) {
        const validator = fieldSchema.ui.validate;
        const value = parameters[key];
        
        if (!validator(value)) {
          errors.push({
            field: key,
            message: fieldSchema.ui.validateMessage || 'Invalid value',
            type: 'custom'
          });
        }
      }
    });
    
    return {
      valid: errors.length === 0,
      errors
    };
  }
}
```

## プラグインシステム

### サードパーティノードの追加
```typescript
// プラグイン定義
interface NodePlugin {
  id: string;
  version: string;
  nodes: NodeDefinition[];
  widgets?: WidgetDefinition[];
  themes?: ThemeDefinition[];
}

// プラグインローダー
class PluginLoader {
  async loadPlugin(url: string): Promise<void> {
    const plugin = await import(url);
    
    // ノード登録
    plugin.nodes.forEach(node => {
      NodeRegistry.register(node);
    });
    
    // カスタムウィジェット登録
    plugin.widgets?.forEach(widget => {
      WidgetRegistry.register(widget.name, widget.component);
    });
    
    // テーマ登録
    plugin.themes?.forEach(theme => {
      ThemeRegistry.register(theme.name, theme.tokens);
    });
  }
}

// 使用例
await PluginLoader.loadPlugin('@community/advanced-ai-nodes');
```

## パフォーマンス最適化

### 仮想化とメモ化
```typescript
// ノードの仮想化レンダリング
const VirtualizedNodeCanvas = () => {
  const nodes = useNodesState();
  const viewport = useViewport();
  
  // ビューポート内のノードのみレンダリング
  const visibleNodes = useMemo(() => 
    nodes.filter(node => isInViewport(node, viewport)),
    [nodes, viewport]
  );
  
  // ノードUIのメモ化
  const memoizedNodes = useMemo(() =>
    visibleNodes.map(node => ({
      ...node,
      Component: React.memo(
        NodeRegistry.getNodeUI(node.type),
        (prev, next) => {
          // パラメータが変更されていない場合は再レンダリングしない
          return JSON.stringify(prev.data) === JSON.stringify(next.data);
        }
      )
    })),
    [visibleNodes]
  );
  
  return (
    <Canvas>
      {memoizedNodes.map(node => (
        <node.Component key={node.id} {...node} />
      ))}
    </Canvas>
  );
};
```

## 国際化（i18n）対応

### 多言語サポート
```typescript
interface LocalizedNodeMetadata extends NodeMetadata {
  i18n: {
    [locale: string]: {
      name: string;
      description: string;
      form: {
        [fieldKey: string]: {
          title: string;
          description?: string;
          placeholder?: string;
        };
      };
    };
  };
}

// 使用例
const nodeMetadata: LocalizedNodeMetadata = {
  id: 'google-drive',
  i18n: {
    en: {
      name: 'Google Drive',
      description: 'Connect to Google Drive',
      form: {
        apiKey: {
          title: 'API Key',
          placeholder: 'Enter your API key'
        }
      }
    },
    ja: {
      name: 'Google ドライブ',
      description: 'Google ドライブに接続',
      form: {
        apiKey: {
          title: 'APIキー',
          placeholder: 'APIキーを入力'
        }
      }
    }
  }
};
```

## まとめ

この汎用ノードUIシステムにより：

### 開発者にとって
1. **簡単な実装**: メタデータ定義のみでノード追加可能
2. **保守性向上**: UIコードの重複排除
3. **一貫性**: すべてのノードが同じUIシステムを使用

### ユーザーにとって
1. **統一された体験**: すべてのノードが同じ操作感
2. **学習コスト削減**: 一度覚えれば全ノードで応用可能
3. **カスタマイズ性**: テーマやレイアウトの変更が容易

### プラットフォームとして
1. **拡張性**: プラグインによる無限の拡張可能性
2. **エコシステム**: コミュニティによるノード開発の促進
3. **将来性**: 新しいUIパラダイムへの対応が容易