import { describe, it, expect } from 'vitest';
import { OpenAINode } from '../src/openai-node';

describe('OpenAINode', () => {
  it('should initialize with correct metadata', () => {
    const node = new OpenAINode();
    const metadata = node.getMetadata();
    
    expect(metadata.id).toBe('openai');
    expect(metadata.name).toBe('OpenAI');
    expect(metadata.category).toBe('ai');
    expect(metadata.supportedModes).toContain('input');
    expect(metadata.supportedModes).toContain('output');
    expect(metadata.supportedModes).toContain('transform');
  });
});