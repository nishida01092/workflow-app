import OpenAI from 'openai';
import { BaseUnifiedNode } from '@workflow-app/node-core';
import type {
  DynamicNodeMetadata,
  NodeContext,
  NodeInput,
  NodeExecutionResult,
} from '@workflow-app/node-core';
import { NodeError } from '@workflow-app/node-core';

export class OpenAINode extends BaseUnifiedNode {
  private openai?: OpenAI;

  constructor() {
    const metadata: DynamicNodeMetadata = {
      id: 'openai',
      name: 'OpenAI',
      description: 'AI-powered image analysis, generation, and text processing',
      version: '1.0.0',
      category: 'ai',
      supportedModes: ['input', 'output', 'transform'],
      defaultMode: 'transform',
      portConfigurations: {
        input: {
          inputs: [
            { id: 'prompt', name: 'Prompt', type: 'string', required: true },
            { id: 'config', name: 'Generation Config', type: 'object', required: false },
          ],
          outputs: [
            { id: 'image', name: 'Generated Image', type: 'buffer' },
            { id: 'url', name: 'Image URL', type: 'string' },
          ],
        },
        output: {
          inputs: [
            { id: 'text', name: 'Text', type: 'string', required: true },
            { id: 'config', name: 'Completion Config', type: 'object', required: false },
          ],
          outputs: [
            { id: 'completion', name: 'Completion', type: 'string' },
            { id: 'usage', name: 'Usage Stats', type: 'object' },
          ],
        },
        transform: {
          inputs: [
            { id: 'image', name: 'Image', type: 'buffer', required: true },
            { id: 'question', name: 'Question', type: 'string', required: false },
          ],
          outputs: [
            { id: 'analysis', name: 'Analysis Result', type: 'string' },
            { id: 'details', name: 'Details', type: 'object' },
          ],
        },
      },
      commonParameters: [
        {
          id: 'apiKey',
          name: 'API Key',
          type: 'string',
          description: 'OpenAI API key',
          required: true,
          sensitive: true,
        },
        {
          id: 'model',
          name: 'Model',
          type: 'select',
          description: 'OpenAI model to use',
          required: false,
          defaultValue: 'gpt-4o-mini',
          options: [
            { label: 'GPT-4o', value: 'gpt-4o' },
            { label: 'GPT-4o Mini', value: 'gpt-4o-mini' },
            { label: 'DALL-E 3', value: 'dall-e-3' },
            { label: 'DALL-E 2', value: 'dall-e-2' },
          ],
        },
      ],
    };

    super(metadata);
    this.initializeOpenAI();
  }

  private initializeOpenAI(): void {
    const apiKey = this.getParameter('apiKey') as string;
    
    if (apiKey) {
      this.openai = new OpenAI({
        apiKey,
      });
    }
  }

  protected async executeTrigger(
    _inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult> {
    throw new NodeError('Trigger mode not supported', context.nodeId);
  }

  protected async executeInput(
    inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult> {
    const prompt = inputs.prompt as string;
    const config = inputs.config as any || {};

    if (!prompt) {
      throw new NodeError('Prompt is required', context.nodeId);
    }

    if (!this.openai) {
      throw new NodeError('OpenAI client not initialized', context.nodeId);
    }

    try {
      const model = config.model || 'dall-e-3';
      const response = await this.openai.images.generate({
        model,
        prompt,
        n: config.n || 1,
        size: config.size || '1024x1024',
        quality: config.quality || 'standard',
        style: config.style || 'vivid',
      });

      const url = response.data?.[0]?.url;
      if (!url) {
        throw new Error('No image URL returned');
      }

      // Fetch image data
      const imageResponse = await fetch(url);
      const imageBuffer = Buffer.from(await imageResponse.arrayBuffer());

      return {
        outputs: {
          image: imageBuffer,
          url,
        },
      };
    } catch (error) {
      throw new NodeError(
        `Failed to generate image: ${error instanceof Error ? error.message : 'Unknown error'}`,
        context.nodeId
      );
    }
  }

  protected async executeOutput(
    inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult> {
    const text = inputs.text as string;
    const config = inputs.config as any || {};

    if (!text) {
      throw new NodeError('Text is required', context.nodeId);
    }

    if (!this.openai) {
      throw new NodeError('OpenAI client not initialized', context.nodeId);
    }

    try {
      const model = this.getParameter('model') || 'gpt-4o-mini';
      const response = await this.openai.chat.completions.create({
        model,
        messages: [
          {
            role: 'system',
            content: config.systemPrompt || 'You are a helpful assistant.',
          },
          {
            role: 'user',
            content: text,
          },
        ],
        temperature: config.temperature || 0.7,
        max_tokens: config.maxTokens || 500,
        top_p: config.topP || 1,
        frequency_penalty: config.frequencyPenalty || 0,
        presence_penalty: config.presencePenalty || 0,
      });

      const completion = response.choices[0]?.message?.content || '';
      const usage = response.usage;

      return {
        outputs: {
          completion,
          usage,
        },
      };
    } catch (error) {
      throw new NodeError(
        `Failed to generate completion: ${error instanceof Error ? error.message : 'Unknown error'}`,
        context.nodeId
      );
    }
  }

  protected async executeTransform(
    inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult> {
    const image = inputs.image as Buffer;
    const question = inputs.question as string || 'What is in this image?';

    if (!image) {
      throw new NodeError('Image is required', context.nodeId);
    }

    if (!this.openai) {
      throw new NodeError('OpenAI client not initialized', context.nodeId);
    }

    try {
      const base64Image = image.toString('base64');
      const model = 'gpt-4o-mini';

      const response = await this.openai.chat.completions.create({
        model,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: question,
              },
              {
                type: 'image_url',
                image_url: {
                  url: `data:image/jpeg;base64,${base64Image}`,
                },
              },
            ],
          },
        ],
        max_tokens: 500,
      });

      const analysis = response.choices[0]?.message?.content || '';

      return {
        outputs: {
          analysis,
          details: {
            model,
            question,
            usage: response.usage,
          },
        },
      };
    } catch (error) {
      throw new NodeError(
        `Failed to analyze image: ${error instanceof Error ? error.message : 'Unknown error'}`,
        context.nodeId
      );
    }
  }
}