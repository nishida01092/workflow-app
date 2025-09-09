import { describe, it, expect } from 'vitest';
import { GoogleDriveUploadNode } from '../src/google-drive-upload-node';

describe('GoogleDriveUploadNode', () => {
  it('should initialize with correct metadata', () => {
    const node = new GoogleDriveUploadNode();
    const metadata = node.getMetadata();
    
    expect(metadata.id).toBe('google-drive-upload');
    expect(metadata.name).toBe('Google Drive Upload');
    expect(metadata.category).toBe('storage');
  });
});