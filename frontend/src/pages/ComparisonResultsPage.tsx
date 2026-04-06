import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { 
  ArrowLeft, 
  Download, 
  Loader2,
  FileCode,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { useComparisonStore } from '@/stores/comparisonStore';
import { ComparisonFile, ChangeType, Classification } from '@/types';
import { 
  cn, 
  getChangeTypeColor, 
  getClassificationColor,
  getImportanceColor,
  getImpactColor,
  getFileExtension,
  debounce,
} from '@/lib/utils';
import { toast } from 'sonner';

export default function ComparisonResultsPage() {
  const { id } = useParams<{ id: string }>();
  const { 
    currentComparison, 
    currentFiles, 
    currentStats, 
    fetchComparison, 
    fetchFiles,
    fetchFileDiff,
    exportReport,
    isLoading,
    isAnalyzing,
    isExporting,
    filesLoading,
    diffLoading,
    error,
    clearError,
  } = useComparisonStore();

  const [selectedFile, setSelectedFile] = useState<ComparisonFile | null>(null);
  const [fileDiff, setFileDiff] = useState<{ oldContent: string; newContent: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [changeTypeFilter, setChangeTypeFilter] = useState<ChangeType | 'all'>('all');
  const [classificationFilter, setClassificationFilter] = useState<Classification | 'all'>('all');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadComparison = useCallback(async () => {
    if (!id) return;
    await fetchComparison(id);
    await fetchFiles(id);
  }, [id, fetchComparison, fetchFiles]);

  useEffect(() => {
    loadComparison();
  }, [loadComparison]);

  useEffect(() => {
    return () => {
      clearError();
    };
  }, [clearError]);

  const debouncedSearch = useCallback(
    debounce((query: string) => {
      if (id) {
        fetchFiles(id, { search: query, changeType: changeTypeFilter === 'all' ? undefined : changeTypeFilter, classification: classificationFilter === 'all' ? undefined : classificationFilter });
      }
    }, 300),
    [id, changeTypeFilter, classificationFilter, fetchFiles]
  );

  useEffect(() => {
    debouncedSearch(searchQuery);
  }, [searchQuery, debouncedSearch]);

  useEffect(() => {
    if (selectedFile && id) {
      setFileDiff(null);
      fetchFileDiff(id, selectedFile.id)
        .then(result => setFileDiff(result.diff))
        .catch(() => {
          toast.error('Failed to load file diff');
          setSelectedFile(null);
        });
    }
  }, [selectedFile, id, fetchFileDiff]);

  const handleRefresh = async () => {
    if (!id) return;
    setIsRefreshing(true);
    try {
      await loadComparison();
      toast.success('Comparison refreshed');
    } catch {
      toast.error('Failed to refresh');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleExport = async (format: 'html' | 'text') => {
    if (!id) return;
    try {
      await exportReport(id, format);
      toast.success(`Report exported as ${format.toUpperCase()}`);
    } catch (err) {
      toast.error('Export failed');
    }
  };

  const filteredFiles = currentFiles.filter(file => {
    const matchesSearch = !searchQuery || file.filePath.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesChangeType = changeTypeFilter === 'all' || file.changeType === changeTypeFilter;
    const matchesClassification = classificationFilter === 'all' || file.classification === classificationFilter;
    return matchesSearch && matchesChangeType && matchesClassification;
  });

  const handleFilterChange = (type: 'changeType' | 'classification', value: string) => {
    if (type === 'changeType') {
      setChangeTypeFilter(value as ChangeType | 'all');
      if (id) {
        fetchFiles(id, { 
          search: searchQuery || undefined, 
          changeType: value === 'all' ? undefined : value as ChangeType,
          classification: classificationFilter === 'all' ? undefined : classificationFilter 
        });
      }
    } else {
      setClassificationFilter(value as Classification | 'all');
      if (id) {
        fetchFiles(id, { 
          search: searchQuery || undefined, 
          changeType: changeTypeFilter === 'all' ? undefined : changeTypeFilter,
          classification: value === 'all' ? undefined : value as Classification
        });
      }
    }
  };

  if (error) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center max-w-md">
          <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
          <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
          <p className="text-muted-foreground mb-4">{error}</p>
          <Button onClick={() => { clearError(); loadComparison(); }}>
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  if (isLoading && !currentComparison) {
    return (
      <div className="p-8">
        <div className="mx-auto max-w-7xl">
          <div className="flex items-center gap-4 mb-8">
            <Skeleton className="h-10 w-10" />
            <div>
              <Skeleton className="h-8 w-64 mb-2" />
              <Skeleton className="h-4 w-32" />
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-4 mb-8">
            {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-32" />)}
          </div>
        </div>
      </div>
    );
  }

  if (!currentComparison) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h2 className="text-xl font-semibold mb-2">Comparison not found</h2>
          <Link to="/dashboard" className="text-primary hover:underline">
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const statusBadges: Record<string, { color: string; label: string }> = {
    pending: { color: 'bg-gray-100 text-gray-800', label: 'Pending' },
    uploading: { color: 'bg-blue-100 text-blue-800', label: 'Uploading' },
    processing: { color: 'bg-yellow-100 text-yellow-800', label: 'Processing' },
    analyzing: { color: 'bg-purple-100 text-purple-800', label: 'Analyzing' },
    completed: { color: 'bg-green-100 text-green-800', label: 'Completed' },
    failed: { color: 'bg-red-100 text-red-800', label: 'Failed' },
  };

  const statusInfo = statusBadges[currentComparison.status] || statusBadges.pending;
  const isProcessing = ['uploading', 'processing', 'analyzing'].includes(currentComparison.status);

  return (
    <div className="h-full flex flex-col">
      <div className="border-b bg-card p-4">
        <div className="mx-auto max-w-7xl flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/dashboard">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div>
              <h1 className="text-xl font-semibold">{currentComparison.title}</h1>
              <p className="text-sm text-muted-foreground">
                {new Date(currentComparison.createdAt).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>
            <Badge className={cn(statusInfo.color, 'gap-1')}>
              {isProcessing && <Loader2 className="h-3 w-3 animate-spin" />}
              {statusInfo.label}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleRefresh}
              disabled={isRefreshing || isProcessing}
            >
              <RefreshCw className={cn("h-4 w-4 mr-2", isRefreshing && "animate-spin")} />
              Refresh
            </Button>
            {currentComparison.status === 'completed' && (
              <>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => handleExport('html')}
                  disabled={isExporting}
                >
                  {isExporting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
                  HTML
                </Button>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => handleExport('text')}
                  disabled={isExporting}
                >
                  {isExporting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
                  Text
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-hidden flex">
        <div className="w-80 border-r flex flex-col">
          <div className="p-4 border-b space-y-3">
            <Input
              placeholder="Search files..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              disabled={filesLoading}
            />
            <Select 
              value={changeTypeFilter} 
              onValueChange={(v) => handleFilterChange('changeType', v)}
              disabled={filesLoading}
            >
              <SelectTrigger>
                <SelectValue placeholder="Change type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Changes</SelectItem>
                <SelectItem value="added">Added</SelectItem>
                <SelectItem value="removed">Removed</SelectItem>
                <SelectItem value="modified">Modified</SelectItem>
              </SelectContent>
            </Select>
            <Select 
              value={classificationFilter} 
              onValueChange={(v) => handleFilterChange('classification', v)}
              disabled={filesLoading}
            >
              <SelectTrigger>
                <SelectValue placeholder="Classification" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="UI/UX">UI/UX</SelectItem>
                <SelectItem value="Functionality">Functionality</SelectItem>
                <SelectItem value="Architecture">Architecture</SelectItem>
                <SelectItem value="Config">Config</SelectItem>
                <SelectItem value="Documentation">Documentation</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex-1 overflow-auto p-2">
            {filesLoading ? (
              <div className="space-y-2 p-2">
                {[1, 2, 3, 4, 5].map(i => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : filteredFiles.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">
                No files match your filters
              </div>
            ) : (
              filteredFiles.map(file => (
                <button
                  key={file.id}
                  onClick={() => setSelectedFile(file)}
                  className={cn(
                    "w-full text-left p-3 rounded-lg mb-1 transition-colors",
                    selectedFile?.id === file.id 
                      ? "bg-primary/10 border border-primary/20" 
                      : "hover:bg-accent"
                  )}
                >
                  <div className="flex items-start gap-2">
                    <span className={cn("mt-0.5 px-1.5 py-0.5 rounded text-xs font-medium border", getChangeTypeColor(file.changeType))}>
                      {file.changeType}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{getFileExtension(file.filePath) || file.filePath.split('/').pop()}</p>
                      <p className="text-xs text-muted-foreground truncate">{file.filePath}</p>
                      <div className="flex items-center gap-1 mt-1 flex-wrap">
                        <span className={cn("text-xs px-1.5 py-0.5 rounded border", getClassificationColor(file.classification))}>
                          {file.classification}
                        </span>
                        {file.isImportant && (
                          <span className="text-xs px-1.5 py-0.5 rounded bg-yellow-100 text-yellow-800 border border-yellow-200">
                            Important
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
          <div className="p-3 border-t bg-muted/30">
            <p className="text-xs text-muted-foreground text-center">
              {filteredFiles.length} of {currentFiles.length} files
            </p>
          </div>
        </div>

        <div className="flex-1 flex flex-col overflow-hidden">
          {selectedFile ? (
            <>
              <div className="border-b p-4 bg-card">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-semibold">{selectedFile.filePath}</h2>
                    <p className="text-sm text-muted-foreground">
                      {selectedFile.extension || 'no extension'} file
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={cn("px-2 py-1 rounded text-xs font-medium border", getChangeTypeColor(selectedFile.changeType))}>
                      {selectedFile.changeType}
                    </span>
                    <span className={cn("px-2 py-1 rounded text-xs font-medium border", getClassificationColor(selectedFile.classification))}>
                      {selectedFile.classification}
                    </span>
                  </div>
                </div>
              </div>

              {selectedFile.reason && (
                <div className="border-b p-4 bg-accent/50">
                  <h3 className="font-medium mb-1">AI Analysis</h3>
                  <p className="text-sm text-muted-foreground">{selectedFile.reason}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <span className={cn("px-2 py-1 rounded text-xs font-medium border", getImportanceColor(selectedFile.importance))}>
                      {selectedFile.importance} priority
                    </span>
                  </div>
                </div>
              )}

              <Tabs defaultValue="diff" className="flex-1 flex flex-col overflow-hidden">
                <TabsList className="mx-4 mt-4">
                  <TabsTrigger value="diff">Diff View</TabsTrigger>
                  <TabsTrigger value="new">New Version</TabsTrigger>
                  {selectedFile.changeType === 'modified' && (
                    <TabsTrigger value="old">Old Version</TabsTrigger>
                  )}
                </TabsList>
                <div className="flex-1 overflow-hidden">
                  <TabsContent value="diff" className="h-full m-0">
                    <div className="h-full overflow-auto p-4 bg-[#1e1e1e]">
                      {diffLoading ? (
                        <div className="flex items-center justify-center h-full">
                          <Loader2 className="h-8 w-8 animate-spin text-white" />
                        </div>
                      ) : fileDiff ? (
                        <DiffViewer oldContent={fileDiff.oldContent} newContent={fileDiff.newContent} />
                      ) : (
                        <div className="flex items-center justify-center h-full text-white">
                          No diff available
                        </div>
                      )}
                    </div>
                  </TabsContent>
                  <TabsContent value="new" className="h-full m-0">
                    <div className="h-full overflow-auto p-4 bg-[#1e1e1e]">
                      <pre className="text-sm text-white font-mono whitespace-pre-wrap">
                        <code>{fileDiff?.newContent || selectedFile.newContent || '(empty)'}</code>
                      </pre>
                    </div>
                  </TabsContent>
                  {selectedFile.changeType === 'modified' && (
                    <TabsContent value="old" className="h-full m-0">
                      <div className="h-full overflow-auto p-4 bg-[#1e1e1e]">
                        <pre className="text-sm text-white font-mono whitespace-pre-wrap">
                          <code>{fileDiff?.oldContent || selectedFile.oldContent || '(empty)'}</code>
                        </pre>
                      </div>
                    </TabsContent>
                  )}
                </div>
              </Tabs>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <FileCode className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium">Select a file</h3>
                <p className="text-muted-foreground">Choose a file from the list to view its changes</p>
              </div>
            </div>
          )}
        </div>

        <div className="w-80 border-l flex flex-col overflow-hidden">
          <div className="p-4 border-b">
            <h3 className="font-semibold">Summary</h3>
          </div>
          <div className="flex-1 overflow-auto p-4">
            {currentComparison.simpleSummary && (
              <div className="mb-6">
                <h4 className="text-sm font-medium mb-2">Simple Summary</h4>
                <p className="text-sm text-muted-foreground">{currentComparison.simpleSummary}</p>
              </div>
            )}
            
            {currentComparison.technicalSummary && (
              <div className="mb-6">
                <h4 className="text-sm font-medium mb-2">Technical Summary</h4>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                  {currentComparison.technicalSummary}
                </p>
              </div>
            )}

            {currentComparison.overallImpact && (
              <div className="mb-6">
                <h4 className="text-sm font-medium mb-2">Overall Impact</h4>
                <span className={cn(
                  "px-2 py-1 rounded text-xs font-medium border capitalize",
                  getImpactColor(currentComparison.overallImpact)
                )}>
                  {currentComparison.overallImpact}
                </span>
              </div>
            )}

            <Separator className="my-4" />

            <div>
              <h4 className="text-sm font-medium mb-3">File Statistics</h4>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Total Files</span>
                  <span className="font-medium">{currentStats?.total || 0}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Added</span>
                  <span className="font-medium text-emerald-600">{currentStats?.added || 0}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Removed</span>
                  <span className="font-medium text-red-600">{currentStats?.removed || 0}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Modified</span>
                  <span className="font-medium text-amber-600">{currentStats?.modified || 0}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Unchanged</span>
                  <span className="font-medium text-gray-600">{currentStats?.unchanged || 0}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function DiffViewer({ oldContent, newContent }: { oldContent: string; newContent: string }) {
  const oldLines = oldContent.split('\n');
  const newLines = newContent.split('\n');
  const maxLines = Math.max(oldLines.length, newLines.length);
  
  return (
    <div className="font-mono text-sm overflow-x-auto">
      <table className="w-full">
        <tbody>
          {Array.from({ length: maxLines }, (_, i) => {
            const oldLine = oldLines[i];
            const newLine = newLines[i];
            const isModified = oldLine !== newLine;
            
            return (
              <tr key={i} className="hover:bg-white/5">
                <td className="w-12 text-gray-500 text-right pr-4 select-none border-r border-gray-700 text-xs">
                  {i < oldLines.length ? i + 1 : ''}
                </td>
                <td className={cn(
                  "px-2 w-6 text-center",
                  isModified ? "bg-red-900/30 text-red-400" : "text-gray-500"
                )}>
                  {i < oldLines.length ? (isModified ? '-' : ' ') : ' '}
                </td>
                <td className={cn(
                  "px-2 max-w-[300px]",
                  isModified ? "bg-red-900/30 text-red-300" : "text-gray-300"
                )}>
                  <span className="break-all">{i < oldLines.length ? oldLine : ''}</span>
                </td>
                <td className="w-12 text-gray-500 text-right pr-4 select-none border-r border-gray-700 text-xs">
                  {i < newLines.length ? i + 1 : ''}
                </td>
                <td className={cn(
                  "px-2 w-6 text-center",
                  isModified ? "bg-green-900/30 text-green-400" : "text-gray-500"
                )}>
                  {i < newLines.length ? (isModified ? '+' : ' ') : ' '}
                </td>
                <td className={cn(
                  "px-2 max-w-[300px]",
                  isModified ? "bg-green-900/30 text-green-300" : "text-gray-300"
                )}>
                  <span className="break-all">{i < newLines.length ? newLine : ''}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
