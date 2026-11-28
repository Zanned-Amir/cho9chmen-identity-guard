import { cva, type VariantProps } from "class-variance-authority";
import { DefaultImage } from "@/assets/svg";

const mediaVariants = cva(
  "bg-background-subtle rounded-xl flex items-center justify-center overflow-hidden",
  {
    variants: {
      ratio: {
        square: "aspect-square",
        "4-3": "aspect-4/3",
        "16-9": "aspect-video",
      },
    },
    defaultVariants: {
      ratio: "square",
    },
  },
);

interface MediaPlaceholderProps extends VariantProps<typeof mediaVariants> {
  src?: string;
  alt?: string;
  className?: string;
}

export function MediaPlaceholder({
  ratio,
  src,
  alt = "",
  className,
}: MediaPlaceholderProps) {
  if (src) {
    return (
      <div className={mediaVariants({ ratio, className })}>
        <img src={src} alt={alt} className="w-full h-full object-cover" />
      </div>
    );
  }

  return (
    <div className={mediaVariants({ ratio, className })}>
      <DefaultImage className="h-28 w-28" />
    </div>
  );
}
