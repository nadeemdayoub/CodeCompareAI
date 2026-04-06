import * as Diff from 'diff';
import { DiffResult, DiffHunk, DiffLine, ChangeType } from '../types/index.js';

export function generateTextDiff(oldContent: string, newContent: string): string {
  return Diff.createPatch('file', oldContent, newContent);
}

export function generateLineDiff(oldContent: string, newContent: string): DiffResult {
  const diffText = generateTextDiff(oldContent, newContent);
  const changes = Diff.diffLines(oldContent, newContent);
  
  const hunks: DiffHunk[] = [];
  const lines: DiffLine[] = [];
  
  let oldLineNum = 1;
  let newLineNum = 1;
  let currentHunk: DiffHunk | null = null;
  let hunkStartIndex = 0;
  
  for (const change of changes) {
    const changeLines = change.value.split('\n').filter((line, idx, arr) => {
      return idx !== arr.length - 1 || line !== '';
    });
    
    for (const line of changeLines) {
      if (change.added) {
        lines.push({
          type: 'add',
          content: line,
          newLineNumber: newLineNum++,
        });
      } else if (change.removed) {
        lines.push({
          type: 'remove',
          content: line,
          oldLineNumber: oldLineNum++,
        });
      } else {
        lines.push({
          type: 'normal',
          content: line,
          oldLineNumber: oldLineNum++,
          newLineNumber: newLineNum++,
        });
      }
    }
  }
  
  if (lines.length > 0) {
    hunks.push({
      oldStart: 1,
      oldLines: oldLineNum - 1,
      newStart: 1,
      newLines: newLineNum - 1,
      lines,
    });
  }
  
  return {
    oldContent,
    newContent,
    diffText,
    hunks,
  };
}

export function compareFiles(
  oldFiles: Map<string, string>,
  newFiles: Map<string, string>
): Map<string, { changeType: ChangeType; oldContent?: string; newContent?: string }> {
  const result = new Map<string, { changeType: ChangeType; oldContent?: string; newContent?: string }>();
  
  for (const [path, oldContent] of oldFiles) {
    if (newFiles.has(path)) {
      const newContent = newFiles.get(path)!;
      if (oldContent !== newContent) {
        result.set(path, { changeType: 'modified', oldContent, newContent });
      } else {
        result.set(path, { changeType: 'unchanged', oldContent, newContent });
      }
    } else {
      result.set(path, { changeType: 'removed', oldContent });
    }
  }
  
  for (const [path, newContent] of newFiles) {
    if (!oldFiles.has(path)) {
      result.set(path, { changeType: 'added', newContent });
    }
  }
  
  return result;
}

export function calculateDiffStats(diffResult: DiffResult): {
  additions: number;
  deletions: number;
  changes: number;
} {
  let additions = 0;
  let deletions = 0;
  
  for (const hunk of diffResult.hunks) {
    for (const line of hunk.lines) {
      if (line.type === 'add') additions++;
      if (line.type === 'remove') deletions++;
    }
  }
  
  return {
    additions,
    deletions,
    changes: additions + deletions,
  };
}

export function generateUnifiedDiffHtml(diffResult: DiffResult): string {
  let html = '<div class="diff-container">';
  
  for (const hunk of diffResult.hunks) {
    html += `<div class="diff-hunk">`;
    html += `<div class="hunk-header">@@ -${hunk.oldStart},${hunk.oldLines} +${hunk.newStart},${hunk.newLines} @@</div>`;
    
    for (const line of hunk.lines) {
      const lineClass = line.type === 'add' ? 'diff-line-add' : 
                        line.type === 'remove' ? 'diff-line-remove' : 'diff-line-normal';
      const prefix = line.type === 'add' ? '+' : 
                     line.type === 'remove' ? '-' : ' ';
      const lineNum = line.type === 'add' ? line.newLineNumber : 
                      line.type === 'remove' ? line.oldLineNumber : 
                      line.oldLineNumber;
      
      html += `<div class="${lineClass}">`;
      html += `<span class="line-number">${lineNum || ''}</span>`;
      html += `<span class="line-prefix">${prefix}</span>`;
      html += `<span class="line-content">${escapeHtml(line.content)}</span>`;
      html += `</div>`;
    }
    
    html += `</div>`;
  }
  
  html += '</div>';
  return html;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function splitDiffIntoChunks(diffText: string, maxChunkSize: number = 30000): string[] {
  const chunks: string[] = [];
  const lines = diffText.split('\n');
  let currentChunk = '';
  
  for (const line of lines) {
    if (currentChunk.length + line.length + 1 > maxChunkSize) {
      if (currentChunk) {
        chunks.push(currentChunk);
      }
      currentChunk = line + '\n';
    } else {
      currentChunk += line + '\n';
    }
  }
  
  if (currentChunk) {
    chunks.push(currentChunk);
  }
  
  return chunks;
}
