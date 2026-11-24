import type { BuilderFile } from "../../types/builder";

export function getFileTree(files: BuilderFile[]): FileTreeNode[] {
  const root: FileTreeNode = { name: "/", children: [], isFolder: true };

  for (const file of files) {
    const parts = file.path.split("/");
    let current = root;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const isLast = i === parts.length - 1;

      if (isLast) {
        current.children.push({ name: part, children: [], isFolder: false, path: file.path });
      } else {
        let folder = current.children.find((c) => c.name === part && c.isFolder);
        if (!folder) {
          folder = { name: part, children: [], isFolder: true };
          current.children.push(folder);
        }
        current = folder;
      }
    }
  }

  return root.children;
}

export interface FileTreeNode {
  name: string;
  children: FileTreeNode[];
  isFolder: boolean;
  path?: string;
}

export function getLanguageFromPath(path: string): string {
  if (path.endsWith(".ts") || path.endsWith(".tsx")) return "typescript";
  if (path.endsWith(".js") || path.endsWith(".jsx")) return "javascript";
  if (path.endsWith(".css")) return "css";
  if (path.endsWith(".json")) return "json";
  if (path.endsWith(".html")) return "html";
  if (path.endsWith(".md")) return "markdown";
  return "plaintext";
}

export function getDefaultFiles(): BuilderFile[] {
  return [];
}
