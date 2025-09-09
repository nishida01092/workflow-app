import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';
import { BaseNode } from '@workflow-app/node-core';
import type {
  NodeMetadata,
  NodeContext,
  NodeInput,
  NodeExecutionResult,
} from '@workflow-app/node-core';
import { NodeError } from '@workflow-app/node-core';

export class GoogleDriveDownloadNode extends BaseNode {
  private drive: any;
  private auth?: OAuth2Client;

  constructor() {
    const metadata: NodeMetadata = {
      id: 'google-drive-download',
      name: 'Google Drive Download',
      description: 'Download files from Google Drive',
      version: '1.0.0',
      type: 'source',
      category: 'storage',
      icon: '📥',
      // Deprecated - using standardized handlers
      inputs: [],
      outputs: [
        { id: 'file', name: 'File Data', type: 'any' },
        { id: 'metadata', name: 'File Metadata', type: 'json' },
      ],
      // Standardized handlers - all nodes have exactly 2 handlers
      handlers: {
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
      },
      // Handler behavior for this node (source type - no input needed)
      handlerBehavior: {
        trigger: {
          input: { active: false }, // No input for trigger mode
          output: { active: true, dataType: 'any', broadcast: true }
        },
        input: {
          input: { active: false }, // Source nodes don't need input
          output: { active: true, dataType: 'any', broadcast: true }
        }
      },
      parameters: [
        {
          id: 'fileId',
          name: 'File ID',
          type: 'string',
          description: 'Google Drive File ID to download',
          required: true,
        },
        {
          id: 'clientId',
          name: 'Client ID',
          type: 'string',
          description: 'Google OAuth2 Client ID',
          required: true,
        },
        {
          id: 'clientSecret',
          name: 'Client Secret',
          type: 'string',
          description: 'Google OAuth2 Client Secret',
          required: true,
        },
        {
          id: 'refreshToken',
          name: 'Refresh Token',
          type: 'string',
          description: 'Google OAuth2 Refresh Token',
          required: true,
        },
      ],
    };

    super(metadata);
  }

  private async initializeGoogleDrive(): Promise<void> {
    const clientId = this.getParameter('clientId') as string;
    const clientSecret = this.getParameter('clientSecret') as string;
    const refreshToken = this.getParameter('refreshToken') as string;

    if (!this.auth && clientId && clientSecret && refreshToken) {
      this.auth = new google.auth.OAuth2(
        clientId,
        clientSecret,
        'urn:ietf:wg:oauth:2.0:oob'
      ) as any;

      this.auth!.setCredentials({
        refresh_token: refreshToken,
      });

      this.drive = google.drive({ version: 'v3', auth: this.auth as any });
    }
  }

  async execute(
    _inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult> {
    const fileId = this.getParameter('fileId') as string;

    if (!fileId) {
      throw new NodeError('File ID is required', context.nodeId);
    }

    await this.initializeGoogleDrive();

    if (!this.drive) {
      throw new NodeError('Google Drive client not initialized', context.nodeId);
    }

    try {
      // Get file metadata
      const metadataResponse = await this.drive.files.get({
        fileId,
        fields: 'id, name, mimeType, size, createdTime, modifiedTime, parents, webContentLink, webViewLink',
      });

      // Get file content
      const contentResponse = await this.drive.files.get(
        {
          fileId,
          alt: 'media',
        },
        {
          responseType: 'arraybuffer',
        }
      );

      const fileBuffer = Buffer.from(contentResponse.data);

      return {
        outputs: {
          file: fileBuffer,
          metadata: metadataResponse.data,
        },
      };
    } catch (error) {
      throw new NodeError(
        `Failed to download file: ${error instanceof Error ? error.message : 'Unknown error'}`,
        context.nodeId
      );
    }
  }
}