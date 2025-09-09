import { describe, it, expect } from 'vitest';
import { WebhookNode } from '../src/webhook-node';

describe('WebhookNode', () => {
  it('should initialize with correct metadata', () => {
    const node = new WebhookNode();
    const metadata = node.getMetadata();
    
    expect(metadata.id).toBe('webhook');
    expect(metadata.name).toBe('Webhook');
    expect(metadata.category).toBe('integration');
  });
});