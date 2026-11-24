import { useState } from "react";
import { Plus, Folder, Trash2, Clock, Rocket, X } from "lucide-react";
import { cn } from "../../lib/utils";
import type { BuilderProject } from "../../types/builder";

export function ProjectSidebar({ projects, currentProject, open, onSelect, onDelete, onCreate, onClose }: {
  projects: BuilderProject[];
  currentProject: BuilderProject | null;
  open: boolean;
  onSelect: (project: BuilderProject) => void;
  onDelete: (id: string) => void;
  onCreate: (name: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");

  if (!open) return null;

  return (
    <div className="w-72 border-r border-foreground/10 bg-foreground/[0.02] flex flex-col min-h-0">
      <div className="p-3 border-b border-foreground/10 flex items-center justify-between">
        <h3 className="text-xs font-semibold text-foreground/60 uppercase tracking-wider">Projects</h3>
        <button onClick={onClose} className="p-1 hover:bg-foreground/5 rounded transition text-foreground/50 hover:text-foreground">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-3 border-b border-foreground/10">
        <div className="flex gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="New project name..."
            className="flex-1 bg-foreground/5 border border-foreground/10 rounded-lg px-2 py-1.5 text-xs text-foreground placeholder:text-foreground/20 focus:outline-none focus:border-sky-500/50 transition"
            onKeyDown={(e) => {
              if (e.key === "Enter" && name.trim()) {
                onCreate(name.trim());
                setName("");
              }
            }}
          />
          <button
            onClick={() => { if (name.trim()) { onCreate(name.trim()); setName(""); } }}
            disabled={!name.trim()}
            className="p-1.5 rounded-lg bg-sky-500 hover:bg-sky-600 disabled:opacity-50 transition"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {projects.length === 0 && (
          <div className="text-center py-8 text-foreground/20 text-xs">
            <Folder className="w-6 h-6 mx-auto mb-2 opacity-50" />
            <p>No projects yet</p>
          </div>
        )}

        {projects.map((project) => (
          <div
            key={project.id}
            className={cn(
              "group flex items-center gap-2 px-2 py-2 rounded-lg cursor-pointer transition",
              currentProject?.id === project.id
                ? "bg-sky-500/10 text-sky-400"
                : "hover:bg-foreground/5 text-foreground/60 hover:text-foreground",
            )}
            onClick={() => onSelect(project)}
          >
            <Folder className="w-4 h-4 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium truncate">{project.name}</p>
              <div className="flex items-center gap-2 text-[10px] text-foreground/50">
                <Clock className="w-2.5 h-2.5" />
                <span>{new Date(project.updatedAt).toLocaleDateString()}</span>
                {project.deployedUrl && <Rocket className="w-2.5 h-2.5 text-emerald-400" />}
              </div>
            </div>
            <button
              onClick={(e) => { e.stopPropagation(); onDelete(project.id); }}
              className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-500/10 rounded transition"
            >
              <Trash2 className="w-3 h-3 text-red-400" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
