import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, FileDiff, GitCompare, FileText, ArrowRight, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useComparisonStore } from '@/stores/comparisonStore';
import { useAuthStore } from '@/stores/authStore';
import { formatRelativeTime, cn } from '@/lib/utils';

export default function DashboardPage() {
  const { user } = useAuthStore();
  const { comparisons, fetchComparisons, isLoading } = useComparisonStore();
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    fetchComparisons();
  }, [fetchComparisons]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchComparisons();
    setIsRefreshing(false);
  };

  const stats = {
    totalComparisons: comparisons.length,
    totalFilesAnalyzed: comparisons.reduce((acc, c) => acc + (c.stats?.total || 0), 0),
    recentActivity: comparisons.filter(c => {
      const date = new Date(c.createdAt);
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      return date > weekAgo;
    }).length,
  };

  return (
    <div className="p-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">
              Welcome back, {user?.displayName || 'User'}
            </h1>
            <p className="mt-1 text-muted-foreground">
              Analyze and compare your code projects with AI-powered insights
            </p>
          </div>
          <Button variant="outline" onClick={handleRefresh} disabled={isRefreshing}>
            <RefreshCw className={cn("h-4 w-4 mr-2", isRefreshing && "animate-spin")} />
            Refresh
          </Button>
        </div>

        <div className="mb-8 grid gap-4 md:grid-cols-4">
          <StatCard
            title="Total Comparisons"
            value={stats.totalComparisons}
            subtitle="All time"
            icon={FileDiff}
          />
          <StatCard
            title="Files Analyzed"
            value={stats.totalFilesAnalyzed}
            subtitle="Total files"
            icon={FileText}
          />
          <StatCard
            title="This Week"
            value={stats.recentActivity}
            subtitle="Comparisons"
            icon={GitCompare}
          />
          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="pt-6">
              <Link to="/new">
                <Button className="w-full gap-2" size="lg">
                  <PlusCircle className="h-5 w-5" />
                  New Comparison
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Recent Comparisons</CardTitle>
                <CardDescription>
                  Your latest code comparisons and analyses
                </CardDescription>
              </div>
              {comparisons.length > 5 && (
                <Link to="/history">
                  <Button variant="ghost" size="sm">
                    View All
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map(i => (
                  <div key={i} className="flex items-center gap-4">
                    <Skeleton className="h-12 w-12 rounded-lg" />
                    <div className="space-y-2 flex-1">
                      <Skeleton className="h-4 w-48" />
                      <Skeleton className="h-3 w-32" />
                    </div>
                  </div>
                ))}
              </div>
            ) : comparisons.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <FileDiff className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No comparisons yet</h3>
                <p className="text-muted-foreground mb-4 max-w-sm">
                  Create your first comparison to start analyzing code changes between project versions
                </p>
                <Link to="/new">
                  <Button>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Create Comparison
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {comparisons.slice(0, 5).map((comparison) => (
                  <Link
                    key={comparison.id}
                    to={`/comparison/${comparison.id}`}
                    className="block group"
                  >
                    <div className="flex items-center justify-between rounded-lg border p-4 transition-colors hover:bg-accent">
                      <div className="flex items-center gap-4 flex-1 min-w-0">
                        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                          <FileDiff className="h-6 w-6 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold group-hover:text-primary transition-colors truncate">
                              {comparison.title}
                            </h3>
                            <StatusBadge status={comparison.status} />
                          </div>
                          <p className="text-sm text-muted-foreground mt-0.5">
                            {formatRelativeTime(comparison.createdAt)}
                            {comparison.stats && (
                              <span className="ml-2">
                                • {comparison.stats.total} files
                                • {comparison.stats.modified} modified
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all ml-4" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ 
  title, 
  value, 
  subtitle, 
  icon: Icon 
}: { 
  title: string; 
  value: number; 
  subtitle: string; 
  icon: React.ElementType;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value.toLocaleString()}</div>
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </CardContent>
    </Card>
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
