import { NodeRegistry } from '@workflow-app/node-registry';
import { CloudinaryNode } from '@workflow-app/node-cloudinary';
import { GoogleDriveDownloadNode, GoogleDriveUploadNode, GoogleDriveSearchNode } from '@workflow-app/node-google-drive';
import { UserFilesNode } from '@workflow-app/node-user-files';
import { OpenAINode, OpenAIGenerateNode } from '@workflow-app/node-openai';
import { SlackSendNode, SlackReceiveNode, SlackUploadNode } from '@workflow-app/node-slack';
import { WebhookNode } from '@workflow-app/node-webhook';
import { logger } from './logger';

export class NodeInitializer {
  private static initialized = false;

  static initialize(): void {
    if (this.initialized) {
      return;
    }

    const registry = NodeRegistry.getInstance();

    try {
      // Register Cloudinary node
      registry.registerNode('cloudinary', CloudinaryNode);

      // Register Google Drive nodes
      registry.registerNode('google-drive-download', GoogleDriveDownloadNode);
      registry.registerNode('google-drive-upload', GoogleDriveUploadNode);
      registry.registerNode('google-drive-search', GoogleDriveSearchNode);

      // Register User Files node
      registry.registerNode('user-files', UserFilesNode);

      // Register OpenAI nodes
      registry.registerNode('openai', OpenAINode);
      registry.registerNode('openai-generate', OpenAIGenerateNode);

      // Register Slack nodes
      registry.registerNode('slack-send', SlackSendNode);
      registry.registerNode('slack-receive', SlackReceiveNode);
      registry.registerNode('slack-upload', SlackUploadNode);

      // Register Webhook node
      registry.registerNode('webhook', WebhookNode);

      const availableNodes = registry.getAvailableNodeTypes();
      logger.info('Node initialization complete', { 
        nodeCount: availableNodes.length,
        nodes: availableNodes 
      });

      this.initialized = true;
    } catch (error) {
      logger.error('Failed to initialize nodes', { 
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
      throw error;
    }
  }
}