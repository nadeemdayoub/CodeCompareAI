# CodeCompare AI - Technical Specification

## Overview
An AI-powered platform for comparing two versions of a software project, analyzing code changes, and generating human-readable summaries.

## Architecture

### System Design
```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Client    │────▶│   Backend   │────▶│  Firebase   │
│   (React)   │◀────│  (Express)  │◀────│  (Firestore)│
└─────────────┘     └─────────────┘     └─────────────┘
                          │
                          ▼
                    ┌─────────────┐
                    │   Gemini    │
                    │    API      │
                    └─────────────┘
```

### Data Flow
1. User uploads two ZIP files (old and new versions)
2. Backend extracts and processes files
3. Diff engine compares file by file
4. AI analyzes changes and generates summaries
5. Results stored in Firestore
6. Frontend displays results with Monaco Editor

## Frontend Architecture

### Directory Structure
```
frontend/src/
├── components/
│   ├── ui/              # shadcn/ui components
│   ├── layout/         # Layout components (Sidebar, Header)
│   ├── comparison/      # Comparison-specific components
│   ├── dashboard/      # Dashboard components
│   └── auth/           # Authentication components
├── pages/               # Page components
├── hooks/               # Custom React hooks
├── services/            # API service layer
├── stores/              # Zustand state stores
├── types/               # TypeScript type definitions
├── utils/               # Utility functions
└── lib/                 # Library configurations
```

### Key Components

#### Layout Components
- `Sidebar` - Navigation sidebar with links
- `Header` - Top header with user menu
- `MainLayout` - Main layout wrapper

#### Comparison Components
- `FileTree` - Hierarchical file tree view
- `DiffViewer` - Monaco-based diff viewer
- `SummaryCard` - Summary statistics card
- `ClassificationBadge` - File classification badge
- `AIAnalysisPanel` - AI-generated analysis panel
- `UploadZone` - Drag and drop file upload

#### Dashboard Components
- `ComparisonCard` - Individual comparison card
- `StatsCard` - Statistics card
- `EmptyState` - Empty state placeholder

### State Management
Using Zustand for global state:
- `authStore` - Authentication state
- `comparisonStore` - Current comparison state
- `uiStore` - UI state (sidebar, modals)

## Backend Architecture

### Directory Structure
```
backend/src/
├── routes/              # Express routes
├── controllers/         # Route controllers
├── services/           # Business logic services
├── middleware/         # Express middleware
├── utils/              # Utility functions
├── config/             # Configuration
└── types/              # TypeScript types
```

### Service Layer

#### FileService
- `extractZip(buffer)` - Extract ZIP file contents
- `scanDirectory(path)` - Recursively scan directory
- `filterIgnoredFiles(files)` - Filter out ignored patterns
- `calculateFileHash(content)` - Calculate file hash

#### DiffService
- `compareFiles(oldFiles, newFiles)` - Compare file sets
- `generateDiff(oldContent, newContent)` - Generate text diff
- `categorizeChanges(comparison)` - Categorize file changes

#### AIService
- `analyzeComparison(comparison)` - Full AI analysis
- `classifyFile(file, diff)` - Classify single file
- `generateSummary(comparison)` - Generate summaries
- `chunkLargeDiff(diff, chunkSize)` - Handle large diffs

#### StorageService
- `uploadFile(userId, comparisonId, file)` - Upload to Firebase Storage
- `downloadFile(path)` - Download from storage
- `deleteProject(path)` - Delete project files

## API Design

### Authentication Endpoints

#### POST /api/auth/register
```typescript
// Request
{
  email: string;
  password: string;
  displayName: string;
}

// Response
{
  success: boolean;
  user: {
    uid: string;
    email: string;
    displayName: string;
  };
}
```

#### POST /api/auth/login
```typescript
// Request
{
  email: string;
  password: string;
}

// Response
{
  success: boolean;
  user: User;
  token: string;
}
```

### Comparison Endpoints

#### POST /api/comparisons
```typescript
// Request
{
  title: string;
}

// Response
{
  id: string;
  title: string;
  status: 'pending';
  createdAt: Timestamp;
}
```

#### POST /api/comparisons/:id/upload
```typescript
// Request (multipart/form-data)
{
  oldProject: File;
  newProject: File;
}

// Response
{
  success: boolean;
  oldProject: {
    filename: string;
    fileCount: number;
    size: number;
  };
  newProject: {
    filename: string;
    fileCount: number;
    size: number;
  };
}
```

#### POST /api/comparisons/:id/analyze
```typescript
// Request
{
  priorityFiles?: string[]; // Optional priority file paths
}

// Response
{
  jobId: string;
  status: 'processing' | 'analyzing' | 'completed';
  progress: number;
}
```

### File Endpoints

#### GET /api/comparisons/:id/files
```typescript
// Query Parameters
{
  changeType?: 'added' | 'removed' | 'modified' | 'unchanged';
  classification?: string;
  search?: string;
  page?: number;
  limit?: number;
}

// Response
{
  files: ComparisonFile[];
  total: number;
  page: number;
  totalPages: number;
}
```

#### GET /api/comparisons/:id/files/:fileId/diff
```typescript
// Response
{
  fileId: string;
  filePath: string;
  changeType: string;
  oldContent: string;
  newContent: string;
  diffHtml: string;
}
```

## Database Schema (Firestore)

### Collections

#### users
```
users/{uid}
├── email: string
├── displayName: string
├── createdAt: Timestamp
└── updatedAt: Timestamp
```

#### comparisons
```
comparisons/{comparisonId}
├── userId: string
├── title: string
├── status: string
├── oldProject: Map
├── newProject: Map
├── stats: Map
├── technicalSummary: string
├── simpleSummary: string
├── overallImpact: string
├── createdAt: Timestamp
└── updatedAt: Timestamp
```

#### comparison_files
```
comparison_files/{fileId}
├── comparisonId: string
├── filePath: string
├── extension: string
├── changeType: string
├── classification: string
├── importance: string
├── reason: string
├── oldContent: string (optional)
├── newContent: string (optional)
├── diffText: string (optional)
├── isImportant: boolean
├── createdAt: Timestamp
└── updatedAt: Timestamp
```

## AI Integration

### Gemini API Integration

#### Request Format
```typescript
{
  contents: [{
    parts: [{
      text: string // Prompt with diff content
    }]
  }],
  generationConfig: {
    temperature: 0.3,
    topK: 40,
    topP: 0.95,
    maxOutputTokens: 8192,
  }
}
```

#### Prompt Template
```
You are an expert code analyst. Analyze the following code changes and provide:

1. A technical summary of changes
2. A simple non-technical summary
3. Overall project impact assessment
4. Classification of each important file change

Change Type: {changeType}
File: {filePath}

Old Content:
{oldContent}

New Content:
{newContent}

Respond in JSON format:
{
  "classification": "UI/UX | Functionality | Architecture | Config | Documentation | Other",
  "reason": "Brief explanation of the change",
  "importance": "high | medium | low",
  "technicalNotes": "Technical details about the change"
}
```

### Chunking Strategy
- Maximum chunk size: 30,000 characters
- Overlap for context: 500 characters
- Priority files processed first:
  1. package.json / requirements.txt
  2. Main entry files (index.js, main.py, etc.)
  3. Configuration files
  4. Modified source files
  5. Added files
  6. Removed files

## Security

### Authentication
- Firebase Authentication for user management
- JWT tokens for API authentication
- Protected routes on frontend

### File Validation
- File type validation (ZIP only)
- Maximum file size: 100MB
- Content scanning for malicious code
- Path traversal prevention

### API Security
- CORS configuration
- Rate limiting
- Input sanitization
- Error handling without leaking details

## File Ignorelist

```typescript
const IGNORED_PATTERNS = [
  'node_modules/**',
  '.git/**',
  'dist/**',
  'build/**',
  '.next/**',
  'coverage/**',
  '.DS_Store',
  'package-lock.json',
  'yarn.lock',
  '*.log',
  '.env',
  '.env.*',
  '__pycache__/**',
  '*.pyc',
  '.idea/**',
  '.vscode/**',
  '*.swp',
  '*.swo',
  'Thumbs.db',
];
```

## Performance Considerations

### Backend
- Stream ZIP extraction for large files
- Batch Firestore writes
- Parallel processing where possible
- Cache analyzed results

### Frontend
- Lazy loading for routes
- Virtual scrolling for large file lists
- Debounced search
- Memoized components

## Error Handling

### User-Facing Errors
- Clear error messages
- Recovery suggestions
- Retry mechanisms

### System Errors
- Logging with context
- Graceful degradation
- Fallback behavior for AI failures

## Future Enhancements
- Real-time collaboration
- Git repository integration
- Team workspaces
- Custom ignore patterns
- Advanced filtering
- Comparison templates
