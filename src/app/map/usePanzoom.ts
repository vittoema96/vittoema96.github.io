import { useEffect, useRef } from 'react';
import Panzoom, { type PanzoomObject } from '@panzoom/panzoom';

/** Zoom step of the wheel (and of the pinch outside a pinch: see below). */
const STEP = 0.6;
const MARKER_CLASS = 'map-marker';

export const usePanzoom = () => {
    const mapRef = useRef<HTMLDivElement>(null);
    const panzoomRef = useRef<PanzoomObject | null>(null);

    useEffect(() => {
        const el = mapRef.current;
        const parent = el?.parentElement;
        if (!el || !parent) {
            return;
        }

        const panzoom = Panzoom(el, {
            maxScale: 15,
            contain: 'outside',
            excludeClass: MARKER_CLASS,
            step: STEP,
        });

        // The library's pinch is linear: it adds (finger distance change × step / 80) to the scale,
        // so the same pinch zooms less and less as the scale grows. With step = 80 × scale / the
        // fingers' distance when the second finger lands, the scale follows the ratio of the
        // distances instead, like a native pinch (and like the wheel, which multiplies).
        const fingers = new Map<number, { x: number; y: number }>();
        const handleDown = (event: PointerEvent) => {
            if ((event.target as Element | null)?.closest(`.${MARKER_CLASS}`)) {
                return;
            }
            // The first finger of a new gesture: forget any finger whose release was missed
            if (event.isPrimary) {
                fingers.clear();
            }
            fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
            const [a, b] = [...fingers.values()];
            if (fingers.size === 2 && a && b) {
                const distance = Math.hypot(a.x - b.x, a.y - b.y);
                if (distance > 0) {
                    panzoom.setOptions({ step: (80 * panzoom.getScale()) / distance });
                }
            }
        };
        const handleUp = (event: PointerEvent) => {
            fingers.delete(event.pointerId);
            if (fingers.size < 2) {
                panzoom.setOptions({ step: STEP });
            }
        };
        el.addEventListener('pointerdown', handleDown);
        document.addEventListener('pointerup', handleUp);
        document.addEventListener('pointercancel', handleUp);

        panzoomRef.current = panzoom;
        const handleWheel = (event: WheelEvent) => panzoom.zoomWithWheel(event);
        parent.addEventListener('wheel', handleWheel, { passive: false });

        let frame: number | undefined;
        const resizeObserver = new ResizeObserver(() => {
            panzoom.zoom(panzoom.getScale(), { animate: false });
            if (frame !== undefined) {
                cancelAnimationFrame(frame);
            }
            // Constrain the pan after the resized zoom transform has been applied.
            frame = requestAnimationFrame(() => {
                const { x, y } = panzoom.getPan();
                panzoom.pan(x, y, { animate: false });
            });
        });
        resizeObserver.observe(parent);

        return () => {
            resizeObserver.disconnect();
            if (frame !== undefined) {
                cancelAnimationFrame(frame);
            }
            parent.removeEventListener('wheel', handleWheel);
            el.removeEventListener('pointerdown', handleDown);
            document.removeEventListener('pointerup', handleUp);
            document.removeEventListener('pointercancel', handleUp);
            panzoom.destroy();
            panzoomRef.current = null;
        };
    }, []);

    return { mapRef, panzoomRef };
};
