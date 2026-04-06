import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { FileDiff, Trash2, ArrowRight, MoreVertical, Loader2, AlertCircle, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useComparisonStore } from '@/stores/comparisonStore';
import { cn, formatRelativeTime, debounce } from '@/lib/utils';
import { toast } from 'sonner';

export default function HistoryPage() {
  const { 
    comparisons, 
    fetchComparisons, 
    deleteComparison, 
    pagination, 
    isLoading,
    isDeleting,
    error,
    clearError,
  } = useComparisonStore();
  
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredComparisons, setFilteredComparisons] = useState(comparisons);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const loadComparisons = useCallback(async () => {
    await fetchComparisons();
  }, [fetchComparisons]);

  useEffect(() => {
    loadComparisons();
  }, [loadComparisons]);

  useEffect(() => {
    if (!searchQuery) {
      setFilteredComparisons(comparisons);
    } else {
      const query = searchQuery.toLowerCase();
      setFilteredComparisons(
        comparisons.filter(c => 
          c.title.toLowerCase().includes(query)
        )
      );
    }
  }, [searchQuery, comparisons]);

  const handleDelete = async () => {
    if (!deleteId) return;
    
    try {
      await deleteComparison(deleteId);
      toast.success('Comparison deleted');
      setDeleteId(null);
    } catch {
      toast.error('Failed to delete comparison');
    }
  };

  const handleRefresh = () => {
    loadComparisons();
  };

  if (error) {
    return (
      <div className="p-8">
        <div className="mx-auto max-w-6xl">
          <div className="text-center py-12">
            <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4">{error}</p>
            <Button onClick={() => { clearError(); loadComparisons(); }}>
              Try Again
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Comparison History</h1>
            <p className="mt-1 text-muted-foreground">
              View and manage all your previous comparisons
            </p>
          </div>
          <Link to="/new">
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              New Comparison
            </Button>
          </Link>
        </div>

        <div className="mb-6 flex items-center gap-4">
          <Input
            placeholder="Search comparisons..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="max-w-md"
          />
          <Button variant="outline" onClick={handleRefresh} disabled={isLoading}>
            Refresh
          </Button>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <Card key={i}>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-2">
                      <Skeleton className="h-5 w-64" />
                      <Skeleton className="h-4 w-32" />
                    </div>
                    <Skeleton className="h-8 w-20" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : filteredComparisons.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FileDiff className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">
                {searchQuery ? 'No matches found' : 'No comparisons yet'}
              </h3>
              <p className="text-muted-foreground mb-4 text-center max-w-sm">
                {searchQuery 
                  ? 'Try adjusting your search terms'
                  : 'Create your first comparison to start analyzing code changes'
                }
              </p>
              {!searchQuery && (
                <Link to="/new">
                  <Button>
                    <Plus className="mr-2 h-4 w-4" />
                    Create Comparison
                  </Button>
                </Link>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {filteredComparisons.map((comparison) => (
              <Card key={comparison.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-1">
                        <Link 
                          to={`/comparison/${comparison.id}`} 
                          className="group"
                        >
                          <h3 className="text-lg font-semibold group-hover:text-primary transition-colors">
                            {comparison.title}
                          </h3>
                        </Link>
                        <StatusBadge status={comparison.status} />
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {formatRelativeTime(comparison.createdAt)}
                      </p>
                      {comparison.stats && (
                        <div className="flex items-center gap-4 mt-3 text-sm">
                          <span className="text-muted-foreground">
                            {comparison.stats.total} files
                          </span>
                          <span className="text-emerald-600">
                            +{comparison.stats.added} added
                          </span>
                          <span className="text-red-600">
                            -{comparison.stats.removed} removed
                          </span>
                          <span className="text-amber-600">
                            ~{comparison.stats.modified} modified
                          </span>
                        </div>
                      )}
                      {comparison.overallImpact && comparison.status === 'completed' && (
                        <div className="mt-2">
                          <span className="text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground border">
                            Impact: <span className="capitalize">{comparison.overallImpact}</span>
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 ml-4">
                      <Link to={`/comparison/${comparison.id}`}>
                        <Button variant="outline" size="sm">
                          View
                          <ArrowRight className="ml-2 h-4 w-4" />
                        </Button>
                      </Link>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => setDeleteId(comparison.id)}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="mt-6 flex items-center justify-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.page <= 1 || isLoading}
              onClick={() => fetchComparisons(pagination.page - 1)}
            >
              Previous
            </Button>
            <span className="text-sm text-muted-foreground">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.page >= pagination.totalPages || isLoading}
              onClick={() => fetchComparisons(pagination.page + 1)}
            >
              Next
            </Button>
          </div>
        )}

        <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Comparison</AlertDialogTitle>
              <AlertDialogDescription>
                This action cannot be undone. This will permanently delete the comparison 
                and all associated data including file analysis and AI summaries.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                disabled={isDeleting}
              >
                {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const statusConfig: Record<string, { color: string; label: string }> = {
    pending: { color: 'bg-gray-100 text-gray-800', label: 'Pending' },
    uploading: { color: 'bg-blue-100 text-blue-800', label: 'Uploading' },
    processing: { color: 'bg-yellow-100 text-yellow-800', label: 'Processing' },
    analyzing: { color: 'bg-purple-100 text-purple-800', label: 'Analyzing' },
    completed: { color: 'bg-green-100 text-green-800', label: 'Completed' },
    failed: { color: 'bg-red-100 text-red-800', label: 'Failed' },
  };

  const config = statusConfig[status] || statusConfig.pending;

  return (
    <span className={cn("px-2 py-0.5 rounded text-xs font-medium", config.color)}>
      {config.label}
    </span>
  );
}
