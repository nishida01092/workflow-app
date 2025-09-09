import { Modal, ModalContent, ModalHeader, ModalBody, ModalFooter, Button, Accordion, AccordionItem } from '@heroui/react';
import { Info } from 'lucide-react';
import type { Node } from '@xyflow/react';
import type { DynamicNodeMetadata, NodePort } from '@workflow-app/node-core';

interface ConnectionRulesPanelProps {
  selectedNode: Node | null;
  isOpen: boolean;
  onClose: () => void;
}

const getDataTypeIcon = (type: string) => {
  switch (type) {
    case 'image': return '🖼️';
    case 'text': return '📝';
    case 'number': return '🔢';
    case 'boolean': return '☑️';
    case 'json': return '📊';
    case 'any': return '✨';
    default: return '📦';
  }
};

const getDataTypeColor = (type: string) => {
  switch (type) {
    case 'image': return '#4285F4';
    case 'text': return '#34A853';
    case 'number': return '#EA4335';
    case 'boolean': return '#FBBC04';
    case 'json': return '#9C27B0';
    case 'any': return '#607D8B';
    default: return '#9E9E9E';
  }
};

export const ConnectionRulesPanel = ({ selectedNode, isOpen, onClose }: ConnectionRulesPanelProps) => {

  const metadata = selectedNode?.data?.metadata as DynamicNodeMetadata | undefined;
  const modeValue = selectedNode?.data?.mode || metadata?.defaultMode;
  const mode = typeof modeValue === 'string' ? modeValue : undefined;
  const ports = mode && metadata?.portConfigurations && mode in metadata.portConfigurations 
    ? metadata.portConfigurations[mode as keyof typeof metadata.portConfigurations] 
    : undefined;

  return (
    <Modal 
      isOpen={isOpen} 
      onClose={onClose}
      size="3xl"
      scrollBehavior="inside"
      backdrop="blur"
      classNames={{
        base: "bg-white",
        backdrop: "bg-black/50 backdrop-blur-sm",
        wrapper: "z-[10000]"
      }}
    >
      <ModalContent className="bg-white">
        <ModalHeader className="flex items-center gap-2">
          <Info size={20} className="text-primary" />
          Connection Rules
        </ModalHeader>
        <ModalBody className="p-4">

          {/* General Rules */}
          <div className="mb-6">
            <h4 className="text-sm font-semibold mb-2 text-gray-700">General Rules</h4>
          <div className="space-y-2 text-xs text-gray-600">
            <div className="flex items-start gap-2">
              <span className="text-green-500">✓</span>
              <span>Connect outputs (right) to inputs (left)</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-green-500">✓</span>
              <span>Same data types can connect</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-green-500">✓</span>
              <span>"any" type accepts all connections</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-red-500">✗</span>
              <span>Cannot connect node to itself</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-red-500">✗</span>
              <span>Different types cannot connect</span>
            </div>
            </div>
          </div>

          {/* Data Types */}
          <div className="mb-6">
          <h4 className="text-sm font-semibold mb-2 text-gray-700">Data Types</h4>
          <div className="grid grid-cols-2 gap-2">
            {['image', 'text', 'number', 'boolean', 'json', 'any'].map(type => (
              <div key={type} className="flex items-center gap-2 text-xs">
                <span 
                  className="w-6 h-6 rounded flex items-center justify-center text-white text-xs"
                  style={{ backgroundColor: getDataTypeColor(type) }}
                >
                  {getDataTypeIcon(type)}
                </span>
                <span className="capitalize">{type}</span>
              </div>
            ))}
            </div>
          </div>

          {/* Port Colors */}
          <div className="mb-6">
          <h4 className="text-sm font-semibold mb-2 text-gray-700">Port Colors</h4>
          <div className="space-y-2 text-xs">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-red-500 border border-white"></div>
              <span>Required input</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-gray-500 border border-white"></div>
              <span>Optional input</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-green-500 border border-white"></div>
              <span>Output port</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-green-500 border-2 border-white shadow-lg"></div>
              <span>Compatible (connecting)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-gray-400 opacity-30 border border-white"></div>
              <span>Incompatible (connecting)</span>
            </div>
            </div>
          </div>

          {/* Selected Node Info */}
          {selectedNode && metadata && ports && (
          <Accordion variant="bordered">
            <AccordionItem
              key="selected-node"
              aria-label="Selected Node"
              title={
                <div className="flex items-center gap-2">
                  <span>{metadata.icon}</span>
                  <span className="font-semibold">{metadata.name}</span>
                </div>
              }
            >
              <div className="space-y-3 pb-2">
                {/* Inputs */}
                {ports.inputs && ports.inputs.length > 0 && (
                  <div>
                    <h5 className="text-xs font-semibold text-gray-600 mb-1">Inputs</h5>
                    <div className="space-y-1">
                      {ports.inputs.map((port: NodePort) => (
                        <div key={port.id} className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-1">
                            {port.required && <span className="text-red-500">*</span>}
                            {port.name}
                          </span>
                          <span 
                            className="px-2 py-0.5 rounded text-white"
                            style={{ 
                              backgroundColor: getDataTypeColor(port.type),
                              fontSize: '10px'
                            }}
                          >
                            {port.type}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Outputs */}
                {ports.outputs && ports.outputs.length > 0 && (
                  <div>
                    <h5 className="text-xs font-semibold text-gray-600 mb-1">Outputs</h5>
                    <div className="space-y-1">
                      {ports.outputs.map((port: NodePort) => (
                        <div key={port.id} className="flex items-center justify-between text-xs">
                          <span>{port.name}</span>
                          <span 
                            className="px-2 py-0.5 rounded text-white"
                            style={{ 
                              backgroundColor: getDataTypeColor(port.type),
                              fontSize: '10px'
                            }}
                          >
                            {port.type}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Mode */}
                {metadata.supportedModes && metadata.supportedModes.length > 1 && (
                  <div className="pt-2 border-t border-gray-200">
                    <div className="text-xs">
                      <span className="text-gray-600">Current Mode: </span>
                      <span className="font-semibold capitalize">{String(mode || 'default')}</span>
                    </div>
                  </div>
                )}
              </div>
            </AccordionItem>
          </Accordion>
          )}

          {/* Tips */}
          <div className="mt-6 p-3 bg-blue-50 rounded-lg">
            <h4 className="text-xs font-semibold text-blue-800 mb-1">💡 Tips</h4>
            <ul className="text-xs text-blue-700 space-y-1">
              <li>• Hover over ports to see details</li>
              <li>• Green highlight = compatible connection</li>
              <li>• Press "?" for interactive help</li>
              <li>• Use Cmd+K for command palette</li>
            </ul>
          </div>
        </ModalBody>
        <ModalFooter>
          <Button 
            color="default" 
            variant="flat" 
            onPress={onClose}
          >
            Close
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};