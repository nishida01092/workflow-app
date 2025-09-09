import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CloudinaryNode } from '../src/cloudinary-node';
import type { NodeContext, NodeInput } from '@workflow-app/node-core';
import { NodeError } from '@workflow-app/node-core';

// Mock cloudinary module
vi.mock('cloudinary', () => ({
  v2: {
    config: vi.fn(),
    url: vi.fn(),
    uploader: {
      upload_stream: vi.fn(),
    },
  },
}));

describe('CloudinaryNode', () => {
  let node: CloudinaryNode;
  let context: NodeContext;

  beforeEach(() => {
    node = new CloudinaryNode();
    context = {
      workflowId: 'workflow-1',
      executionId: 'execution-1',
      nodeId: 'node-1',
      logger: {
        debug: vi.fn(),
        info: vi.fn(),
        warn: vi.fn(),
        error: vi.fn(),
      },
      storage: {
        get: vi.fn(),
        set: vi.fn(),
        delete: vi.fn(),
      },
    };
  });

  describe('metadata', () => {
    it('should initialize with correct metadata', () => {
      const metadata = node.getMetadata();
      expect(metadata.id).toBe('cloudinary');
      expect(metadata.name).toBe('Cloudinary');
      expect(metadata.category).toBe('image-processing');
      expect(metadata.version).toBe('1.0.0');
    });

    it('should have required parameters', () => {
      const metadata = node.getMetadata();
      const params = metadata.commonParameters || [];
      expect(params).toContainEqual(
        expect.objectContaining({
          id: 'cloudName',
          required: true,
        })
      );
      expect(params).toContainEqual(
        expect.objectContaining({
          id: 'apiKey',
          required: true,
        })
      );
      expect(params).toContainEqual(
        expect.objectContaining({
          id: 'apiSecret',
          required: true,
          sensitive: true,
        })
      );
    });

    it('should support input, output, and transform modes', () => {
      const metadata = node.getMetadata();
      expect(metadata.supportedModes).toContain('input');
      expect(metadata.supportedModes).toContain('output');
      expect(metadata.supportedModes).toContain('transform');
      expect(metadata.defaultMode).toBe('output');
    });
  });

  describe('configuration', () => {
    it('should set and get parameters', () => {
      node.setParameter('cloudName', 'test-cloud');
      node.setParameter('apiKey', 'test-key');
      node.setParameter('apiSecret', 'test-secret');

      expect(node.getParameter('cloudName')).toBe('test-cloud');
      expect(node.getParameter('apiKey')).toBe('test-key');
      expect(node.getParameter('apiSecret')).toBe('test-secret');
    });
  });

  describe('input mode', () => {
    it('should generate URL for valid public ID', async () => {
      const { v2: cloudinary } = await import('cloudinary');
      cloudinary.url = vi.fn().mockReturnValue('https://test.cloudinary.com/image.jpg');

      node.setMode('input');
      const inputs: NodeInput = { publicId: 'test-image' };
      const result = await node.execute(inputs, context);

      expect(result.outputs.url).toBe('https://test.cloudinary.com/image.jpg');
      expect(cloudinary.url).toHaveBeenCalledWith('test-image', {
        secure: true,
        format: 'auto',
        quality: 'auto',
      });
    });

    it('should throw error when publicId is missing', async () => {
      node.setMode('input');
      const inputs: NodeInput = {};

      await expect(node.execute(inputs, context)).rejects.toThrow(Error);
      await expect(node.execute(inputs, context)).rejects.toThrow("Required input 'publicId' is missing");
    });
  });

  describe('transform mode', () => {
    it('should apply transformations to image', async () => {
      const { v2: cloudinary } = await import('cloudinary');
      cloudinary.url = vi.fn().mockReturnValue('https://test.cloudinary.com/transformed.jpg');

      node.setMode('transform');
      const inputs: NodeInput = {
        publicId: 'test-image',
        transformations: [{ width: 200, height: 200, crop: 'fill' }],
      };
      const result = await node.execute(inputs, context);

      expect(result.outputs.result).toEqual({
        url: 'https://test.cloudinary.com/transformed.jpg',
        publicId: 'test-image',
        transformations: inputs.transformations,
      });
    });

    it('should throw error when required inputs are missing', async () => {
      node.setMode('transform');

      await expect(node.execute({}, context)).rejects.toThrow(Error);
      await expect(node.execute({ publicId: 'test' }, context)).rejects.toThrow(Error);
      await expect(node.execute({ transformations: [] }, context)).rejects.toThrow(Error);
    });
  });

  describe('output mode', () => {
    it('should upload image successfully', async () => {
      const { v2: cloudinary } = await import('cloudinary');
      const mockUploadStream = {
        end: vi.fn((buffer) => {
          // Simulate successful upload
          const callback = cloudinary.uploader.upload_stream.mock.calls[0][1];
          callback(null, { secure_url: 'https://test.cloudinary.com/uploaded.jpg' });
        }),
      };
      cloudinary.uploader.upload_stream = vi.fn().mockReturnValue(mockUploadStream);

      node.setMode('output');
      const inputs: NodeInput = {
        image: Buffer.from('test-image-data'),
        config: { folder: 'test-folder' },
      };
      const result = await node.execute(inputs, context);

      expect(result.outputs.result).toEqual({
        secure_url: 'https://test.cloudinary.com/uploaded.jpg',
      });
      expect(mockUploadStream.end).toHaveBeenCalledWith(inputs.image);
    });

    it('should throw error when image data is missing', async () => {
      node.setMode('output');
      const inputs: NodeInput = {};

      await expect(node.execute(inputs, context)).rejects.toThrow(Error);
      await expect(node.execute(inputs, context)).rejects.toThrow("Required input 'image' is missing");
    });
  });
});