import { WebClient } from '@slack/web-api';
import { BaseNode } from '@workflow-app/node-core';
import type {
  NodeMetadata,
  NodeContext,
  NodeInput,
  NodeExecutionResult,
} from '@workflow-app/node-core';
import { NodeError } from '@workflow-app/node-core';

export class SlackSendNode extends BaseNode {
  private slack?: WebClient;

  constructor() {
    const metadata: NodeMetadata = {
      id: 'slack-send',
      name: 'Slack Send Message',
      description: 'Send messages to Slack channels',
      version: '1.0.0',
      type: 'destination',
      category: 'communication',
      icon: '💬',
      inputs: [
        { id: 'message', name: 'Message', type: 'text', required: true },
      ],
      outputs: [
        { id: 'messageId', name: 'Message ID', type: 'string' },
        { id: 'timestamp', name: 'Timestamp', type: 'string' },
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
          id: 'channel',
          name: 'Channel',
          type: 'string',
          description: 'Channel ID or name (#channel)',
          required: true,
        },
        {
          id: 'threadTs',
          name: 'Thread Timestamp',
          type: 'string',
          description: 'Reply in thread (optional)',
          required: false,
        },
        {
          id: 'mrkdwn',
          name: 'Use Markdown',
          type: 'boolean',
          description: 'Enable Slack markdown formatting',
          defaultValue: true,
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
    const message = inputs.message as string;
    const channel = this.getParameter('channel') as string;
    const threadTs = this.getParameter('threadTs') as string;
    const mrkdwn = this.getParameter('mrkdwn') !== false;

    if (!message) {
      throw new NodeError('Message is required', context.nodeId);
    }

    if (!channel) {
      throw new NodeError('Channel is required', context.nodeId);
    }

    this.initializeSlack();

    if (!this.slack) {
      throw new NodeError('Slack client not initialized', context.nodeId);
    }

    try {
      const result = await this.slack.chat.postMessage({
        channel,
        text: message,
        thread_ts: threadTs,
        mrkdwn: mrkdwn,
      });

      return {
        outputs: {
          messageId: result.ts,
          timestamp: result.ts,
        },
      };
    } catch (error) {
      throw new NodeError(
        `Failed to send message: ${error instanceof Error ? error.message : 'Unknown error'}`,
        context.nodeId
      );
    }
  }
}