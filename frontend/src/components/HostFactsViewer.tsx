import { useState } from 'react';
import { ChevronRight, ChevronDown, Search, Copy, Check } from 'lucide-react';
import { Input, Button } from '@/components/ui';

interface HostFactsViewerProps {
  facts: Record<string, unknown>;
  maxHeight?: string;
}

interface TreeNodeProps {
  name: string;
  value: unknown;
  depth?: number;
  searchTerm?: string;
}

function TreeNode({ name, value, depth = 0, searchTerm = '' }: TreeNodeProps) {
  const [isExpanded, setIsExpanded] = useState(depth < 2);
  const [copied, setCopied] = useState(false);

  const isObject = value !== null && typeof value === 'object';
  const isArray = Array.isArray(value);
  const hasChildren = isObject && Object.keys(value as object).length > 0;

  const matchesSearch = searchTerm
    ? name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (typeof value === 'string' && value.toLowerCase().includes(searchTerm.toLowerCase()))
    : true;

  const handleCopy = async () => {
    const textToCopy = typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value);
    await navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const renderValue = () => {
    if (value === null) return <span className="text-orange-600">null</span>;
    if (value === undefined) return <span className="text-gray-400">undefined</span>;
    if (typeof value === 'boolean') return <span className="text-purple-600">{value.toString()}</span>;
    if (typeof value === 'number') return <span className="text-blue-600">{value}</span>;
    if (typeof value === 'string') {
      if (value.length > 100) {
        return <span className="text-green-600">"{value.substring(0, 100)}..."</span>;
      }
      return <span className="text-green-600">"{value}"</span>;
    }
    if (isArray) return <span className="text-gray-500">[{(value as unknown[]).length}]</span>;
    if (isObject) return <span className="text-gray-500">{'{...}'}</span>;
    return String(value);
  };

  if (!matchesSearch && !hasChildren) return null;

  return (
    <div className="font-mono text-sm">
      <div
        className={`flex items-center py-0.5 hover:bg-muted/50 rounded group ${
          depth > 0 ? 'ml-4' : ''
        }`}
      >
        {hasChildren ? (
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-0.5 hover:bg-muted rounded mr-1"
          >
            {isExpanded ? (
              <ChevronDown className="h-3 w-3 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-3 w-3 text-muted-foreground" />
            )}
          </button>
        ) : (
          <span className="w-4 mr-1" />
        )}
        <span className="text-rose-600 mr-1">{name}</span>
        <span className="text-gray-400 mr-1">:</span>
        {!hasChildren && renderValue()}
        {hasChildren && !isExpanded && (
          <span className="text-gray-500 ml-1">
            {isArray ? `[${(value as unknown[]).length}]` : '{...}'}
          </span>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="h-5 w-5 ml-auto opacity-0 group-hover:opacity-100"
          onClick={handleCopy}
        >
          {copied ? (
            <Check className="h-3 w-3 text-green-600" />
          ) : (
            <Copy className="h-3 w-3" />
          )}
        </Button>
      </div>
      {hasChildren && isExpanded && (
        <div className="border-l border-border ml-2">
          {Object.entries(value as object).map(([key, val]) => (
            <TreeNode
              key={key}
              name={isArray ? `[${key}]` : key}
              value={val}
              depth={depth + 1}
              searchTerm={searchTerm}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function HostFactsViewer({ facts, maxHeight = '500px' }: HostFactsViewerProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [copied, setCopied] = useState(false);

  const handleCopyAll = async () => {
    await navigator.clipboard.writeText(JSON.stringify(facts, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const filteredFacts = searchTerm
    ? Object.entries(facts).filter(([key, value]) => {
        const keyMatch = key.toLowerCase().includes(searchTerm.toLowerCase());
        const valueMatch =
          typeof value === 'string' && value.toLowerCase().includes(searchTerm.toLowerCase());
        return keyMatch || valueMatch;
      })
    : Object.entries(facts);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search facts..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-8"
          />
        </div>
        <Button variant="outline" size="sm" onClick={handleCopyAll}>
          {copied ? <Check className="h-4 w-4 mr-2 text-green-600" /> : <Copy className="h-4 w-4 mr-2" />}
          Copy All
        </Button>
      </div>

      <div className="border rounded-lg p-3 overflow-auto" style={{ maxHeight }}>
        {filteredFacts.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            {searchTerm ? 'No matching facts found' : 'No facts available'}
          </div>
        ) : (
          <div className="space-y-0.5">
            {filteredFacts.map(([key, value]) => (
              <TreeNode key={key} name={key} value={value} searchTerm={searchTerm} />
            ))}
          </div>
        )}
      </div>

      <div className="text-xs text-muted-foreground">
        {Object.keys(facts).length} top-level facts
      </div>
    </div>
  );
}
