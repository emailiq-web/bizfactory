import { Loader2 } from "lucide-react";
import MonacoEditor from "@monaco-editor/react";
import { getLanguageFromPath } from "../../lib/builder/files";
import type { BuilderFile } from "../../types/builder";

export function EditorPanel({ file, onChange }: {
  file: BuilderFile | null;
  onChange: (content: string) => void;
}) {
  if (!file) {
    return (
      <div className="flex-1 flex items-center justify-center text-foreground/20 text-sm">
        <div className="text-center">
          <p className="text-lg mb-1">No file selected</p>
          <p className="text-xs">Select a file from the explorer to edit</p>
        </div>
      </div>
    );
  }

  const language = getLanguageFromPath(file.path);

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="px-3 py-1.5 text-xs text-foreground/60 border-b border-foreground/10 bg-foreground/[0.02] flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-emerald-400/70" />
        {file.path}
      </div>
      <div className="flex-1 min-h-0">
        <MonacoEditor
          height="100%"
          language={language}
          value={file.content}
          onChange={(val) => onChange(val || "")}
          theme="vs-dark"
          options={{
            minimap: { enabled: false },
            fontSize: 13,
            lineNumbers: "on",
            scrollBeyondLastLine: false,
            padding: { top: 8 },
            tabSize: 2,
            wordWrap: "on",
            automaticLayout: true,
          }}
          loading={
            <div className="flex items-center justify-center h-full text-foreground/50">
              <Loader2 className="w-5 h-5 animate-spin" />
            </div>
          }
        />
      </div>
    </div>
  );
}
