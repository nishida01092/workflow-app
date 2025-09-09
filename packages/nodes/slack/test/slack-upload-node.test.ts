import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SlackUploadNode } from '../src/slack-upload-node';
import type { NodeContext, NodeInput } from '@workflow-app/node-core';
import { NodeError } from '@workflow-app/node-core';

// Mock @slack/web-api
vi.mock('@slack/web-api', () => ({
  WebClient: vi.fn().mockImplementation(() => ({
    files: {
      uploadV2: vi.fn(),
    },
  })),
}));

describe('SlackUploadNode', () => {
  let node: SlackUploadNode;
  let context: NodeContext;

  beforeEach(() => {
    node = new SlackUploadNode();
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
      expect(metadata.id).toBe('slack-upload');
      expect(metadata.name).toBe('Slack Upload File');
      expect(metadata.category).toBe('communication');
      expect(metadata.type).toBe('destination');
    });

    it('should have required inputs and outputs', () => {
      const metadata = node.getMetadata();
      expect(metadata.inputs).toContainEqual(
        expect.objectContaining({
          id: 'file',
          required: true,
        })
      );
      expect(metadata.outputs).toContainEqual(
        expect.objectContaining({
          id: 'fileId',
          type: 'string',
        })
      );
      expect(metadata.outputs).toContainEqual(
        expect.objectContaining({
          id: 'fileUrl',
          type: 'string',
        })
      );
    });

    it('should have required parameters', () => {
      const metadata = node.getMetadata();
      const params = metadata.parameters || [];
      expect(params).toContainEqual(
        expect.objectContaining({
          id: 'token',
          required: true,
        })
      );
      expect(params).toContainEqual(
        expect.objectContaining({
          id: 'channels',
          required: true,
        })
      );
    });
  });

  describe('configuration', () => {
    it('should set and get parameters', () => {
      node.setParameter('token', 'xoxb-test-token');
      node.setParameter('channels', 'C1234567890');
      node.setParameter('filename', 'test.txt');

      expect(node.getParameter('token')).toBe('xoxb-test-token');
      expect(node.getParameter('channels')).toBe('C1234567890');
      expect(node.getParameter('filename')).toBe('test.txt');
    });
  });

  describe('file upload', () => {
    it('should throw error when file is missing', async () => {
      node.setParameter('token', 'xoxb-test-token');
      node.setParameter('channels', 'C1234567890');
      
      const inputs: NodeInput = {};
      await expect(node.execute(inputs, context)).rejects.toThrow(NodeError);
      await expect(node.execute(inputs, context)).rejects.toThrow('File is required');
    });

    it('should throw error when channels parameter is missing', async () => {
      node.setParameter('token', 'xoxb-test-token');
      
      const inputs: NodeInput = {
        file: Buffer.from('test content'),
      };
      await expect(node.execute(inputs, context)).rejects.toThrow(NodeError);
      await expect(node.execute(inputs, context)).rejects.toThrow('Channels are required');
    });

    it('should upload file successfully', async () => {
      // Re-mock WebClient for this test
      vi.resetModules();
      const mockUploadV2 = vi.fn().mockResolvedValue({
        files: [{
          id: 'F1234567890',
          permalink: 'https://slack.com/files/F1234567890',
        }],
      });
      
      vi.doMock('@slack/web-api', () => ({
        WebClient: vi.fn().mockImplementation(() => ({
          files: {
            uploadV2: mockUploadV2,
          },
        })),
      }));

      // Create new instance with mocked WebClient
      const { SlackUploadNode } = await import('../src/slack-upload-node');
      const testNode = new SlackUploadNode();

      testNode.setParameter('token', 'xoxb-test-token');
      testNode.setParameter('channels', 'C1234567890');
      testNode.setParameter('filename', 'test.txt');
      
      const inputs: NodeInput = {
        file: Buffer.from('test content'),
      };
      
      const result = await testNode.execute(inputs, context);
      
      expect(result.outputs.fileId).toBe('F1234567890');
      expect(result.outputs.fileUrl).toBe('https://slack.com/files/F1234567890');
      expect(mockUploadV2).toHaveBeenCalledWith({
        channels: 'C1234567890',
        file: inputs.file,
        filename: 'test.txt',
        title: undefined,
        initial_comment: undefined,
        thread_ts: undefined,
      });
    });
  });
});