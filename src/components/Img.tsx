/**
 * Image du site : passe par next/image (redimensionnement, formats modernes) avec dimensions
 * réservées pour éviter les décalages de mise en page (CLS).
 */
import Image from "next/image";

type Props = {
  src: string;
  alt: string;
  width?: number | null;
  height?: number | null;
  sizes?: string;
  priority?: boolean;
  className?: string;
};

/**
 * Image optimisée. Les dimensions viennent de la base : pas de décalage de mise en page (CLS).
 * Une URL externe non déclarée dans next.config (images.remotePatterns) est servie telle quelle.
 */
export default function Img({ src, alt, width, height, sizes, priority, className }: Props) {
  const w = width && width > 0 ? width : 1200;
  const h = height && height > 0 ? height : 675;
  const local = src.startsWith("/");
  return (
    <Image
      src={src}
      alt={alt}
      width={w}
      height={h}
      sizes={sizes ?? "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"}
      priority={priority}
      unoptimized={!local && !process.env.S3_PUBLIC_BASE_URL}
      className={className}
    />
  );
}
