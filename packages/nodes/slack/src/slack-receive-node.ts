import { WebClient } from '@slack/web-api';
import { BaseNode } from '@workflow-app/node-core';
import type {
  NodeMetadata,
  NodeContext,
  NodeInput,
  NodeExecutionResult,
} from '@workflow-app/node-core';
import { NodeError } from '@workflow-app/node-core';

export class SlackReceiveNode extends BaseNode {
  private slack?: WebClient;

  constructor() {
    const metadata: NodeMetadata = {
      id: 'slack-receive',
      name: 'Slack Receive Messages',
      description: 'Receive messages from Slack channels',
      version: '1.0.0',
      type: 'source',
      category: 'communication',
      icon: '📨',
      inputs: [],
      outputs: [
        { id: 'messages', name: 'Messages', type: 'json' },
        { id: 'count', name: 'Message Count', type: 'number' },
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
          description: 'Channel ID to read messages from',
          required: true,
        },
        {
          id: 'limit',
          name: 'Message Limit',
          type: 'number',
          description: 'Number of messages to retrieve',
          defaultValue: 10,
          min: 1,
          max: 100,
          required: false,
        },
        {
          id: 'oldest',
          name: 'Oldest Timestamp',
          type: 'string',
          description: 'Only messages after this timestamp',
          required: false,
        },
        {
          id: 'latest',
          name: 'Latest Timestamp',
          type: 'string',
          description: 'Only messages before this timestamp',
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
    _inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult> {
    const channel = this.getParameter('channel') as string;
    const limit = this.getParameter('limit') as number || 10;
    const oldest = this.getParameter('oldest') as string;
    const latest = this.getParameter('latest') as string;

    if (!channel) {
      throw new NodeError('Channel is required', context.nodeId);
    }

    this.initializeSlack();

    if (!this.slack) {
      throw new NodeError('Slack client not initialized', context.nodeId);
    }

    try {
      const result = await this.slack.conversations.history({
        channel,
        limit,
        latest,
        oldest,
      });

      const messages = result.messages || [];

      const formattedMessages = messages.map(msg => ({
        text: msg.text,
        user: msg.user,
        timestamp: msg.ts,
        type: msg.type,
        threadTimestamp: msg.thread_ts,
      }));

      return {
        outputs: {
          messages: formattedMessages,
          count: formattedMessages.length,
        },
      };
    } catch (error) {
      throw new NodeError(
        `Failed to fetch messages: ${error instanceof Error ? error.message : 'Unknown error'}`,
        context.nodeId
      );
    }
  }
}