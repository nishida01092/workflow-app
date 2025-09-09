import { useState } from 'react';
import {
  Card,
  CardBody,
  CardHeader,
  Button,
  Chip,
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Input,
  useDisclosure,
} from '@heroui/react';
import {
  Image,
  FileText,
  Zap,
  Layers,
  GitBranch,
  Shuffle,
  Search,
  Clock,
  Star,
  ChevronRight,
  Grid,
  Cpu,
} from 'lucide-react';

export interface WorkflowTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  estimatedTime: number;
  popularity: number;
  icon: React.ReactNode;
  nodes: any[];
  edges: any[];
  tags: string[];
}

const templates: WorkflowTemplate[] = [
  {
    id: 'image-resize',
    name: 'Image Processing Pipeline',
    description: 'Process images with Cloudinary for responsive web delivery',
    category: 'basic',
    difficulty: 'beginner',
    estimatedTime: 5,
    popularity: 1250,
    icon: <Image size={24} />,
    tags: ['cloudinary', 'responsive', 'web'],
    nodes: [
      {
        id: 'webhook-1',
        type: 'webhook',
        position: { x: 100, y: 100 },
        config: { url: '/webhook/images', method: 'POST' },
      },
      {
        id: 'cloudinary-1',
        type: 'cloudinary',
        position: { x: 300, y: 100 },
        config: { transformation: 'resize', width: 1920, height: 1080, quality: 80 },
      },
      {
        id: 'output-1',
        type: 'google-drive',
        position: { x: 500, y: 100 },
        config: { folderId: 'processed-images', destination: 'folder' },
      },
    ],
    edges: [
      { id: 'e1', source: 'webhook-1', target: 'cloudinary-1' },
      { id: 'e2', source: 'cloudinary-1', target: 'output-1' },
    ],
  },
  {
    id: 'format-conversion',
    name: 'Format Optimization',
    description: 'Optimize images with Cloudinary (WebP, AVIF, etc.)',
    category: 'basic',
    difficulty: 'beginner',
    estimatedTime: 3,
    popularity: 890,
    icon: <FileText size={24} />,
    tags: ['format', 'optimization', 'webp'],
    nodes: [
      {
        id: 'drive-1',
        type: 'google-drive',
        position: { x: 100, y: 100 },
        config: { folderId: 'input-folder', fileSource: 'folder' },
      },
      {
        id: 'cloudinary-1',
        type: 'cloudinary',
        position: { x: 300, y: 100 },
        config: { transformation: 'optimize', format: 'webp', quality: 85 },
      },
      {
        id: 'output-1',
        type: 'google-drive',
        position: { x: 500, y: 100 },
        config: { destination: 'folder', folderId: 'output-folder', overwrite: false },
      },
    ],
    edges: [
      { id: 'e1', source: 'drive-1', target: 'cloudinary-1' },
      { id: 'e2', source: 'cloudinary-1', target: 'output-1' },
    ],
  },
  {
    id: 'ai-processing',
    name: 'AI Image Analysis',
    description: 'Analyze images with OpenAI Vision and send results to Slack',
    category: 'advanced',
    difficulty: 'intermediate',
    estimatedTime: 15,
    popularity: 567,
    icon: <Layers size={24} />,
    tags: ['ai', 'vision', 'analysis'],
    nodes: [
      {
        id: 'google-1',
        type: 'google-drive',
        position: { x: 100, y: 200 },
        config: { fileSource: 'folder', folderId: 'input-images' },
      },
      {
        id: 'openai-1',
        type: 'openai',
        position: { x: 300, y: 200 },
        config: { model: 'gpt-4-vision-preview', prompt: 'Describe this image in detail' },
      },
      {
        id: 'slack-1',
        type: 'slack',
        position: { x: 500, y: 200 },
        config: { channel: '#image-analysis', username: 'AI Bot' },
      },
    ],
    edges: [
      { id: 'e1', source: 'google-1', target: 'openai-1' },
      { id: 'e2', source: 'openai-1', target: 'slack-1' },
    ],
  },
  {
    id: 'multi-destination',
    name: 'Multi-Destination Upload',
    description: 'Process and upload images to multiple destinations',
    category: 'advanced',
    difficulty: 'intermediate',
    estimatedTime: 10,
    popularity: 432,
    icon: <GitBranch size={24} />,
    tags: ['multi-destination', 'upload', 'distribution'],
    nodes: [
      {
        id: 'webhook-1',
        type: 'webhook',
        position: { x: 100, y: 200 },
        config: { url: '/webhook/upload', method: 'POST' },
      },
      {
        id: 'cloudinary-1',
        type: 'cloudinary',
        position: { x: 250, y: 200 },
        config: { transformation: 'optimize', quality: 90 },
      },
      {
        id: 'google-1',
        type: 'google-drive',
        position: { x: 400, y: 100 },
        config: { destination: 'folder', folderId: 'processed' },
      },
      {
        id: 'slack-1',
        type: 'slack',
        position: { x: 400, y: 300 },
        config: { channel: '#notifications', username: 'Upload Bot' },
      },
    ],
    edges: [
      { id: 'e1', source: 'webhook-1', target: 'cloudinary-1' },
      { id: 'e2', source: 'cloudinary-1', target: 'google-1' },
      { id: 'e3', source: 'cloudinary-1', target: 'slack-1' },
    ],
  },
  {
    id: 'ecommerce',
    name: 'E-Commerce Product Images',
    description: 'Complete pipeline for e-commerce product image processing',
    category: 'industry',
    difficulty: 'advanced',
    estimatedTime: 20,
    popularity: 789,
    icon: <Zap size={24} />,
    tags: ['ecommerce', 'product', 'optimization'],
    nodes: [],
    edges: [],
  },
  {
    id: 'social-media',
    name: 'Social Media Optimizer',
    description: 'Optimize images for various social media platforms',
    category: 'industry',
    difficulty: 'intermediate',
    estimatedTime: 12,
    popularity: 654,
    icon: <Shuffle size={24} />,
    tags: ['social', 'media', 'optimization'],
    nodes: [],
    edges: [],
  },
];

interface TemplateGalleryProps {
  onSelectTemplate: (template: WorkflowTemplate) => void;
  selectedTemplateId?: string;
}

export default function TemplateGallery({
  onSelectTemplate,
  selectedTemplateId,
}: TemplateGalleryProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('all');
  const { isOpen, onOpen, onOpenChange } = useDisclosure();
  const [previewTemplate, setPreviewTemplate] = useState<WorkflowTemplate | null>(null);

  const categories = [
    { id: 'all', name: 'All Templates', icon: <Grid size={16} /> },
    { id: 'basic', name: 'Basic', icon: <Image size={16} /> },
    { id: 'advanced', name: 'Advanced', icon: <Cpu size={16} /> },
    { id: 'industry', name: 'Industry', icon: <Zap size={16} /> },
  ];

  const filteredTemplates = templates.filter((template) => {
    const matchesSearch =
      !searchQuery ||
      template.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      template.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      template.tags.some((tag) => tag.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesCategory = selectedCategory === 'all' || template.category === selectedCategory;

    const matchesDifficulty =
      selectedDifficulty === 'all' || template.difficulty === selectedDifficulty;

    return matchesSearch && matchesCategory && matchesDifficulty;
  });

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'beginner':
        return 'success';
      case 'intermediate':
        return 'warning';
      case 'advanced':
        return 'danger';
      default:
        return 'default';
    }
  };

  const handlePreview = (template: WorkflowTemplate) => {
    setPreviewTemplate(template);
    onOpen();
  };

  const handleSelectTemplate = (template: WorkflowTemplate) => {
    onSelectTemplate(template);
    onOpenChange();
  };

  return (
    <div className="space-y-6">
      {/* Search and Filters */}
      <div className="space-y-4">
        <Input
          placeholder="Search templates..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          startContent={<Search size={20} />}
          size="lg"
          className="max-w-md"
        />

        {/* Category Tabs */}
        <div className="flex gap-2 flex-wrap">
          {categories.map((category) => (
            <Button
              key={category.id}
              size="sm"
              variant={selectedCategory === category.id ? 'solid' : 'flat'}
              color={selectedCategory === category.id ? 'primary' : 'default'}
              onPress={() => setSelectedCategory(category.id)}
              startContent={category.icon}
            >
              {category.name}
            </Button>
          ))}
        </div>

        {/* Difficulty Filter */}
        <div className="flex gap-2">
          <span className="text-sm text-default-500 self-center">Difficulty:</span>
          {['all', 'beginner', 'intermediate', 'advanced'].map((level) => (
            <Chip
              key={level}
              variant={selectedDifficulty === level ? 'solid' : 'flat'}
              color={level === 'all' ? 'default' : getDifficultyColor(level)}
              className="cursor-pointer"
              onClick={() => setSelectedDifficulty(level)}
            >
              {level.charAt(0).toUpperCase() + level.slice(1)}
            </Chip>
          ))}
        </div>
      </div>

      {/* Template Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredTemplates.map((template) => (
          <Card
            key={template.id}
            className={`hover:shadow-lg transition-all cursor-pointer ${
              selectedTemplateId === template.id ? 'ring-2 ring-primary' : ''
            }`}
            isPressable
            onPress={() => handlePreview(template)}
          >
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between w-full">
                <div className="flex gap-3">
                  <div className="p-2 bg-primary-50 rounded-lg">{template.icon}</div>
                  <div className="flex-1">
                    <h3 className="font-semibold">{template.name}</h3>
                    <div className="flex items-center gap-2 mt-1">
                      <Chip
                        size="sm"
                        color={getDifficultyColor(template.difficulty)}
                        variant="flat"
                      >
                        {template.difficulty}
                      </Chip>
                      <div className="flex items-center gap-1 text-xs text-default-500">
                        <Clock size={12} />
                        <span>{template.estimatedTime} min</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 text-warning">
                  <Star size={14} fill="currentColor" />
                  <span className="text-xs">{template.popularity}</span>
                </div>
              </div>
            </CardHeader>
            <CardBody className="pt-0">
              <p className="text-sm text-default-600 mb-3">{template.description}</p>
              <div className="flex flex-wrap gap-1">
                {template.tags.map((tag) => (
                  <Chip key={tag} size="sm" variant="flat">
                    {tag}
                  </Chip>
                ))}
              </div>
              <div className="mt-3 pt-3 border-t border-default-200">
                <Button
                  size="sm"
                  color="primary"
                  variant="flat"
                  className="w-full"
                  endContent={<ChevronRight size={16} />}
                  onPress={() => {
                    onSelectTemplate(template);
                  }}
                >
                  Use Template
                </Button>
              </div>
            </CardBody>
          </Card>
        ))}
      </div>

      {/* Preview Modal */}
      <Modal isOpen={isOpen} onOpenChange={onOpenChange} size="2xl" scrollBehavior="inside">
        <ModalContent>
          {(onClose) => (
            <>
              <ModalHeader>
                <div className="flex items-center gap-3">
                  {previewTemplate?.icon}
                  <div>
                    <h2 className="text-xl font-semibold">{previewTemplate?.name}</h2>
                    <p className="text-sm text-default-500 font-normal">Template Preview</p>
                  </div>
                </div>
              </ModalHeader>
              <ModalBody>
                {previewTemplate && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-semibold mb-2">Description</h3>
                      <p className="text-default-600">{previewTemplate.description}</p>
                    </div>

                    <div className="flex gap-4">
                      <div className="flex-1">
                        <h4 className="text-sm font-semibold mb-1">Difficulty</h4>
                        <Chip color={getDifficultyColor(previewTemplate.difficulty)} variant="flat">
                          {previewTemplate.difficulty}
                        </Chip>
                      </div>
                      <div className="flex-1">
                        <h4 className="text-sm font-semibold mb-1">Estimated Time</h4>
                        <p className="text-default-600">{previewTemplate.estimatedTime} minutes</p>
                      </div>
                      <div className="flex-1">
                        <h4 className="text-sm font-semibold mb-1">Popularity</h4>
                        <div className="flex items-center gap-1 text-warning">
                          <Star size={16} fill="currentColor" />
                          <span>{previewTemplate.popularity} uses</span>
                        </div>
                      </div>
                    </div>

                    <div>
                      <h3 className="font-semibold mb-2">Workflow Structure</h3>
                      <div className="bg-default-100 rounded-lg p-4">
                        <div className="flex items-center gap-2 text-sm">
                          <span className="font-medium">Nodes:</span>
                          <span>{previewTemplate.nodes.length}</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm mt-1">
                          <span className="font-medium">Connections:</span>
                          <span>{previewTemplate.edges.length}</span>
                        </div>
                      </div>
                    </div>

                    <div>
                      <h3 className="font-semibold mb-2">Tags</h3>
                      <div className="flex flex-wrap gap-2">
                        {previewTemplate.tags.map((tag) => (
                          <Chip key={tag} variant="flat">
                            {tag}
                          </Chip>
                        ))}
                      </div>
                    </div>

                    <div className="bg-primary-50 border border-primary-200 rounded-lg p-4">
                      <p className="text-sm text-primary-700">
                        This template will create a pre-configured workflow with{' '}
                        {previewTemplate.nodes.length} nodes. You can customize it after creation.
                      </p>
                    </div>
                  </div>
                )}
              </ModalBody>
              <ModalFooter>
                <Button color="danger" variant="light" onPress={onClose}>
                  Cancel
                </Button>
                <Button
                  color="primary"
                  onPress={() => previewTemplate && handleSelectTemplate(previewTemplate)}
                >
                  Use This Template
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>
    </div>
  );
}
