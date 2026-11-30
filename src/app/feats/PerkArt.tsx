import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';

const MASK_SIZE = 256;
const maskCache = new Map<string, string>();

/**
 * Flattens the artwork (white background, then the SVG on top) and turns each pixel's
 * darkness into alpha: black becomes opaque, white becomes transparent.
 * The result is a PNG data URL used as a mask, so the art takes the primary color.
 */
function buildMask(url: string): Promise<string> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            const scale = MASK_SIZE / Math.max(img.naturalWidth, img.naturalHeight);
            const width = Math.round(img.naturalWidth * scale);
            const height = Math.round(img.naturalHeight * scale);

            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
                reject(new Error('2D canvas not available'));
                return;
            }

            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, width, height);
            ctx.drawImage(img, 0, 0, width, height);

            const image = ctx.getImageData(0, 0, width, height);
            const px = image.data;
            for (let i = 0; i < px.length; i += 4) {
                const lum = ((px[i] ?? 0) + (px[i + 1] ?? 0) + (px[i + 2] ?? 0)) / 3;
                px[i] = 0;
                px[i + 1] = 0;
                px[i + 2] = 0;
                px[i + 3] = 255 - lum;
            }
            ctx.putImageData(image, 0, 0);
            resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = () => reject(new Error(`Cannot load ${url}`));
        img.src = url;
    });
}

/**
 * Perk artwork drawn as a themed mask, like the other SVG icons, so it follows the primary color.
 * Meant to be floated inside a description: the text wraps around it.
 */
export function PerkArt({
    id,
    size = 'large',
}: Readonly<{ id: string; size?: 'large' | 'small' }>) {
    // Artwork files are named after the perk id: public/img/perks/<perkId>.svg
    const url = `/img/perks/${id}.svg`;

    const [mask, setMask] = useState<string | undefined>(() =>
        url ? maskCache.get(url) : undefined,
    );

    useEffect(() => {
        if (!url || maskCache.has(url)) {
            return;
        }
        let cancelled = false;
        buildMask(url)
            .then(data => {
                maskCache.set(url, data);
                if (!cancelled) {
                    setMask(data);
                }
            })
            .catch(() => {
                // Without a mask the artwork is simply not shown
            });
        return () => {
            cancelled = true;
        };
    }, [url]);

    if (!url || !mask) {
        return null;
    }

    return (
        <div
            className={`perk-art themed-svg${size === 'small' ? ' perk-art--small' : ''}`}
            style={{ '--image-url': `url("${mask}")` } as CSSProperties}
            aria-hidden="true"
        />
    );
}
