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

export class GoogleDriveSearchNode extends BaseNode {
  private drive: any;
  private auth?: OAuth2Client;

  constructor() {
    const metadata: NodeMetadata = {
      id: 'google-drive-search',
      name: 'Google Drive Search',
      description: 'Search for files in Google Drive',
      version: '1.0.0',
      type: 'processor',
      category: 'storage',
      icon: '🔍',
      inputs: [],
      outputs: [
        { id: 'files', name: 'Files', type: 'json' },
        { id: 'count', name: 'File Count', type: 'number' },
      ],
      parameters: [
        {
          id: 'query',
          name: 'Search Query',
          type: 'string',
          description: 'Google Drive search query (e.g., "name contains \'report\'")',
          required: true,
        },
        {
          id: 'pageSize',
          name: 'Results Limit',
          type: 'number',
          description: 'Maximum number of results',
          defaultValue: 10,
          min: 1,
          max: 100,
          required: false,
        },
        {
          id: 'orderBy',
          name: 'Sort Order',
          type: 'select',
          description: 'How to sort the results',
          defaultValue: 'modifiedTime desc',
          options: [
            { label: 'Modified Time (Newest)', value: 'modifiedTime desc' },
            { label: 'Modified Time (Oldest)', value: 'modifiedTime' },
            { label: 'Name (A-Z)', value: 'name' },
            { label: 'Name (Z-A)', value: 'name desc' },
          ],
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
    const query = this.getParameter('query') as string;
    const pageSize = this.getParameter('pageSize') as number || 10;
    const orderBy = this.getParameter('orderBy') as string || 'modifiedTime desc';

    if (!query) {
      throw new NodeError('Search query is required', context.nodeId);
    }

    await this.initializeGoogleDrive();

    if (!this.drive) {
      throw new NodeError('Google Drive client not initialized', context.nodeId);
    }

    try {
      const response = await this.drive.files.list({
        q: query,
        pageSize: pageSize,
        fields: 'files(id, name, mimeType, size, createdTime, modifiedTime, webContentLink, webViewLink)',
        orderBy: orderBy,
      });

      const files = response.data.files || [];

      return {
        outputs: {
          files: files,
          count: files.length,
        },
      };
    } catch (error) {
      throw new NodeError(
        `Failed to search files: ${error instanceof Error ? error.message : 'Unknown error'}`,
        context.nodeId
      );
    }
  }
}