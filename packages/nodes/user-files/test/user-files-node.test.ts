import { describe, it, expect, beforeEach } from 'vitest';
import { UserFilesNode } from '../src/user-files-node';
import type { NodeContext } from '@workflow-app/node-core';

describe('UserFilesNode', () => {
  let node: UserFilesNode;
  let context: NodeContext;

  beforeEach(() => {
    node = new UserFilesNode();
    context = {
      nodeId: 'test-node-1',
      workflowId: 'test-workflow-1',
      executionId: 'test-execution-1',
      userId: 'test-user-1',
      startTime: Date.now(),
    };
  });

  describe('Metadata', () => {
    it('should have correct metadata', () => {
      const metadata = node.getMetadata();
      expect(metadata.id).toBe('user-files');
      expect(metadata.name).toBe('User Files');
      expect(metadata.category).toBe('io');
    });

    it('should have all required actions', () => {
      const metadata = node.getMetadata();
      const actionIds = metadata.actions.map(a => a.id);
      
      expect(actionIds).toContain('upload-files');
      expect(actionIds).toContain('capture-camera');
      expect(actionIds).toContain('paste-clipboard');
      expect(actionIds).toContain('download-file');
      expect(actionIds).toContain('download-zip');
      expect(actionIds).toContain('preview-file');
    });
  });

  describe('Input Mode', () => {
    it('should have upload-files action', () => {
      const metadata = node.getMetadata();
      const uploadAction = metadata.actions.find(a => a.id === 'upload-files');
      
      expect(uploadAction).toBeDefined();
      expect(uploadAction?.mode).toBe('input');
      expect(uploadAction?.category).toBe('input');
      expect(uploadAction?.availability.requiresUserInteraction).toBe(true);
    });

    it('should have capture-camera action', () => {
      const metadata = node.getMetadata();
      const cameraAction = metadata.actions.find(a => a.id === 'capture-camera');
      
      expect(cameraAction).toBeDefined();
      expect(cameraAction?.mode).toBe('input');
      expect(cameraAction?.availability.canBeFirst).toBe(true);
    });

    it('should have paste-clipboard action', () => {
      const metadata = node.getMetadata();
      const pasteAction = metadata.actions.find(a => a.id === 'paste-clipboard');
      
      expect(pasteAction).toBeDefined();
      expect(pasteAction?.mode).toBe('input');
      expect(pasteAction?.availability.requiresInput).toBe(false);
    });
  });

  describe('Output Mode', () => {
    it('should have download-file action', () => {
      const metadata = node.getMetadata();
      const downloadAction = metadata.actions.find(a => a.id === 'download-file');
      
      expect(downloadAction).toBeDefined();
      expect(downloadAction?.mode).toBe('output');
      expect(downloadAction?.availability.requiresInput).toBe(true);
      expect(downloadAction?.availability.canBeFirst).toBe(false);
    });

    it('should have download-zip action', () => {
      const metadata = node.getMetadata();
      const zipAction = metadata.actions.find(a => a.id === 'download-zip');
      
      expect(zipAction).toBeDefined();
      expect(zipAction?.mode).toBe('output');
      expect(zipAction?.category).toBe('output');
    });
  });

  describe('Transform Mode', () => {
    it('should have preview-file action', () => {
      const metadata = node.getMetadata();
      const previewAction = metadata.actions.find(a => a.id === 'preview-file');
      
      expect(previewAction).toBeDefined();
      expect(previewAction?.mode).toBe('transform');
      expect(previewAction?.category).toBe('display');
      expect(previewAction?.availability.requiresInput).toBe(true);
    });
  });

  describe('Parameters', () => {
    it('should have correct parameters for upload-files', () => {
      const metadata = node.getMetadata();
      const uploadAction = metadata.actions.find(a => a.id === 'upload-files');
      const params = uploadAction?.parameters;
      
      expect(params).toBeDefined();
      expect(params?.find(p => p.id === 'multiple')).toBeDefined();
      expect(params?.find(p => p.id === 'accept')).toBeDefined();
      expect(params?.find(p => p.id === 'maxFileSize')).toBeDefined();
      expect(params?.find(p => p.id === 'maxFiles')).toBeDefined();
      expect(params?.find(p => p.id === 'autoStart')).toBeDefined();
    });

    it('should have correct parameters for capture-camera', () => {
      const metadata = node.getMetadata();
      const cameraAction = metadata.actions.find(a => a.id === 'capture-camera');
      const params = cameraAction?.parameters;
      
      expect(params).toBeDefined();
      expect(params?.find(p => p.id === 'facingMode')).toBeDefined();
      expect(params?.find(p => p.id === 'quality')).toBeDefined();
      expect(params?.find(p => p.id === 'format')).toBeDefined();
      expect(params?.find(p => p.id === 'maxWidth')).toBeDefined();
      expect(params?.find(p => p.id === 'maxHeight')).toBeDefined();
    });

    it('should have correct parameters for download-file', () => {
      const metadata = node.getMetadata();
      const downloadAction = metadata.actions.find(a => a.id === 'download-file');
      const params = downloadAction?.parameters;
      
      expect(params).toBeDefined();
      expect(params?.find(p => p.id === 'filename')).toBeDefined();
      expect(params?.find(p => p.id === 'autoDownload')).toBeDefined();
      expect(params?.find(p => p.id === 'showPreview')).toBeDefined();
      expect(params?.find(p => p.id === 'compression')).toBeDefined();
    });
  });

  describe('Port Configurations', () => {
    it('should have correct port configuration for input mode', () => {
      const metadata = node.getMetadata();
      const inputPorts = metadata.portConfigurations.input;
      
      expect(inputPorts.inputs).toHaveLength(0); // No inputs required for file upload
      expect(inputPorts.outputs).toContainEqual(
        expect.objectContaining({ id: 'files', type: 'array' })
      );
      expect(inputPorts.outputs).toContainEqual(
        expect.objectContaining({ id: 'metadata', type: 'object' })
      );
    });

    it('should have correct port configuration for output mode', () => {
      const metadata = node.getMetadata();
      const outputPorts = metadata.portConfigurations.output;
      
      expect(outputPorts.inputs).toContainEqual(
        expect.objectContaining({ id: 'data', type: 'buffer', required: true })
      );
      expect(outputPorts.inputs).toContainEqual(
        expect.objectContaining({ id: 'config', type: 'object', required: true })
      );
      expect(outputPorts.outputs).toContainEqual(
        expect.objectContaining({ id: 'result', type: 'object' })
      );
    });

    it('should have correct port configuration for transform mode', () => {
      const metadata = node.getMetadata();
      const transformPorts = metadata.portConfigurations.transform;
      
      expect(transformPorts.inputs).toContainEqual(
        expect.objectContaining({ id: 'file', type: 'buffer', required: true })
      );
      expect(transformPorts.outputs).toContainEqual(
        expect.objectContaining({ id: 'result', type: 'object' })
      );
      expect(transformPorts.outputs).toContainEqual(
        expect.objectContaining({ id: 'file', type: 'buffer' })
      );
    });
  });

  describe('Configuration', () => {
    it('should require user interaction', () => {
      const metadata = node.getMetadata();
      expect(metadata.requiresUserInteraction).toBe(true);
    });

    it('should support multiple modes', () => {
      const metadata = node.getMetadata();
      expect(metadata.supportedModes).toContain('input');
      expect(metadata.supportedModes).toContain('output');
      expect(metadata.supportedModes).toContain('transform');
    });

    it('should have default mode as input', () => {
      const metadata = node.getMetadata();
      expect(metadata.defaultMode).toBe('input');
    });
  });
});