"use client";

import React from "react";
import {
  DEFAULT_BORDERS,
  DEFAULT_COLORS,
  DEFAULT_FONTS,
  DEFAULT_MEDIA,
} from "../properties";

export interface ImageContent {
  src?: string;
  alt?: string;
  caption?: string;
  fit?: "cover" | "contain";
  accentFrame?: boolean;
  borderRadius?: number;
}

export function ImageBlock({
  src,
  alt = DEFAULT_MEDIA.image.defaultAlt,
  caption,
  fit = DEFAULT_MEDIA.image.fit,
  accentFrame = DEFAULT_MEDIA.image.accentFrame,
  borderRadius = DEFAULT_MEDIA.image.borderRadius,
}: ImageContent) {
  return (
    <div className="w-full h-full flex flex-col overflow-hidden">
      <div
        className="relative flex-1 min-h-0 w-full overflow-hidden flex items-center justify-center"
        style={{
          backgroundColor: DEFAULT_MEDIA.image.backgroundColor,
          borderRadius,
          ...(accentFrame
            ? {
                borderBottom: `${DEFAULT_BORDERS.image.accentBottomWidth}px solid ${DEFAULT_MEDIA.image.accentBorderColor}`,
              }
            : {
                border: `${DEFAULT_BORDERS.image.borderWidth}px solid ${DEFAULT_MEDIA.image.borderColor}`,
              }),
        }}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={alt}
            className="w-full h-full"
            style={{ objectFit: fit }}
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-center p-8 gap-3">
            <div
              className="w-16 h-16 flex items-center justify-center"
              style={{
                backgroundColor: DEFAULT_MEDIA.image.placeholderBg,
                color: DEFAULT_MEDIA.image.placeholderColor,
                fontSize: DEFAULT_FONTS.sizes.image.placeholderIcon,
              }}
            >
              ⬚
            </div>
            <span
              style={{
                fontSize: DEFAULT_FONTS.sizes.image.placeholderLabel,
                fontWeight: DEFAULT_FONTS.weights.semibold,
                color: DEFAULT_COLORS.textMuted,
              }}
            >
              {alt}
            </span>
          </div>
        )}
      </div>

      {caption && (
        <p
          className="mt-2.5 text-left shrink-0"
          style={{
            fontSize: DEFAULT_FONTS.sizes.image.caption,
            color: DEFAULT_COLORS.textMuted,
          }}
        >
          {caption}
        </p>
      )}
    </div>
  );
}

export default ImageBlock;
