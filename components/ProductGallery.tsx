'use client';

import { useState } from 'react';
import Image from 'next/image';
import PhotoViewer from '@/components/PhotoViewer';

type ProductGalleryProps = {
  images: string[];
  productName: string;
};

export default function ProductGallery({ images, productName }: ProductGalleryProps) {
  const [mainImage, setMainImage] = useState(images[0]);
  const [viewing, setViewing] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        onClick={() => setViewing(true)}
        aria-label={`Ampliar foto de ${productName}`}
        className="relative block aspect-[4/5] w-full cursor-zoom-in overflow-hidden rounded-[32px] border border-ink/10 bg-brand-900 shadow-soft"
      >
        <Image
          src={mainImage}
          alt={productName}
          fill
          className="object-cover"
          sizes="(max-width: 1024px) 100vw, 50vw"
        />
        <span className="absolute bottom-4 right-4 rounded-full bg-black/70 px-4 py-2 text-sm font-semibold text-white">Ampliar</span>
      </button>
      {viewing && <PhotoViewer src={mainImage} alt={productName} onClose={() => setViewing(false)} />}
      <div className="grid grid-cols-4 gap-4">
        {images.map((img, index) => (
          <div
            key={index}
            className={`relative aspect-square cursor-pointer overflow-hidden rounded-xl border-2 ${
              img === mainImage ? 'border-[#d12a18]' : 'border-ink/10'
            } transition hover:border-[#d12a18]/40`}
            onClick={() => setMainImage(img)}
          >
            <Image
              src={img}
              alt={`${productName} - vista ${index + 1}`}
              fill
              className="object-cover"
              sizes="25vw"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
