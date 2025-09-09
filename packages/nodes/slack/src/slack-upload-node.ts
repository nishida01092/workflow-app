import { WebClient } from '@slack/web-api';
import { BaseNode } from '@workflow-app/node-core';
import type {
  NodeMetadata,
  NodeContext,
  NodeInput,
  NodeExecutionResult,
} from '@workflow-app/node-core';
import { NodeError } from '@workflow-app/node-core';

export class SlackUploadNode extends BaseNode {
  private slack?: WebClient;

  constructor() {
    const metadata: NodeMetadata = {
      id: 'slack-upload',
      name: 'Slack Upload File',
      description: 'Upload files to Slack channels',
      version: '1.0.0',
      type: 'destination',
      category: 'communication',
      icon: '📎',
      inputs: [
        { id: 'file', name: 'File', type: 'any', required: true },
      ],
      outputs: [
        { id: 'fileId', name: 'File ID', type: 'string' },
        { id: 'fileUrl', name: 'File URL', type: 'string' },
      ],
      parameters: [
        {
          id: 'token',
          name: 'Bot Token',
          type: 'string',
          description: 'Slack Bot Token',
          required: true,
        },
        {
          id: 'channels',
          name: 'Channels',
          type: 'string',
          description: 'Comma-separated channel IDs',
          required: true,
        },
        {
          id: 'filename',
          name: 'File Name',
          type: 'string',
          description: 'Name for the uploaded file',
          defaultValue: 'file',
          required: false,
        },
        {
          id: 'title',
          name: 'File Title',
          type: 'string',
          description: 'Title for the uploaded file',
          required: false,
        },
        {
          id: 'initialComment',
          name: 'Initial Comment',
          type: 'string',
          description: 'Comment to add with the file',
          required: false,
        },
        {
          id: 'threadTs',
          name: 'Thread Timestamp',
          type: 'string',
          description: 'Upload to a specific thread',
          required: false,
        },
      ],
    };

    super(metadata);
  }

  private initializeSlack(): void {
    const token = this.getParameter('token') as string;
    
    if (token && !this.slack) {
      this.slack = new WebClient(token);
    }
  }

  async execute(
    inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult> {
    const file = inputs.file;
    const channels = this.getParameter('channels') as string;
    const filename = this.getParameter('filename') as string || 'file';
    const title = this.getParameter('title') as string;
    const initialComment = this.getParameter('initialComment') as string;
    const threadTs = this.getParameter('threadTs') as string;

    if (!file) {
      throw new NodeError('File is required', context.nodeId);
    }

    if (!channels) {
      throw new NodeError('Channels are required', context.nodeId);
    }

    this.initializeSlack();

    if (!this.slack) {
      throw new NodeError('Slack client not initialized', context.nodeId);
    }

    try {
      const result = await this.slack.files.uploadV2({
        channels: channels,
        file: file,
        filename: filename,
        title: title,
        initial_comment: initialComment,
        thread_ts: threadTs,
      });

      const uploadedFile = (result as any).files?.[0];

      return {
        outputs: {
          fileId: uploadedFile?.id || '',
          fileUrl: uploadedFile?.permalink || '',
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