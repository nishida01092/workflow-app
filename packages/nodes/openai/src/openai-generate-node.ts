import OpenAI from 'openai';
import { BaseNode } from '@workflow-app/node-core';
import type {
  NodeMetadata,
  NodeContext,
  NodeInput,
  NodeExecutionResult,
} from '@workflow-app/node-core';
import { NodeError } from '@workflow-app/node-core';

export class OpenAIGenerateNode extends BaseNode {
  private openai?: OpenAI;

  constructor() {
    const metadata: NodeMetadata = {
      id: 'openai-generate',
      name: 'OpenAI Generate Text',
      description: 'Generate text using OpenAI GPT models',
      version: '1.0.0',
      type: 'processor',
      category: 'ai',
      icon: '🤖',
      inputs: [
        { id: 'prompt', name: 'Prompt', type: 'text', required: true },
      ],
      outputs: [
        { id: 'text', name: 'Generated Text', type: 'text' },
        { id: 'usage', name: 'Token Usage', type: 'json' },
      ],
      parameters: [
        {
          id: 'apiKey',
          name: 'API Key',
          type: 'string',
          description: 'OpenAI API Key',
          required: true,
        },
        {
          id: 'model',
          name: 'Model',
          type: 'select',
          description: 'OpenAI model to use',
          defaultValue: 'gpt-4-turbo-preview',
          options: [
            { label: 'GPT-4 Turbo', value: 'gpt-4-turbo-preview' },
            { label: 'GPT-4', value: 'gpt-4' },
            { label: 'GPT-3.5 Turbo', value: 'gpt-3.5-turbo' },
          ],
          required: false,
        },
        {
          id: 'temperature',
          name: 'Temperature',
          type: 'number',
          description: 'Creativity level (0-2)',
          defaultValue: 0.7,
          min: 0,
          max: 2,
          step: 0.1,
          required: false,
        },
        {
          id: 'maxTokens',
          name: 'Max Tokens',
          type: 'number',
          description: 'Maximum response length',
          defaultValue: 1000,
          min: 1,
          max: 4000,
          required: false,
        },
      ],
    };

    super(metadata);
  }

  private initializeOpenAI(): void {
    const apiKey = this.getParameter('apiKey') as string;
    
    if (apiKey && !this.openai) {
      this.openai = new OpenAI({ apiKey });
    }
  }

  async execute(
    inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult> {
    const prompt = inputs.prompt as string;
    const model = this.getParameter('model') as string || 'gpt-4-turbo-preview';
    const temperature = this.getParameter('temperature') as number || 0.7;
    const maxTokens = this.getParameter('maxTokens') as number || 1000;

    if (!prompt) {
      throw new NodeError('Prompt is required', context.nodeId);
    }

    this.initializeOpenAI();

    if (!this.openai) {
      throw new NodeError('OpenAI client not initialized', context.nodeId);
    }

    try {
      const response = await this.openai.chat.completions.create({
        model,
        messages: [{ role: 'user', content: prompt }],
        temperature,
        max_tokens: maxTokens,
      });

      const generatedText = response.choices[0]?.message?.content || '';

      return {
        outputs: {
          text: generatedText,
          usage: response.usage,
        },
      };
    } catch (error) {
      throw new NodeError(
        `Failed to generate text: ${error instanceof Error ? error.message : 'Unknown error'}`,
        context.nodeId
      );
    }
  }
}