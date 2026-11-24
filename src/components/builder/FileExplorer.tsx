import { useState } from "react";
import { Folder, FolderOpen, ChevronRight, ChevronDown, FileCode } from "lucide-react";
import { cn } from "../../lib/utils";
import { getFileTree } from "../../lib/builder/files";
import type { BuilderFile } from "../../types/builder";
import type { FileTreeNode } from "../../lib/builder/files";

function FileIcon({ node, depth, activeFile, onSelect }: {
  node: FileTreeNode;
  depth: number;
  activeFile: string | null;
  onSelect: (path: string) => void;
}) {
  const [open, setOpen] = useState(depth < 1);

  if (node.isFolder) {
    return (
      <div>
        <button
          onClick={() => setOpen(!open)}
          className="w-full flex items-center gap-1.5 px-2 py-1 text-xs text-foreground/60 hover:text-foreground hover:bg-foreground/5 rounded transition"
        >
          {open ? <ChevronDown className="w-3 h-3 shrink-0" /> : <ChevronRight className="w-3 h-3 shrink-0" />}
          {open ? <FolderOpen className="w-3.5 h-3.5 text-sky-400 shrink-0" /> : <Folder className="w-3.5 h-3.5 text-sky-400/70 shrink-0" />}
          <span className="truncate">{node.name}</span>
        </button>
        {open && node.children.length > 0 && (
          <div className="ml-2">
            {node.children.map((child) => (
              <FileIcon key={child.name} node={child} depth={depth + 1} activeFile={activeFile} onSelect={onSelect} />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <button
      onClick={() => node.path && onSelect(node.path)}
      className={cn(
        "w-full flex items-center gap-1.5 px-2 py-1 text-xs rounded transition",
        activeFile === node.path
          ? "bg-sky-500/10 text-sky-400"
          : "text-foreground/60 hover:text-foreground hover:bg-foreground/5",
      )}
    >
      <FileCode className="w-3.5 h-3.5 text-foreground/50 shrink-0" />
      <span className="truncate">{node.name}</span>
    </button>
  );
}

export function FileExplorer({ files, activeFile, onSelect }: {
  files: BuilderFile[];
  activeFile: string | null;
  onSelect: (path: string) => void;
}) {
  const tree = getFileTree(files);

  if (files.length === 0) {
    return (
      <div className="p-4 text-center text-foreground/50 text-xs">
        <FileCode className="w-6 h-6 mx-auto mb-2 opacity-50" />
        <p>No files yet</p>
        <p className="mt-1">Chat with AI to generate code</p>
      </div>
    );
  }

  return (
    <div className="p-2 space-y-0.5">
      <div className="px-2 py-1.5 text-[10px] font-semibold text-foreground/50 uppercase tracking-wider">
        Explorer
      </div>
      {tree.map((node) => (
        <FileIcon key={node.name} node={node} depth={0} activeFile={activeFile} onSelect={onSelect} />
      ))}
    </div>
  );
}
