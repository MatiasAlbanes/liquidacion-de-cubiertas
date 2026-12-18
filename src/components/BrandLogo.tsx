import React, { useState } from 'react';

interface BrandLogoProps {
  brand: string;
  size?: 'sm' | 'md' | 'lg';
}

interface LogoAsset {
  src: string;
  alt: string;
  variant: 'fate' | 'dunlop' | 'kumho' | 'triangle' | 'firemax';
  width: number;
  height: number;
}

const BASE = import.meta.env.BASE_URL || './';

const BRAND_LOGOS: Record<string, LogoAsset> = {
  fate: {
    src: `${BASE}logos/fate.png`,
    alt: 'Fate',
    variant: 'fate',
    width: 601,
    height: 225,
  },
  dunlop: {
    src: `${BASE}logos/dunlop.svg`,
    alt: 'Dunlop',
    variant: 'dunlop',
    width: 173,
    height: 37,
  },
  kumo: {
    src: `${BASE}logos/kumho.svg`,
    alt: 'Kumho Tire',
    variant: 'kumho',
    width: 179,
    height: 47,
  },
  kumho: {
    src: `${BASE}logos/kumho.svg`,
    alt: 'Kumho Tire',
    variant: 'kumho',
    width: 179,
    height: 47,
  },
  triangle: {
    src: `${BASE}logos/triangle.svg`,
    alt: 'Triangle Tyre',
    variant: 'triangle',
    width: 75,
    height: 6,
  },
  firemax: {
    src: `${BASE}logos/firemax.png`,
    alt: 'Firemax',
    variant: 'firemax',
    width: 417,
    height: 73,
  },
};

export function resolveBrandLogo(brand: string): LogoAsset | null {
  const normalized = brand
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (BRAND_LOGOS[normalized]) return BRAND_LOGOS[normalized];
  if (normalized.includes('fate')) return BRAND_LOGOS.fate;
  if (normalized.includes('dunlop')) return BRAND_LOGOS.dunlop;
  if (normalized.includes('kumho') || normalized.includes('kumo')) return BRAND_LOGOS.kumho;
  if (normalized.includes('triangle')) return BRAND_LOGOS.triangle;
  if (normalized.includes('firemax')) return BRAND_LOGOS.firemax;
  return null;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ brand, size = 'md' }) => {
  const [failed, setFailed] = useState(false);
  const asset = resolveBrandLogo(brand);

  if (!asset || failed) {
    return <span className="product-brand-kicker">{brand}</span>;
  }

  return (
    <span className={`brand-logo-wrap brand-logo-${size} brand-logo-${asset.variant}`}>
      <img
        src={asset.src}
        alt={asset.alt}
        width={asset.width}
        height={asset.height}
        className="brand-logo-img"
        decoding="async"
        onError={() => setFailed(true)}
      />
    </span>
  );
};
