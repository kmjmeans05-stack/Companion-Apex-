import React, { useState } from 'react';
import { Database, FileText, Download, Loader2, RefreshCw } from 'lucide-react';
import { signInWithGoogleDrive } from '../firebase';

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
}

export function GoogleDriveImporter({ onContentExtracted }: { onContentExtracted: (content: string) => void }) {
  const [token, setToken] = useState<string | null>(null);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingContent, setIsFetchingContent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');

  const handleAuth = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { accessToken } = await signInWithGoogleDrive();
      setToken(accessToken);
      await fetchFiles(accessToken);
    } catch (err: any) {
      console.error('Failed to sign in with Google Drive:', err);
      setError(err?.message || 'Failed to authenticate with Google Drive.');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchFiles = async (accessToken: string, query: string = '') => {
    setIsLoading(true);
    setError(null);
    try {
      // Broaden search to Docs, Sheets, text, csv, and pdfs
      let q = "(mimeType='application/vnd.google-apps.document' or mimeType='application/vnd.google-apps.spreadsheet' or mimeType='text/plain' or mimeType='text/markdown' or mimeType='text/csv' or mimeType='application/pdf')";
      if (query) {
        q += ` and name contains '${query.replace(/'/g, "\\'")}'`;
      }
      
      const response = await fetch(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&orderBy=modifiedTime desc&pageSize=50&fields=files(id,name,mimeType)`, {
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      });
      
      if (!response.ok) {
        throw new Error(`Drive API error: ${response.statusText}`);
      }
      
      const data = await response.json();
      setFiles(data.files || []);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch files');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (token) {
      fetchFiles(token, searchQuery);
    }
  };

  const handleFileSelect = async (file: DriveFile) => {
    if (!token) return;
    
    setIsFetchingContent(true);
    setError(null);
    try {
      let url = '';
      if (file.mimeType === 'application/vnd.google-apps.document') {
        url = `https://www.googleapis.com/drive/v3/files/${file.id}/export?mimeType=text/plain`;
      } else if (file.mimeType === 'application/vnd.google-apps.spreadsheet') {
        url = `https://www.googleapis.com/drive/v3/files/${file.id}/export?mimeType=text/csv`;
      } else if (file.mimeType === 'application/pdf') {
        throw new Error("PDF extraction is not directly supported in-browser. Please convert to a Google Doc or Text file first.");
      } else {
        url = `https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`;
      }

      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch file content: ${response.statusText}`);
      }

      const text = await response.text();
      onContentExtracted(`--- FILE: ${file.name} ---\n\n${text}\n\n`);
    } catch (err: any) {
      setError(err.message || 'Failed to extract content');
    } finally {
      setIsFetchingContent(false);
    }
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 flex flex-col gap-4">
      <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
        <h3 className="text-sm font-bold text-emerald-400 flex items-center gap-2">
          <Database className="w-4 h-4" />
          Workspace Integration: Data Sync
        </h3>
        {token && (
          <button 
            onClick={() => fetchFiles(token, searchQuery)}
            disabled={isLoading}
            className="p-1 hover:bg-zinc-800 rounded text-zinc-400 transition-colors"
            title="Refresh files"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        )}
      </div>

      {error && (
        <div className="p-2 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded">
          {error}
        </div>
      )}

      {!token ? (
        <div className="text-center py-6">
          <p className="text-xs text-zinc-400 mb-4 max-w-sm mx-auto">
            Authorize Google Drive to import your logic frameworks, math formulas, and architectural guidelines directly into the Apex Generator.
          </p>
          <button 
            onClick={handleAuth}
            className="px-4 py-2 bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 border border-emerald-500/50 rounded text-xs font-bold uppercase transition-all"
          >
            Authorize Google Drive
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <form onSubmit={handleSearch} className="flex gap-2">
            <input
              type="text"
              placeholder="Search documents, sheets, txt..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 bg-black/50 border border-zinc-800 rounded px-3 py-1.5 text-xs text-zinc-300 focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/50 outline-none"
            />
            <button 
              type="submit"
              className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded text-xs text-zinc-300 transition-colors"
            >
              Search
            </button>
          </form>

          <div className="flex flex-col gap-2 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
            {isLoading ? (
              <div className="flex items-center justify-center py-8 text-zinc-500 gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="text-xs">Scanning Drive...</span>
              </div>
            ) : files.length === 0 ? (
              <div className="text-center py-8 text-zinc-500 text-xs">
                No files found. Try searching for a specific filename.
              </div>
            ) : (
              files.map(file => (
              <button
                key={file.id}
                onClick={() => handleFileSelect(file)}
                disabled={isFetchingContent}
                className="flex items-center justify-between p-2 hover:bg-zinc-800 border border-zinc-800/50 rounded text-left transition-colors group disabled:opacity-50"
              >
                <div className="flex items-center gap-2 overflow-hidden">
                  <FileText className="w-4 h-4 text-emerald-500/70 shrink-0" />
                  <span className="text-xs text-zinc-300 truncate">{file.name}</span>
                </div>
                <Download className="w-3 h-3 text-zinc-600 group-hover:text-emerald-400 shrink-0" />
              </button>
            ))
          )}
          </div>
        </div>
      )}
      
      {isFetchingContent && (
        <div className="absolute inset-0 bg-zinc-950/80 flex items-center justify-center rounded-lg z-10">
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="w-6 h-6 text-emerald-500 animate-spin" />
            <span className="text-xs text-emerald-400 font-bold tracking-widest uppercase">Extracting Content</span>
          </div>
        </div>
      )}
    </div>
  );
}
