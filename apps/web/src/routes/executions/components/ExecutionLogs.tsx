import { useEffect, useRef, useState } from 'react';
import { 
  Card, 
  CardBody, 
  CardHeader, 
  Chip, 
  Input,
  Button,
  Select,
  SelectItem,
  Spinner,
} from '@heroui/react';
import { 
  Search, 
  Download, 
  Trash2, 
  Filter,
  Terminal,
  AlertCircle,
  Info,
  AlertTriangle,
  XCircle,
} from 'lucide-react';
import { format } from 'date-fns';
import type { components } from '../../../lib/api-client/types';

type LogEntry = components['schemas']['V1.LogEntry'];

interface ExecutionLogsProps {
  logs: LogEntry[];
  isLoading?: boolean;
  autoScroll?: boolean;
}

type LogLevel = 'info' | 'warn' | 'error' | 'debug';

const logLevelConfig: Record<LogLevel, { color: any; icon: any; bgColor: string }> = {
  'info': { 
    color: 'primary', 
    icon: Info,
    bgColor: 'bg-blue-50 dark:bg-blue-950'
  },
  'warn': { 
    color: 'warning', 
    icon: AlertTriangle,
    bgColor: 'bg-yellow-50 dark:bg-yellow-950'
  },
  'error': { 
    color: 'danger', 
    icon: XCircle,
    bgColor: 'bg-red-50 dark:bg-red-950'
  },
  'debug': { 
    color: 'default', 
    icon: Terminal,
    bgColor: 'bg-gray-50 dark:bg-gray-950'
  },
};

export function ExecutionLogs({
  logs,
  isLoading = false,
  autoScroll = true,
}: ExecutionLogsProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<LogLevel | 'all'>('all');
  const logsEndRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isAutoScrollEnabled, setIsAutoScrollEnabled] = useState(autoScroll);

  // Auto-scroll to bottom when new logs arrive
  useEffect(() => {
    if (isAutoScrollEnabled && logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, isAutoScrollEnabled]);

  // Detect manual scroll to disable auto-scroll
  const handleScroll = () => {
    if (containerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
      const isAtBottom = scrollHeight - scrollTop - clientHeight < 50;
      setIsAutoScrollEnabled(isAtBottom);
    }
  };

  // Filter logs based on search and level
  const filteredLogs = logs.filter(log => {
    const matchesSearch = !searchQuery || 
      log.message.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.nodeId?.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesLevel = levelFilter === 'all' || log.level === levelFilter;
    
    return matchesSearch && matchesLevel;
  });

  const downloadLogs = () => {
    const logContent = filteredLogs.map(log => 
      `[${format(new Date(log.timestamp), 'yyyy-MM-dd HH:mm:ss.SSS')}] [${log.level.toUpperCase()}] ${log.nodeId ? `[${log.nodeId}] ` : ''}${log.message}`
    ).join('\n');
    
    const blob = new Blob([logContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `execution-logs-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const clearSearch = () => {
    setSearchQuery('');
    setLevelFilter('all');
  };

  if (isLoading && logs.length === 0) {
    return (
      <Card>
        <CardBody>
          <div className="flex justify-center items-center h-64">
            <Spinner size="lg" label="Loading logs..." />
          </div>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col sm:flex-row gap-4 w-full">
          <div className="flex items-center gap-2 flex-1">
            <Terminal className="w-5 h-5" />
            <h3 className="text-lg font-semibold">Execution Logs</h3>
            {filteredLogs.length !== logs.length && (
              <Chip size="sm" variant="flat">
                {filteredLogs.length}/{logs.length}
              </Chip>
            )}
          </div>
          <div className="flex gap-2">
            <Input
              size="sm"
              placeholder="Search logs..."
              value={searchQuery}
              onValueChange={setSearchQuery}
              startContent={<Search className="w-4 h-4" />}
              className="w-48"
            />
            <Select
              size="sm"
              selectedKeys={[levelFilter]}
              onSelectionChange={(keys) => setLevelFilter(Array.from(keys)[0] as LogLevel | 'all')}
              className="w-32"
              startContent={<Filter className="w-4 h-4" />}
            >
              <SelectItem key="all">All Levels</SelectItem>
              <SelectItem key="info">Info</SelectItem>
              <SelectItem key="warn">Warning</SelectItem>
              <SelectItem key="error">Error</SelectItem>
              <SelectItem key="debug">Debug</SelectItem>
            </Select>
            {(searchQuery || levelFilter !== 'all') && (
              <Button
                size="sm"
                variant="light"
                onPress={clearSearch}
                isIconOnly
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            )}
            <Button
              size="sm"
              variant="light"
              onPress={downloadLogs}
              isIconOnly
            >
              <Download className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardBody className="p-0">
        <div 
          ref={containerRef}
          onScroll={handleScroll}
          className="max-h-96 overflow-y-auto font-mono text-sm"
        >
          {filteredLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 text-gray-500">
              <AlertCircle className="w-8 h-8 mb-2" />
              <p>No logs to display</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-200 dark:divide-gray-700">
              {filteredLogs.map((log, index) => {
                const levelInfo = logLevelConfig[log.level as LogLevel] || logLevelConfig.info;
                const LevelIcon = levelInfo.icon;
                
                return (
                  <div
                    key={`${log.timestamp}-${index}`}
                    className={`px-4 py-2 hover:bg-gray-50 dark:hover:bg-gray-800 ${levelInfo.bgColor}`}
                  >
                    <div className="flex items-start gap-2">
                      <LevelIcon className={`w-4 h-4 mt-0.5 flex-shrink-0 text-${levelInfo.color}-500`} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs text-gray-500">
                            {format(new Date(log.timestamp), 'HH:mm:ss.SSS')}
                          </span>
                          {log.nodeId && (
                            <Chip size="sm" variant="flat" className="h-5">
                              {log.nodeId}
                            </Chip>
                          )}
                          <Chip 
                            size="sm" 
                            color={levelInfo.color}
                            variant="flat"
                            className="h-5"
                          >
                            {log.level}
                          </Chip>
                        </div>
                        <div className="break-words whitespace-pre-wrap text-sm">
                          {log.message}
                        </div>
                        {log.metadata && (
                          <details className="mt-1">
                            <summary className="text-xs text-gray-500 cursor-pointer hover:text-gray-700">
                              Metadata
                            </summary>
                            <pre className="mt-1 p-2 bg-gray-100 dark:bg-gray-900 rounded text-xs overflow-x-auto">
                              {JSON.stringify(log.metadata, null, 2)}
                            </pre>
                          </details>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div ref={logsEndRef} />
        </div>
        {!isAutoScrollEnabled && (
          <div className="p-2 text-center border-t border-gray-200 dark:border-gray-700">
            <Button
              size="sm"
              variant="flat"
              onPress={() => {
                setIsAutoScrollEnabled(true);
                logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              Resume Auto-scroll
            </Button>
          </div>
        )}
      </CardBody>
    </Card>
  );
}