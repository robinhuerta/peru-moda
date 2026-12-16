'use client';

import { useEffect, useRef, useState } from 'react';

// Foto a pantalla completa. Un toque en la foto la acerca en ese punto; otro la aleja.
export default function PhotoViewer({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  const toggleZoom = (e: React.MouseEvent<HTMLImageElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width;
    const y = (e.clientY - box.top) / box.height;
    const next = !zoomed;
    setZoomed(next);
    if (next) {
      requestAnimationFrame(() => {
        const area = areaRef.current;
        area?.scrollTo(x * area.scrollWidth - area.clientWidth / 2, y * area.scrollHeight - area.clientHeight / 2);
      });
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-label={`Foto ampliada de ${alt}`}
      className="m-0 h-[100dvh] max-h-none w-screen max-w-none bg-black/95 p-0 backdrop:bg-black/80"
    >
      <div
        ref={areaRef}
        onClick={(e) => e.target === e.currentTarget && onClose()}
        className={`h-full w-full overflow-auto ${zoomed ? '' : 'flex items-center justify-center'}`}
      >
        {/* Se usa la foto original, sin comprimir, para ver los detalles. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          onClick={toggleZoom}
          className={zoomed ? 'h-[250%] w-[250%] max-w-none cursor-zoom-out object-contain' : 'h-full w-full cursor-zoom-in object-contain'}
        />
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar foto"
        className="fixed right-4 top-4 flex h-12 w-12 items-center justify-center rounded-full bg-black/70 text-2xl text-white transition hover:bg-black"
      >
        ×
      </button>
    </dialog>
  );
}
