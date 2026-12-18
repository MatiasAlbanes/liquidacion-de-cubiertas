import React from 'react';

interface TireVisualProps {
  rim: string;
  category?: string;
  outOfStock?: boolean;
  size?: 'card' | 'thumb';
}

/**
 * Clean graphic tire & alloy wheel emblem.
 * Varies tread depth and rim spoke geometry by category and rim size
 * so cards stay visually distinct without generic stock/AI photos.
 */
export const TireVisual: React.FC<TireVisualProps> = ({
  rim,
  category = 'Auto',
  outOfStock = false,
  size = 'card',
}) => {
  const isSuv = category.toLowerCase().includes('suv');
  const rimNumber = parseInt(rim.replace(/\D/g, ''), 10) || 15;
  const spokeCount = isSuv ? 6 : rimNumber <= 14 ? 4 : rimNumber === 15 ? 5 : 7;

  const spokes = Array.from({ length: spokeCount }, (_, i) => {
    const angle = (i * 360) / spokeCount - 90;
    const rad = (angle * Math.PI) / 180;
    const x1 = 40 + Math.cos(rad) * 11;
    const y1 = 40 + Math.sin(rad) * 11;
    const x2 = 40 + Math.cos(rad) * 21.5;
    const y2 = 40 + Math.sin(rad) * 21.5;
    return { x1, y1, x2, y2 };
  });

  const tireColor = outOfStock ? '#6b7280' : '#1f2329';
  const treadStroke = outOfStock ? '#9ca3af' : isSuv ? '#374151' : '#323842';
  const rimOuter = outOfStock ? '#e5e7eb' : '#f3f4f6';
  const spokeColor = outOfStock ? '#9ca3af' : '#64748b';

  return (
    <svg
      className={size === 'thumb' ? 'tire-svg-thumb' : 'tire-svg-card'}
      viewBox="0 0 80 80"
      role="img"
      aria-label={`Cubierta rodado ${rim}`}
    >
      {/* Outer rubber sidewall */}
      <circle cx="40" cy="40" r="37" fill={tireColor} />

      {/* Tread shoulder pattern — chunkier for SUV */}
      <circle
        cx="40"
        cy="40"
        r="34"
        fill="none"
        stroke={treadStroke}
        strokeWidth={isSuv ? '4' : '2.8'}
        strokeDasharray={isSuv ? '6 3.5' : '4.5 3.5'}
      />

      {/* Sidewall detail ring */}
      <circle
        cx="40"
        cy="40"
        r="27"
        fill="none"
        stroke={outOfStock ? '#9ca3af' : '#3f4652'}
        strokeWidth="1"
      />

      {/* Alloy wheel well */}
      <circle cx="40" cy="40" r="22.5" fill={rimOuter} stroke="#111827" strokeWidth="1.4" />

      {/* Spokes */}
      {spokes.map((s, idx) => (
        <line
          key={idx}
          x1={s.x1}
          y1={s.y1}
          x2={s.x2}
          y2={s.y2}
          stroke={spokeColor}
          strokeWidth={isSuv ? '3.2' : '2.4'}
          strokeLinecap="round"
        />
      ))}

      {/* Center cap */}
      <circle cx="40" cy="40" r="12.5" fill="#ffffff" stroke="#d1d5db" strokeWidth="1.2" />

      {/* Rim marking */}
      <text
        x="40"
        y="44.2"
        textAnchor="middle"
        fill="#111827"
        fontFamily="'Barlow Condensed', sans-serif"
        fontWeight="800"
        fontSize="13.5"
        letterSpacing="0.02em"
      >
        {rim}
      </text>
    </svg>
  );
};
