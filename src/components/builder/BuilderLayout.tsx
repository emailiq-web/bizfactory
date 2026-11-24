import { useState, type ReactNode } from "react";
import { cn } from "../../lib/utils";

export function BuilderLayout({ chat, editor, preview, toolbar }: {
  chat: ReactNode;
  editor: ReactNode;
  preview: ReactNode;
  toolbar: ReactNode;
}) {
  const [leftOpen] = useState(true);
  const [rightOpen] = useState(true);

  return (
    <div className="h-full flex flex-col">
      <div className="shrink-0">{toolbar}</div>
      <div className="flex-1 flex min-h-0">
        <div className={cn("flex flex-col min-h-0 border-r border-foreground/10 transition-all duration-200", leftOpen ? "w-[400px] min-w-[300px]" : "w-0 overflow-hidden")}>
          {chat}
        </div>
        <div className="flex-1 flex flex-col min-h-0 min-w-0">
          {editor}
        </div>
        <div className={cn("flex flex-col min-h-0 border-l border-foreground/10 transition-all duration-200", rightOpen ? "w-[500px] min-w-[300px]" : "w-0 overflow-hidden")}>
          {preview}
        </div>
      </div>
    </div>
  );
}
