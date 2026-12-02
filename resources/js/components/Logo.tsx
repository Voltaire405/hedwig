interface Props {
    alt: string;
    height: 32 | 64 | 96;
    className?: string;
}

const RATIO = 1515 / 350;

export default function Logo({ alt, height, className }: Props) {
    const srcSet = (format: 'webp' | 'png') =>
        [32, 64, 96]
            .filter((size) => size >= height)
            .map((size) => `/images/logo-${size}.${format} ${size / height}x`)
            .join(', ');

    return (
        <picture>
            <source type="image/webp" srcSet={srcSet('webp')} />
            <img
                src={`/images/logo-${height}.png`}
                srcSet={srcSet('png')}
                alt={alt}
                width={Math.round(height * RATIO)}
                height={height}
                className={className}
            />
        </picture>
    );
}
