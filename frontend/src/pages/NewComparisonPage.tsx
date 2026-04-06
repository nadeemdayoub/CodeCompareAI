import { useState, useCallback, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useDropzone } from 'react-dropzone';
import { Upload, FileArchive, Loader2, CheckCircle, ArrowRight, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useComparisonStore } from '@/stores/comparisonStore';
import { toast } from 'sonner';
import { cn, formatFileSize } from '@/lib/utils';

type Step = 'form' | 'upload' | 'analyzing';

export default function NewComparisonPage() {
  const navigate = useNavigate();
  const { 
    createComparison, 
    uploadFiles, 
    analyzeComparison, 
    isUploading, 
    isAnalyzing,
    isLoading: isCreating,
    error,
    clearError,
  } = useComparisonStore();
  
  const [title, setTitle] = useState('');
  const [step, setStep] = useState<Step>('form');
  const [comparisonId, setComparisonId] = useState<string | null>(null);
  const [oldFile, setOldFile] = useState<File | null>(null);
  const [newFile, setNewFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      clearError();
    };
  }, [clearError]);

  const onDropOld = useCallback((acceptedFiles: File[], rejectedFiles: { file: File; errors: { message: string }[] }[]) => {
    if (rejectedFiles.length > 0) {
      toast.error(rejectedFiles[0].errors[0]?.message || 'Invalid file');
      return;
    }
    if (acceptedFiles[0]) {
      setOldFile(acceptedFiles[0]);
      setUploadError(null);
    }
  }, []);

  const onDropNew = useCallback((acceptedFiles: File[], rejectedFiles: { file: File; errors: { message: string }[] }[]) => {
    if (rejectedFiles.length > 0) {
      toast.error(rejectedFiles[0].errors[0]?.message || 'Invalid file');
      return;
    }
    if (acceptedFiles[0]) {
      setNewFile(acceptedFiles[0]);
      setUploadError(null);
    }
  }, []);

  const { getRootProps: getOldRootProps, getInputProps: getOldInputProps, isDragActive: isOldDragActive } = useDropzone({
    onDrop: onDropOld,
    accept: { 
      'application/zip': ['.zip'],
      'application/x-zip-compressed': ['.zip'],
    },
    maxFiles: 1,
    maxSize: 100 * 1024 * 1024,
    disabled: step !== 'upload',
  });

  const { getRootProps: getNewRootProps, getInputProps: getNewInputProps, isDragActive: isNewDragActive } = useDropzone({
    onDrop: onDropNew,
    accept: { 
      'application/zip': ['.zip'],
      'application/x-zip-compressed': ['.zip'],
    },
    maxFiles: 1,
    maxSize: 100 * 1024 * 1024,
    disabled: step !== 'upload',
  });

  const handleCreate = async () => {
    const trimmedTitle = title.trim();
    
    if (!trimmedTitle) {
      toast.error('Please enter a comparison title');
      return;
    }

    if (trimmedTitle.length < 3) {
      toast.error('Title must be at least 3 characters');
      return;
    }

    if (trimmedTitle.length > 200) {
      toast.error('Title must be less than 200 characters');
      return;
    }

    try {
      const id = await createComparison(trimmedTitle);
      setComparisonId(id);
      setStep('upload');
      toast.success('Comparison created');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create comparison');
    }
  };

  const handleUpload = async () => {
    if (!comparisonId || !oldFile || !newFile) return;

    setUploadError(null);

    try {
      await uploadFiles(comparisonId, oldFile, newFile);
      toast.success('Files uploaded successfully');
      setStep('analyzing');
      
      try {
        await analyzeComparison(comparisonId);
        toast.success('Analysis complete!');
        navigate(`/comparison/${comparisonId}`);
      } catch (analyzeErr) {
        toast.error(analyzeErr instanceof Error ? analyzeErr.message : 'Analysis failed');
        setStep('upload');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upload failed';
      setUploadError(message);
      toast.error(message);
    }
  };

  const isProcessing = step === 'upload' && (isUploading || isCreating);
  const isUploadDisabled = !oldFile || !newFile || isProcessing;

  return (
    <div className="p-8">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground">New Comparison</h1>
          <p className="mt-1 text-muted-foreground">
            Upload two versions of your project to analyze and compare
          </p>
        </div>

        <div className="mb-8 flex items-center justify-center gap-4">
          <StepIndicator step={step} current="form" number={1} label="Details" />
          <div className={cn("h-8 w-px", step !== 'form' ? "bg-primary" : "bg-muted")} />
          <StepIndicator step={step} current="upload" number={2} label="Upload" />
          <div className={cn("h-8 w-px", step === 'analyzing' ? "bg-primary" : "bg-muted")} />
          <StepIndicator step={step} current="analyzing" number={3} label="Analyze" />
        </div>

        {uploadError && (
          <Card className="mb-6 border-red-200 bg-red-50">
            <CardContent className="flex items-center gap-3 py-3">
              <AlertCircle className="h-5 w-5 text-red-600" />
              <p className="text-sm text-red-700">{uploadError}</p>
              <Button 
                variant="ghost" 
                size="sm" 
                className="ml-auto"
                onClick={() => setUploadError(null)}
              >
                Dismiss
              </Button>
            </CardContent>
          </Card>
        )}

        {step === 'form' && (
          <Card>
            <CardHeader>
              <CardTitle>Comparison Details</CardTitle>
              <CardDescription>Enter a name for your comparison</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="title">Title</Label>
                  <Input
                    id="title"
                    placeholder="e.g., v1.0 to v2.0 Migration"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !isCreating) handleCreate();
                    }}
                    maxLength={200}
                    disabled={isCreating}
                  />
                  <p className="text-xs text-muted-foreground">
                    {title.length}/200 characters
                  </p>
                </div>
                <Button 
                  onClick={handleCreate} 
                  className="w-full" 
                  disabled={isCreating || !title.trim()}
                >
                  {isCreating ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      Continue
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {step === 'upload' && (
          <Card>
            <CardHeader>
              <CardTitle>Upload Projects</CardTitle>
              <CardDescription>
                Upload ZIP files for both versions of your project (max 100MB each)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <Label>Old Version (Baseline)</Label>
                <div
                  {...getOldRootProps()}
                  className={cn(
                    "cursor-pointer rounded-lg border-2 border-dashed p-8 text-center transition-colors",
                    isOldDragActive 
                      ? "border-primary bg-primary/5" 
                      : oldFile 
                        ? "border-emerald-500 bg-emerald-50" 
                        : "border-muted-foreground/25 hover:border-primary",
                    step !== 'upload' && "opacity-50 cursor-not-allowed"
                  )}
                >
                  <input {...getOldInputProps()} />
                  {oldFile ? (
                    <div className="flex items-center justify-center gap-3">
                      <FileArchive className="h-8 w-8 text-emerald-600" />
                      <div className="text-left">
                        <p className="font-medium text-emerald-700">{oldFile.name}</p>
                        <p className="text-sm text-emerald-600">{formatFileSize(oldFile.size)}</p>
                      </div>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="ml-4"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOldFile(null);
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                  ) : (
                    <div>
                      <Upload className="mx-auto h-10 w-10 text-muted-foreground mb-3" />
                      <p className="text-sm text-muted-foreground">
                        Drag & drop or click to upload
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        ZIP files only, max 100MB
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-4">
                <Label>New Version</Label>
                <div
                  {...getNewRootProps()}
                  className={cn(
                    "cursor-pointer rounded-lg border-2 border-dashed p-8 text-center transition-colors",
                    isNewDragActive 
                      ? "border-primary bg-primary/5" 
                      : newFile 
                        ? "border-emerald-500 bg-emerald-50" 
                        : "border-muted-foreground/25 hover:border-primary",
                    step !== 'upload' && "opacity-50 cursor-not-allowed"
                  )}
                >
                  <input {...getNewInputProps()} />
                  {newFile ? (
                    <div className="flex items-center justify-center gap-3">
                      <FileArchive className="h-8 w-8 text-emerald-600" />
                      <div className="text-left">
                        <p className="font-medium text-emerald-700">{newFile.name}</p>
                        <p className="text-sm text-emerald-600">{formatFileSize(newFile.size)}</p>
                      </div>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="ml-4"
                        onClick={(e) => {
                          e.stopPropagation();
                          setNewFile(null);
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                  ) : (
                    <div>
                      <Upload className="mx-auto h-10 w-10 text-muted-foreground mb-3" />
                      <p className="text-sm text-muted-foreground">
                        Drag & drop or click to upload
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        ZIP files only, max 100MB
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <Button 
                onClick={handleUpload} 
                className="w-full" 
                disabled={isUploadDisabled}
              >
                {isUploading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  <>
                    Upload & Analyze
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        )}

        {step === 'analyzing' && (
          <Card>
            <CardContent className="py-12">
              <div className="flex flex-col items-center text-center">
                <div className="relative mb-6">
                  <Loader2 className="h-16 w-16 animate-spin text-primary" />
                </div>
                <h2 className="text-xl font-semibold mb-2">Analyzing Your Code</h2>
                <p className="text-muted-foreground max-w-md">
                  We're extracting files, comparing code, and generating AI-powered insights. 
                  This may take a few moments depending on the size of your projects.
                </p>
                <div className="mt-6 space-y-2 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-emerald-500" />
                    <span>Files uploaded successfully</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    <span>Processing and analyzing code...</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="mt-6 text-center text-sm text-muted-foreground">
          <Link to="/dashboard" className="text-primary hover:underline">
            Cancel and return to dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}

function StepIndicator({ 
  step, 
  current, 
  number, 
  label 
}: { 
  step: Step; 
  current: Step; 
  number: number; 
  label: string;
}) {
  const isActive = step === current;
  const isComplete = step === 'upload' && current === 'form' || 
                     step === 'analyzing' && (current === 'form' || current === 'upload');
  
  return (
    <div className={cn(
      "flex items-center gap-2",
      isActive && "text-primary"
    )}>
      <div className={cn(
        "flex h-8 w-8 items-center justify-center rounded-full border-2 text-sm font-medium",
        isActive 
          ? "border-primary bg-primary text-primary-foreground" 
          : isComplete 
            ? "border-emerald-500 bg-emerald-500 text-white" 
            : "border-muted text-muted"
      )}>
        {isComplete ? <CheckCircle className="h-4 w-4" /> : number}
      </div>
      <span className={cn(
        "font-medium",
        isActive ? "text-foreground" : "text-muted-foreground"
      )}>
        {label}
      </span>
    </div>
  );
}
