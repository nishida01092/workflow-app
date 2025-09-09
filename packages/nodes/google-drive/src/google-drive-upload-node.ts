import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';
import { DataPassingNode } from '@workflow-app/node-core';
import type {
  NodeMetadata,
  NodeContext,
  NodeInput,
  NodeExecutionResult,
  NodeOutputSchema,
  NodeInputRequirements,
} from '@workflow-app/node-core';
import { NodeError } from '@workflow-app/node-core';

export class GoogleDriveUploadNode extends DataPassingNode {
  private drive: any;
  private auth?: OAuth2Client;

  constructor() {
    const metadata: NodeMetadata = {
      id: 'google-drive-upload',
      name: 'Google Drive Upload',
      description: 'Upload files to Google Drive',
      version: '1.0.0',
      type: 'destination',
      category: 'storage',
      icon: '📤',
      // Deprecated - using standardized handlers
      inputs: [
        { id: 'file', name: 'File', type: 'any', required: true },
      ],
      outputs: [
        { id: 'fileId', name: 'File ID', type: 'string' },
        { id: 'fileUrl', name: 'File URL', type: 'string' },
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
      // Handler behavior for this node (destination type)
      handlerBehavior: {
        output: {
          input: { active: true, dataType: 'any', multiple: true }, // Can receive from multiple sources
          output: { active: true, dataType: 'json', broadcast: true } // Outputs upload result
        }
      },
      parameters: [
        {
          id: 'fileName',
          name: 'File Name',
          type: 'string',
          description: 'Name for the uploaded file',
          required: true,
        },
        {
          id: 'folderId',
          name: 'Folder ID',
          type: 'string',
          description: 'Google Drive Folder ID (optional)',
          required: false,
        },
        {
          id: 'mimeType',
          name: 'MIME Type',
          type: 'string',
          description: 'File MIME type',
          defaultValue: 'application/octet-stream',
          required: false,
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

  /**
   * Get output schema for data discovery
   */
  getOutputSchema(): NodeOutputSchema {
    return {
      staticFields: {
        fileId: {
          type: 'string',
          description: 'Google Drive file ID',
          example: '1234567890abcdef',
        },
        fileUrl: {
          type: 'string',
          description: 'Direct URL to the file in Google Drive',
          example: 'https://drive.google.com/file/d/1234567890abcdef/view',
        },
        uploadedAt: {
          type: 'string',
          description: 'Timestamp when file was uploaded',
        },
        mimeType: {
          type: 'string',
          description: 'MIME type of the uploaded file',
        },
      },
    };
  }

  /**
   * Get input requirements for validation
   */
  getInputRequirements(): NodeInputRequirements {
    return {
      required: {
        file: {
          type: ['buffer', 'string', 'any'],
          description: 'File data to upload (Buffer, base64 string, or any data)',
        },
      },
      optional: {
        metadata: {
          type: 'object',
          description: 'Additional metadata for the file',
        },
      },
    };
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

  protected async executeWithBoundParameters(
    inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult> {
    const file = inputs.file;
    const fileName = this.getParameter('fileName') as string;
    const folderId = this.getParameter('folderId') as string;
    const mimeType = this.getParameter('mimeType') as string || 'application/octet-stream';

    if (!file) {
      throw new NodeError('File data is required', context.nodeId);
    }

    if (!fileName) {
      throw new NodeError('File name is required', context.nodeId);
    }

    await this.initializeGoogleDrive();

    if (!this.drive) {
      throw new NodeError('Google Drive client not initialized', context.nodeId);
    }

    try {
      const fileMetadata: any = {
        name: fileName,
        mimeType: mimeType,
      };

      if (folderId) {
        fileMetadata.parents = [folderId];
      }

      const media = {
        mimeType: mimeType,
        body: file,
      };

      const response = await this.drive.files.create({
        requestBody: fileMetadata,
        media,
        fields: 'id, name, webContentLink, webViewLink, mimeType, size',
      });

      return {
        outputs: {
          fileId: response.data.id,
          fileUrl: response.data.webViewLink || response.data.webContentLink,
          uploadedAt: new Date().toISOString(),
          mimeType: response.data.mimeType || mimeType,
          fileName: response.data.name || fileName,
          size: response.data.size,
        },
        metadata: {
          uploadedBy: 'GoogleDriveUploadNode',
          folderId: folderId || 'root',
        },
      };
    } catch (error) {
      throw new NodeError(
        `Failed to upload file: ${error instanceof Error ? error.message : 'Unknown error'}`,
        context.nodeId
      );
    }
  }
}