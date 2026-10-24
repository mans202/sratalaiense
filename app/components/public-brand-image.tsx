"use client";
import { useState } from "react";
export default function PublicBrandImage({
  src,
  fallback,
  alt,
  width,
  height,
  className,
  style,
}: {
  src: string;
  fallback?: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const current =
    src && !failed[src] ? src : fallback && !failed[fallback] ? fallback : null;
  if (!current)
    return alt ? (
      <span
        role="img"
        aria-label={alt + " — imagem indisponível"}
        className={className}
      >
        Imagem indisponível
      </span>
    ) : null;
  return (
    <img
      src={current}
      alt={alt}
      width={width}
      height={height}
      className={className}
      style={style}
      onError={() => setFailed((old) => ({ ...old, [current]: true }))}
    />
  );
}
