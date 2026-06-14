import type { FC } from "react";

interface Types {
  firstLetter?: string;
  width?: number;
  height?: number;
  textSize?: string;
  className?: string;
  textColor?: string;
}

/** Tailwind spacing scale: n → n × 0.25rem (e.g. 10 → 2.5rem / 40px). */
function spacingToRem(n: number): string {
  return `${n * 0.25}rem`;
}

export const TextShowOnProfile: FC<Types> = ({
  firstLetter,
  width,
  height,
  textSize,
  className,
  textColor,
}) => {
  const textClass = textSize
    ? textSize.startsWith("text-")
      ? textSize
      : `text-${textSize}`
    : "text-sm";

  /** Inline size whenever props say so, or when there is no custom wrapper class (parent may use Tailwind w/h only). */
  const dimensionStyle =
    width != null || height != null
      ? {
          width: spacingToRem(width ?? 10),
          height: spacingToRem(height ?? width ?? 10),
        }
      : className == null
        ? {
            width: spacingToRem(10),
            height: spacingToRem(10),
          }
        : undefined;

  const rootClass =
    className != null
      ? `flex shrink-0 items-center justify-center ${className}`
      : "flex shrink-0 items-center justify-center rounded-full border border-white bg-[#3F51B5]";

  return (
    <div style={dimensionStyle} className={rootClass}>
      <span
        className={`flex h-full w-full items-center justify-center font-semibold leading-none ${textClass} ${textColor ?? "text-white"}`}
      >
        {firstLetter}
      </span>
    </div>
  );
};
