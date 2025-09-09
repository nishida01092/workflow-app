import { v2 as cloudinary } from 'cloudinary';
import { BaseUnifiedNode } from '@workflow-app/node-core';
import type {
  DynamicNodeMetadata,
  NodeContext,
  NodeInput,
  NodeExecutionResult,
} from '@workflow-app/node-core';
import { NodeError } from '@workflow-app/node-core';

export class CloudinaryNode extends BaseUnifiedNode {
  constructor() {
    const metadata: DynamicNodeMetadata = {
      id: 'cloudinary',
      name: 'Cloudinary',
      description: 'Upload, transform, and manage images with Cloudinary',
      version: '1.0.0',
      category: 'image-processing',
      supportedModes: ['input', 'output', 'transform'],
      defaultMode: 'output',
      portConfigurations: {
        input: {
          inputs: [
            { id: 'publicId', name: 'Public ID', type: 'string', required: true },
          ],
          outputs: [
            { id: 'image', name: 'Image Data', type: 'buffer' },
            { id: 'url', name: 'Image URL', type: 'string' },
          ],
        },
        output: {
          inputs: [
            { id: 'image', name: 'Image', type: 'buffer', required: true },
            { id: 'config', name: 'Upload Config', type: 'object', required: false },
          ],
          outputs: [
            { id: 'result', name: 'Upload Result', type: 'object' },
          ],
        },
        transform: {
          inputs: [
            { id: 'publicId', name: 'Public ID', type: 'string', required: true },
            { id: 'transformations', name: 'Transformations', type: 'array', required: true },
          ],
          outputs: [
            { id: 'result', name: 'Transform Result', type: 'object' },
          ],
        },
      },
      commonParameters: [
        {
          id: 'cloudName',
          name: 'Cloud Name',
          type: 'string',
          description: 'Cloudinary cloud name',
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
          sensitive: true,
        },
      ],
    };

    super(metadata);
    this.initializeCloudinary();
  }

  private initializeCloudinary(): void {
    const cloudName = this.getParameter('cloudName') as string;
    const apiKey = this.getParameter('apiKey') as string;
    const apiSecret = this.getParameter('apiSecret') as string;

    if (cloudName && apiKey && apiSecret) {
      cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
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
    const publicId = inputs.publicId as string;

    if (!publicId) {
      throw new NodeError('Public ID is required', context.nodeId);
    }

    try {
      const url = cloudinary.url(publicId, {
        secure: true,
        format: 'auto',
        quality: 'auto',
      });

      return {
        outputs: {
          url,
          image: null, // Would need to fetch the actual image data
        },
      };
    } catch (error) {
      throw new NodeError(
        `Failed to get image URL: ${error instanceof Error ? error.message : 'Unknown error'}`,
        context.nodeId
      );
    }
  }

  protected async executeOutput(
    inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult> {
    const image = inputs.image as Buffer;
    const config = inputs.config as any || {};

    if (!image) {
      throw new NodeError('Image data is required', context.nodeId);
    }

    try {
      const result = await new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          {
            folder: config.folder,
            public_id: config.publicId,
            tags: config.tags,
            format: config.format || 'auto',
            quality: config.quality || 'auto:good',
            eager: config.eager,
          },
          (error, result) => {
            if (error) reject(error);
            else resolve(result);
          }
        );
        
        uploadStream.end(image);
      });

      return {
        outputs: {
          result,
        },
      };
    } catch (error) {
      throw new NodeError(
        `Failed to upload image: ${error instanceof Error ? error.message : 'Unknown error'}`,
        context.nodeId
      );
    }
  }

  protected async executeTransform(
    inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult> {
    const publicId = inputs.publicId as string;
    const transformations = inputs.transformations as any[];

    if (!publicId || !transformations) {
      throw new NodeError('Public ID and transformations are required', context.nodeId);
    }

    try {
      const url = cloudinary.url(publicId, {
        secure: true,
        transformation: transformations,
      });

      return {
        outputs: {
          result: {
            url,
            publicId,
            transformations,
          },
        },
      };
    } catch (error) {
      throw new NodeError(
        `Failed to transform image: ${error instanceof Error ? error.message : 'Unknown error'}`,
        context.nodeId
      );
    }
  }
}