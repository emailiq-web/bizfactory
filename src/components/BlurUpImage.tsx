import { useState, useRef, useEffect } from "react";
import { cn } from "../lib/utils";

interface BlurUpImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function BlurUpImage({ src, alt, className }: BlurUpImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (imgRef.current?.complete) setLoaded(true);
  }, []);

  return (
    <div className={cn("relative overflow-hidden bg-foreground/[0.02]", className)}>
      {!error && (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          onLoad={() => setLoaded(true)}
          onError={() => setError(true)}
          className={cn("w-full h-full object-cover img-blur-up", loaded && "loaded")}
          loading="lazy"
        />
      )}
      {error && (
        <div className="w-full h-full flex items-center justify-center text-foreground/20 text-sm">
          Image non disponible
        </div>
      )}
    </div>
  );
}