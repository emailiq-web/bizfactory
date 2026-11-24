import { useState, useEffect, useRef, useCallback } from "react";
import { Monitor, Smartphone, ExternalLink, Loader2, Eye, RefreshCw, AlertCircle, Wifi, WifiOff } from "lucide-react";
import { cn } from "../../lib/utils";

export function PreviewPanel({ url, loading, mode, error, onModeChange, onRefresh }: {
  url: string | null;
  loading: boolean;
  mode: "desktop" | "mobile";
  error: string | null;
  onModeChange: (mode: "desktop" | "mobile") => void;
  onRefresh: () => void;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [iframeLoading, setIframeLoading] = useState(false);
  const [iframeError, setIframeError] = useState(false);
  const handleIframeLoad = useCallback(() => {
    setIframeLoading(false);
    setIframeError(false);
  }, []);

  const handleIframeError = useCallback(() => {
    setIframeLoading(false);
    setIframeError(true);
  }, []);

  useEffect(() => {
    if (url) {
      setIframeLoading(true);
      setIframeError(false);
    }
  }, [url]);

  const handleRefresh = () => {
    if (iframeRef.current && url) {
      iframeRef.current.src = url;
    }
    setIframeLoading(true);
    setIframeError(false);
    onRefresh();
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center text-foreground/50">
        <div className="text-center">
          <div className="relative w-16 h-16 mx-auto mb-4">
            <Loader2 className="w-16 h-16 animate-spin text-sky-400/50" />
            <div className="absolute inset-0 flex items-center justify-center">
              <Eye className="w-6 h-6 text-sky-400" />
            </div>
          </div>
          <p className="text-sm font-medium">Starting preview...</p>
          <p className="text-xs text-foreground/50 mt-1">Setting up sandbox environment</p>
        </div>
      </div>
    );
  }

  if (!url) {
    return (
      <div className="flex-1 flex items-center justify-center text-foreground/20">
        <div className="text-center">
          <div className="w-16 h-16 rounded-2xl bg-foreground/5 border border-foreground/10 flex items-center justify-center mx-auto mb-4">
            <Eye className="w-8 h-8" />
          </div>
          <p className="text-sm text-foreground/60">Preview will appear here</p>
          <p className="text-xs text-foreground/20 mt-1 max-w-[200px] mx-auto">
            Generate an app with AI, then run it to see the live preview
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center max-w-xs">
          <AlertCircle className="w-10 h-10 text-red-400 mx-auto mb-3" />
          <p className="text-sm text-red-400 font-medium mb-1">Preview Error</p>
          <p className="text-xs text-foreground/50">{error}</p>
          <button
            onClick={handleRefresh}
            className="mt-4 px-4 py-2 rounded-lg bg-foreground/5 hover:bg-foreground/10 text-xs transition"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-foreground/10 bg-foreground/[0.02] shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex gap-1 bg-foreground/5 rounded-lg p-0.5">
            <button
              onClick={() => onModeChange("desktop")}
              className={cn("p-1.5 rounded-md transition", mode === "desktop" ? "bg-sky-500/20 text-sky-400" : "text-foreground/50 hover:text-foreground/60")}
              title="Desktop"
            >
              <Monitor className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onModeChange("mobile")}
              className={cn("p-1.5 rounded-md transition", mode === "mobile" ? "bg-sky-500/20 text-sky-400" : "text-foreground/50 hover:text-foreground/60")}
              title="Mobile"
            >
              <Smartphone className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-1.5 text-[10px]">
            {iframeError ? (
              <span className="flex items-center gap-1 text-red-400">
                <WifiOff className="w-3 h-3" /> Connection lost
              </span>
            ) : iframeLoading ? (
              <span className="flex items-center gap-1 text-yellow-400">
                <Loader2 className="w-3 h-3 animate-spin" /> Loading...
              </span>
            ) : (
              <span className="flex items-center gap-1 text-emerald-400">
                <Wifi className="w-3 h-3" /> Live
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={handleRefresh}
            className="p-1.5 rounded-md text-foreground/50 hover:text-foreground hover:bg-foreground/5 transition"
            title="Refresh"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1.5 rounded-md text-foreground/50 hover:text-foreground hover:bg-foreground/5 transition"
            title="Open in new tab"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      <div className={cn("flex-1 min-h-0 bg-foreground/5 relative", mode === "mobile" ? "max-w-[375px] mx-auto my-2 rounded-lg overflow-hidden border border-foreground/10" : "")}>
        {iframeLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/30 z-10">
            <Loader2 className="w-6 h-6 animate-spin text-sky-400" />
          </div>
        )}
        <iframe
          ref={iframeRef}
          src={url}
          className="w-full h-full border-0"
          title="Preview"
          sandbox="allow-scripts allow-same-origin"
          onLoad={handleIframeLoad}
          onError={handleIframeError}
        />
      </div>
    </div>
  );
}
