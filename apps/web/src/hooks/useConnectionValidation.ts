import { useMemo } from 'react';
import type { Node } from '@xyflow/react';
import type { NodeMetadata, DynamicNodeMetadata } from '@workflow-app/node-core';

interface ConnectionValidation {
  isValidConnection: (
    sourceNode: Node,
    sourceHandle: string | null,
    targetNode: Node,
    targetHandle: string | null
  ) => { valid: boolean; reason?: string };
  
  getCompatiblePorts: (
    sourceNode: Node,
    sourceHandle: string | null,
    nodes: Node[]
  ) => Map<string, string[]>; // nodeId -> compatible handle IDs
}

export const useConnectionValidation = (): ConnectionValidation => {
  const isValidConnection = useMemo(() => {
    return (
      sourceNode: Node,
      sourceHandle: string | null,
      targetNode: Node,
      targetHandle: string | null
    ): { valid: boolean; reason?: string } => {
      // Self-connection check
      if (sourceNode.id === targetNode.id) {
        return { valid: false, reason: 'Cannot connect a node to itself' };
      }

      // Check for standardized handles
      // All nodes must connect from 'output' to 'input' only
      if (sourceHandle !== 'output') {
        return { valid: false, reason: 'Connection must originate from output handler' };
      }
      
      if (targetHandle !== 'input') {
        return { valid: false, reason: 'Connection must target input handler' };
      }

      // Get metadata
      const sourceMetadata = sourceNode.data?.metadata as NodeMetadata | DynamicNodeMetadata | undefined;
      const targetMetadata = targetNode.data?.metadata as NodeMetadata | DynamicNodeMetadata | undefined;

      if (!sourceMetadata || !targetMetadata) {
        return { valid: true }; // Allow if no metadata
      }

      // Get current modes (for dynamic nodes)
      const sourceMode = sourceNode.data?.mode || ('defaultMode' in sourceMetadata ? sourceMetadata.defaultMode : undefined);
      const targetMode = targetNode.data?.mode || ('defaultMode' in targetMetadata ? targetMetadata.defaultMode : undefined);

      // Check handler behavior for the current mode
      const sourceHandlerBehavior = (sourceMode && typeof sourceMode === 'string' && sourceMetadata.handlerBehavior && sourceMode in sourceMetadata.handlerBehavior
        ? sourceMetadata.handlerBehavior[sourceMode as keyof typeof sourceMetadata.handlerBehavior]
        : undefined) || { output: { active: true, dataType: 'any' } };
      const targetHandlerBehavior = (targetMode && typeof targetMode === 'string' && targetMetadata.handlerBehavior && targetMode in targetMetadata.handlerBehavior
        ? targetMetadata.handlerBehavior[targetMode as keyof typeof targetMetadata.handlerBehavior]
        : undefined) || { input: { active: true, dataType: 'any' } };

      // Check if output is active on source
      if (!sourceHandlerBehavior.output?.active) {
        return { valid: false, reason: 'Source node output is not active in current mode' };
      }

      // Check if input is active on target
      if (!targetHandlerBehavior.input?.active) {
        return { valid: false, reason: 'Target node input is not active in current mode' };
      }

      // Check type compatibility
      const sourceType = sourceHandlerBehavior.output?.dataType || 'any';
      const targetType = targetHandlerBehavior.input?.dataType || 'any';

      const isCompatible = 
        sourceType === targetType || 
        sourceType === 'any' || 
        targetType === 'any';

      if (!isCompatible) {
        return {
          valid: false,
          reason: `Incompatible types: ${sourceType} → ${targetType}`
        };
      }

      return { valid: true };
    };
  }, []);

  const getCompatiblePorts = useMemo(() => {
    return (
      sourceNode: Node,
      sourceHandle: string | null,
      nodes: Node[]
    ): Map<string, string[]> => {
      const compatiblePorts = new Map<string, string[]>();

      // With standardized handlers, the source must be 'output'
      if (sourceHandle !== 'output') return compatiblePorts;

      // Get source metadata
      const sourceMetadata = sourceNode.data?.metadata as NodeMetadata | DynamicNodeMetadata | undefined;
      if (!sourceMetadata) return compatiblePorts;

      const sourceMode = sourceNode.data?.mode || ('defaultMode' in sourceMetadata ? sourceMetadata.defaultMode : undefined);
      
      const sourceHandlerBehavior = (sourceMode && typeof sourceMode === 'string' && sourceMetadata.handlerBehavior && sourceMode in sourceMetadata.handlerBehavior
        ? sourceMetadata.handlerBehavior[sourceMode as keyof typeof sourceMetadata.handlerBehavior]
        : undefined) || { output: { active: true, dataType: 'any' } };

      // Check if source output is active
      if (!sourceHandlerBehavior.output?.active) return compatiblePorts;

      const sourceType = sourceHandlerBehavior.output?.dataType || 'any';

      // Check compatibility with all other nodes
      nodes.forEach((targetNode) => {
        if (targetNode.id === sourceNode.id) return; // Skip self

        const targetMetadata = targetNode.data?.metadata as NodeMetadata | DynamicNodeMetadata | undefined;
        if (!targetMetadata) {
          // If no metadata, assume compatible with standard input handler
          compatiblePorts.set(targetNode.id, ['input']);
          return;
        }

        const targetMode = targetNode.data?.mode || ('defaultMode' in targetMetadata ? targetMetadata.defaultMode : undefined);
        
        const targetHandlerBehavior = (targetMode && typeof targetMode === 'string' && targetMetadata.handlerBehavior && targetMode in targetMetadata.handlerBehavior
          ? targetMetadata.handlerBehavior[targetMode as keyof typeof targetMetadata.handlerBehavior]
          : undefined) || { input: { active: true, dataType: 'any' } };

        // Check if target input is active
        if (!targetHandlerBehavior.input?.active) return;

        const targetType = targetHandlerBehavior.input?.dataType || 'any';

        // Check type compatibility
        const isCompatible = 
          sourceType === targetType || 
          sourceType === 'any' || 
          targetType === 'any';

        if (isCompatible) {
          // With standardized handlers, all compatible nodes accept connections on 'input'
          compatiblePorts.set(targetNode.id, ['input']);
        }
      });

      return compatiblePorts;
    };
  }, []);

  return {
    isValidConnection,
    getCompatiblePorts
  };
};