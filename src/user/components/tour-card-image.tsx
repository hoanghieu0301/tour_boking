"use client";

import { useState } from "react";

export function TourCardImage({
  src,
  alt,
  gradient,
}: {
  src: string | null | undefined;
  alt: string;
  gradient: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`h-full w-full bg-gradient-to-br ${gradient} opacity-95`}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className="h-full w-full object-cover transition duration-500 ease-out group-hover:scale-105"
    />
  );
}
