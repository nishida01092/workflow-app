import type { DynamicNodeMetadata } from '@workflow-app/node-core';

/**
 * ノード定義
 * UIはメタデータから自動生成される
 */

// Google Drive統合ノード
export const googleDriveNodeMetadata: DynamicNodeMetadata = {
  id: 'google-drive',
  name: 'Google Drive',
  description: 'Connect to Google Drive for file operations',
  version: '2.0.0',
  category: 'Storage',
  icon: '📁',
  
  // Action-based configuration
  actions: [
    {
      id: 'watch-new-files',
      label: '新しいファイルを監視',
      description: '指定フォルダに新しいファイルが追加されたら通知',
      icon: '🔔',
      category: 'trigger',
      mode: 'trigger',
      availability: {
        requiresInput: false,
        canBeFirst: true,
        canOutput: true
      },
      parameters: [
        {
          id: 'folderId',
          name: 'フォルダID',
          type: 'string',
          description: '監視対象のフォルダID',
          required: true,
        },
        {
          id: 'pollInterval',
          name: 'チェック間隔（秒）',
          type: 'number',
          description: 'ファイルをチェックする間隔',
          defaultValue: 60,
          min: 10,
          max: 3600,
        },
        {
          id: 'fileTypes',
          name: 'ファイルタイプ',
          type: 'array',
          description: '監視するファイルタイプ',
          defaultValue: [],
        },
      ]
    },
    {
      id: 'download-file',
      label: 'ファイルを取得',
      description: 'Google Driveからファイルをダウンロード',
      icon: '📥',
      category: 'query',
      mode: 'input',
      availability: {
        requiresInput: false,
        canBeFirst: true,
        canOutput: true
      },
      parameters: [
        {
          id: 'source',
          name: '取得方法',
          type: 'select',
          required: true,
          defaultValue: 'id',
          options: [
            { label: 'ファイルIDで指定', value: 'id' },
            { label: 'パスで指定', value: 'path' },
            { label: '検索して取得', value: 'search' },
          ],
        },
        {
          id: 'fileId',
          name: 'ファイルID',
          type: 'string',
          description: 'Google DriveのファイルID',
        },
        {
          id: 'filePath',
          name: 'ファイルパス',
          type: 'string',
          description: 'ファイルのパス',
        },
        {
          id: 'searchQuery',
          name: '検索クエリ',
          type: 'string',
          description: 'ファイルを検索するクエリ',
        },
      ]
    },
    {
      id: 'upload-file',
      label: 'ファイルを保存',
      description: 'Google Driveにファイルをアップロード',
      icon: '📤',
      category: 'action',
      mode: 'output',
      availability: {
        requiresInput: true,
        canBeFirst: false,
        canOutput: true
      },
      parameters: [
        {
          id: 'destination',
          name: '保存先',
          type: 'select',
          required: true,
          defaultValue: 'root',
          options: [
            { label: 'ルートフォルダ', value: 'root' },
            { label: '特定フォルダ', value: 'folder' },
          ],
        },
        {
          id: 'folderId',
          name: 'フォルダID',
          type: 'string',
          description: '保存先フォルダのID',
        },
        {
          id: 'fileName',
          name: 'ファイル名',
          type: 'string',
          description: '保存するファイル名（省略時は自動生成）',
        },
        {
          id: 'overwrite',
          name: '上書き保存',
          type: 'boolean',
          description: '同名ファイルを上書きするか',
          defaultValue: false,
        },
      ]
    },
    {
      id: 'move-file',
      label: 'ファイルを移動',
      description: 'ファイルを別のフォルダに移動',
      icon: '➡️',
      category: 'action',
      mode: 'transform',
      availability: {
        requiresInput: true,
        canBeFirst: false,
        canOutput: true
      },
      parameters: [
        {
          id: 'targetFolderId',
          name: '移動先フォルダID',
          type: 'string',
          required: true,
          description: '移動先のフォルダID',
        },
      ]
    },
  ],
  
  // Common parameters for all actions
  commonParameters: [
    {
      id: 'credentials',
      name: 'Google Cloud認証情報',
      type: 'string',
      description: 'Service Account JSONまたはOAuth認証',
      required: true,
      sensitive: true,
    },
  ],
  
  // Legacy configuration (kept for backward compatibility)
  supportedModes: ['trigger', 'input', 'output', 'transform'],
  defaultMode: 'input',
  
  portConfigurations: {
    trigger: {
      inputs: [],
      outputs: [
        { id: 'file', name: 'File', type: 'image', description: 'New or modified file' },
        { id: 'metadata', name: 'Metadata', type: 'json', description: 'File metadata' },
      ],
    },
    input: {
      inputs: [
        { id: 'trigger', name: 'Trigger', type: 'any', description: 'Trigger input', required: false },
      ],
      outputs: [
        { id: 'file', name: 'File', type: 'image', description: 'Downloaded file' },
        { id: 'metadata', name: 'Metadata', type: 'json', description: 'File metadata' },
      ],
    },
    output: {
      inputs: [
        { id: 'file', name: 'File', type: 'image', description: 'File to upload', required: true },
        { id: 'fileName', name: 'File Name', type: 'text', description: 'Optional file name' },
      ],
      outputs: [
        { id: 'fileId', name: 'File ID', type: 'text', description: 'Uploaded file ID' },
        { id: 'url', name: 'URL', type: 'text', description: 'File URL' },
      ],
    },
    transform: {
      inputs: [
        { id: 'fileId', name: 'File ID', type: 'text', description: 'File to transform', required: true },
      ],
      outputs: [
        { id: 'fileId', name: 'File ID', type: 'text', description: 'Transformed file ID' },
        { id: 'status', name: 'Status', type: 'json', description: 'Operation status' },
      ],
    },
  },
  
  parameterConfigurations: {
    trigger: [
      {
        id: 'folderId',
        name: 'Folder ID',
        type: 'string',
        description: 'Folder to watch for changes',
        required: true,
      },
      {
        id: 'pollInterval',
        name: 'Poll Interval (seconds)',
        type: 'number',
        description: 'How often to check for changes',
        defaultValue: 60,
        min: 10,
        max: 3600,
      },
    ],
    input: [
      {
        id: 'fileSource',
        name: 'File Source',
        type: 'select',
        description: 'How to specify the file',
        required: true,
        defaultValue: 'id',
        options: [
          { label: 'File ID', value: 'id' },
          { label: 'File Path', value: 'path' },
          { label: 'Search', value: 'search' },
        ],
      },
      {
        id: 'fileId',
        name: 'File ID',
        type: 'string',
        description: 'Google Drive file ID',
      },
    ],
    output: [
      {
        id: 'destination',
        name: 'Destination',
        type: 'select',
        description: 'Where to save the file',
        required: true,
        defaultValue: 'root',
        options: [
          { label: 'Root', value: 'root' },
          { label: 'Specific Folder', value: 'folder' },
        ],
      },
      {
        id: 'folderId',
        name: 'Folder ID',
        type: 'string',
        description: 'Target folder ID',
      },
      {
        id: 'overwrite',
        name: 'Overwrite Existing',
        type: 'boolean',
        description: 'Overwrite if file exists',
        defaultValue: false,
      },
    ],
    transform: [
      {
        id: 'operation',
        name: 'Operation',
        type: 'select',
        description: 'Transform operation',
        required: true,
        defaultValue: 'move',
        options: [
          { label: 'Move', value: 'move' },
          { label: 'Copy', value: 'copy' },
          { label: 'Rename', value: 'rename' },
          { label: 'Delete', value: 'delete' },
        ],
      },
    ],
  },
};

// Cloudinary画像処理ノード
export const cloudinaryNodeMetadata: DynamicNodeMetadata = {
  id: 'cloudinary',
  name: 'Cloudinary',
  description: 'Image processing and optimization with Cloudinary',
  version: '1.0.0',
  category: 'Processing',
  icon: '☁️',
  
  supportedModes: ['transform'],
  defaultMode: 'transform',
  
  portConfigurations: {
    transform: {
      inputs: [
        { id: 'image', name: 'Image', type: 'image', description: 'Input image', required: true },
      ],
      outputs: [
        { id: 'image', name: 'Processed Image', type: 'image', description: 'Processed image' },
        { id: 'url', name: 'CDN URL', type: 'text', description: 'Cloudinary CDN URL' },
      ],
    },
  },
  
  commonParameters: [
    {
      id: 'cloudName',
      name: 'Cloud Name',
      type: 'string',
      description: 'Your Cloudinary cloud name',
      required: true,
    },
    {
      id: 'apiKey',
      name: 'API Key',
      type: 'string',
      description: 'Cloudinary API key',
      required: true,
    },
    {
      id: 'apiSecret',
      name: 'API Secret',
      type: 'string',
      description: 'Cloudinary API secret',
      required: true,
    },
  ],
  
  parameterConfigurations: {
    transform: [
      {
        id: 'transformation',
        name: 'Transformation',
        type: 'select',
        description: 'Image transformation to apply',
        required: true,
        defaultValue: 'resize',
        options: [
          { label: 'Resize', value: 'resize' },
          { label: 'Crop', value: 'crop' },
          { label: 'Effects', value: 'effects' },
          { label: 'Optimize', value: 'optimize' },
          { label: 'AI Background Removal', value: 'ai_background' },
        ],
      },
      {
        id: 'width',
        name: 'Width',
        type: 'number',
        description: 'Target width',
        min: 1,
        max: 4000,
      },
      {
        id: 'height',
        name: 'Height',
        type: 'number',
        description: 'Target height',
        min: 1,
        max: 4000,
      },
      {
        id: 'quality',
        name: 'Quality',
        type: 'number',
        description: 'Output quality (1-100)',
        defaultValue: 80,
        min: 1,
        max: 100,
      },
      {
        id: 'format',
        name: 'Output Format',
        type: 'select',
        description: 'Output image format',
        defaultValue: 'auto',
        options: [
          { label: 'Auto', value: 'auto' },
          { label: 'JPEG', value: 'jpg' },
          { label: 'PNG', value: 'png' },
          { label: 'WebP', value: 'webp' },
          { label: 'AVIF', value: 'avif' },
        ],
      },
    ],
  },
};

// OpenAI Vision/DALL-E ノード
export const openAINodeMetadata: DynamicNodeMetadata = {
  id: 'openai',
  name: 'OpenAI',
  description: 'AI-powered image analysis and generation',
  version: '1.0.0',
  category: 'AI',
  icon: '🤖',
  
  supportedModes: ['input', 'output', 'transform'],
  defaultMode: 'transform',
  
  portConfigurations: {
    input: {
      inputs: [
        { id: 'image', name: 'Image', type: 'image', description: 'Image to analyze', required: true },
      ],
      outputs: [
        { id: 'analysis', name: 'Analysis', type: 'json', description: 'Vision analysis result' },
        { id: 'description', name: 'Description', type: 'text', description: 'Image description' },
      ],
    },
    output: {
      inputs: [
        { id: 'prompt', name: 'Prompt', type: 'text', description: 'Generation prompt', required: true },
      ],
      outputs: [
        { id: 'image', name: 'Generated Image', type: 'image', description: 'AI-generated image' },
        { id: 'metadata', name: 'Metadata', type: 'json', description: 'Generation metadata' },
      ],
    },
    transform: {
      inputs: [
        { id: 'image', name: 'Image', type: 'image', description: 'Image to edit', required: true },
        { id: 'prompt', name: 'Edit Prompt', type: 'text', description: 'Edit instructions', required: true },
      ],
      outputs: [
        { id: 'image', name: 'Edited Image', type: 'image', description: 'AI-edited image' },
      ],
    },
  },
  
  commonParameters: [
    {
      id: 'apiKey',
      name: 'OpenAI API Key',
      type: 'string',
      description: 'Your OpenAI API key',
      required: true,
    },
  ],
  
  parameterConfigurations: {
    input: [
      {
        id: 'model',
        name: 'Vision Model',
        type: 'select',
        description: 'Model to use for analysis',
        defaultValue: 'gpt-4-vision-preview',
        options: [
          { label: 'GPT-4 Vision', value: 'gpt-4-vision-preview' },
          { label: 'GPT-4 Turbo Vision', value: 'gpt-4-turbo-vision' },
        ],
      },
      {
        id: 'maxTokens',
        name: 'Max Tokens',
        type: 'number',
        description: 'Maximum response tokens',
        defaultValue: 500,
        min: 50,
        max: 4000,
      },
    ],
    output: [
      {
        id: 'model',
        name: 'Generation Model',
        type: 'select',
        description: 'Model to use for generation',
        defaultValue: 'dall-e-3',
        options: [
          { label: 'DALL-E 3', value: 'dall-e-3' },
          { label: 'DALL-E 2', value: 'dall-e-2' },
        ],
      },
      {
        id: 'size',
        name: 'Image Size',
        type: 'select',
        description: 'Generated image size',
        defaultValue: '1024x1024',
        options: [
          { label: '1024x1024', value: '1024x1024' },
          { label: '1792x1024', value: '1792x1024' },
          { label: '1024x1792', value: '1024x1792' },
        ],
      },
      {
        id: 'quality',
        name: 'Quality',
        type: 'select',
        description: 'Generation quality',
        defaultValue: 'standard',
        options: [
          { label: 'Standard', value: 'standard' },
          { label: 'HD', value: 'hd' },
        ],
      },
    ],
    transform: [
      {
        id: 'model',
        name: 'Edit Model',
        type: 'select',
        description: 'Model to use for editing',
        defaultValue: 'dall-e-2',
        options: [
          { label: 'DALL-E 2', value: 'dall-e-2' },
        ],
      },
    ],
  },
};

// Slack通知ノード
export const slackNodeMetadata: DynamicNodeMetadata = {
  id: 'slack',
  name: 'Slack',
  description: 'Send notifications and images to Slack',
  version: '1.0.0',
  category: 'Communication',
  icon: '💬',
  
  supportedModes: ['output'],
  defaultMode: 'output',
  
  portConfigurations: {
    output: {
      inputs: [
        { id: 'image', name: 'Image', type: 'image', description: 'Image to send' },
        { id: 'message', name: 'Message', type: 'text', description: 'Message text' },
      ],
      outputs: [
        { id: 'status', name: 'Status', type: 'json', description: 'Send status' },
      ],
    },
  },
  
  commonParameters: [
    {
      id: 'webhookUrl',
      name: 'Webhook URL',
      type: 'string',
      description: 'Slack webhook URL',
      required: true,
    },
  ],
  
  parameterConfigurations: {
    output: [
      {
        id: 'channel',
        name: 'Channel',
        type: 'string',
        description: 'Target channel (optional)',
        defaultValue: '#general',
      },
      {
        id: 'username',
        name: 'Bot Username',
        type: 'string',
        description: 'Bot display name',
        defaultValue: 'workflow-app Bot',
      },
      {
        id: 'iconEmoji',
        name: 'Icon Emoji',
        type: 'string',
        description: 'Bot icon emoji',
        defaultValue: ':robot_face:',
      },
    ],
  },
};

// Webhook ノード
export const webhookNodeMetadata: DynamicNodeMetadata = {
  id: 'webhook',
  name: 'Webhook',
  description: 'Send and receive webhooks, handle HTTP requests',
  version: '1.0.0',
  category: 'Integration',
  icon: '🔗',
  
  supportedModes: ['trigger', 'input', 'output', 'transform'],
  defaultMode: 'output',
  
  portConfigurations: {
    trigger: {
      inputs: [],
      outputs: [
        { id: 'request_data', name: 'Request Data', type: 'object' },
        { id: 'headers', name: 'Headers', type: 'object' },
        { id: 'body', name: 'Body', type: 'any' },
      ],
    },
    input: {
      inputs: [
        { id: 'config', name: 'Endpoint Config', type: 'object', required: true },
      ],
      outputs: [
        { id: 'request_data', name: 'Request Data', type: 'object' },
      ],
    },
    output: {
      inputs: [
        { id: 'url', name: 'URL', type: 'string', required: true },
        { id: 'data', name: 'Data', type: 'any', required: true },
        { id: 'config', name: 'Send Config', type: 'object', required: false },
      ],
      outputs: [
        { id: 'response', name: 'Response', type: 'object' },
      ],
    },
    transform: {
      inputs: [
        { id: 'webhooks', name: 'Batch Webhooks', type: 'array', required: true },
        { id: 'config', name: 'Batch Config', type: 'object', required: false },
      ],
      outputs: [
        { id: 'results', name: 'Batch Results', type: 'object' },
      ],
    },
  },
  
  commonParameters: [
    {
      id: 'port',
      name: 'Server Port',
      type: 'number',
      description: 'Port for webhook server (trigger/input modes)',
      required: false,
      defaultValue: 3000,
    },
    {
      id: 'timeout',
      name: 'Request Timeout',
      type: 'number',
      description: 'Default timeout in milliseconds',
      required: false,
      defaultValue: 30000,
    },
  ],
};

// すべてのノード定義をエクスポート
export const nodeDefinitions: DynamicNodeMetadata[] = [
  // ストレージ系
  googleDriveNodeMetadata,
  
  // 統合系
  webhookNodeMetadata,
  
  // 画像処理系
  cloudinaryNodeMetadata,
  
  // AI系
  openAINodeMetadata,
  
  // コミュニケーション系
  slackNodeMetadata,
];