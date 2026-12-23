import React from 'react';

export type ValoLogoVariant = 'horizontal' | 'symbol' | 'symbol-16';

export interface ValoLogoProps extends Omit<React.SVGProps<SVGSVGElement>, 'children'> {
  /**
   * - `horizontal`: assinatura completa (mínimo 24px de altura; `viewBox="0 0 153 56"`)
   * - `symbol`: símbolo isolado (`viewBox="0 0 64 64"`)
   * - `symbol-16`: versão óptica exclusiva para renderização em `16×16px` (`viewBox="0 0 16 16"`)
   */
  variant?: ValoLogoVariant;
  title?: string;
}

const HORIZONTAL_SYMBOL_TOP_PATH =
  'M0 14A10 10 0 0 1 10 4H38A10 10 0 0 1 48 14V16L12 52H10A10 10 0 0 1 0 42Z';
const HORIZONTAL_SYMBOL_BOTTOM_PATH = 'M48 24V42A10 10 0 0 1 38 52H20Z';
const HORIZONTAL_WORDMARK_PATH =
  'M81.14 43.36L73.26 43.36L62 12.12L68.90 12.12L77.22 35.84L85.54 12.12L92.44 12.12L81.14 43.36M99.09 43.89Q95.44 43.89 93.13 42.19Q90.82 40.50 90.82 37.46Q90.82 34.34 92.77 32.65Q94.73 30.95 98.56 30.16L106.17 28.66Q106.17 26.38 105.14 25.21Q104.10 24.04 102.17 24.04Q100.28 24.04 99.22 24.90Q98.16 25.76 97.86 27.43L91.21 27.12Q91.87 23.25 94.71 21.25Q97.55 19.25 102.17 19.25Q107.45 19.25 110.11 21.76Q112.77 24.26 112.77 29.10L112.77 37.16Q112.77 38.17 113.10 38.50Q113.43 38.83 114.09 38.83L114.75 38.83L114.75 43.36Q114.44 43.45 113.76 43.54Q113.08 43.62 112.42 43.62Q111.01 43.62 109.80 43.14Q108.59 42.66 107.84 41.49Q107.10 40.32 107.10 38.17L107.67 38.61Q107.23 40.19 106.11 41.38Q104.98 42.57 103.20 43.23Q101.42 43.89 99.09 43.89M100.67 39.36Q102.30 39.36 103.53 38.72Q104.76 38.08 105.47 36.85Q106.17 35.62 106.17 33.94L106.17 32.80L100.80 33.94Q99.22 34.25 98.41 34.98Q97.59 35.70 97.59 36.85Q97.59 38.04 98.38 38.70Q99.18 39.36 100.67 39.36M126.46 43.36L122.54 43.36Q119.64 43.36 118.01 41.91Q116.38 40.46 116.38 37.20L116.38 12.12L122.98 12.12L122.98 36.50Q122.98 37.55 123.46 37.99Q123.95 38.43 124.87 38.43L126.46 38.43L126.46 43.36M139 43.89Q135.39 43.89 132.70 42.37Q130.02 40.85 128.52 38.08Q127.03 35.31 127.03 31.57Q127.03 27.83 128.52 25.08Q130.02 22.33 132.70 20.79Q135.39 19.25 139 19.25Q142.60 19.25 145.29 20.79Q147.97 22.33 149.47 25.08Q150.96 27.83 150.96 31.57Q150.96 35.31 149.47 38.08Q147.97 40.85 145.29 42.37Q142.60 43.89 139 43.89M139 38.83Q141.46 38.83 142.82 36.91Q144.19 35 144.19 31.57Q144.19 28.14 142.82 26.22Q141.46 24.31 139 24.31Q136.53 24.31 135.17 26.22Q133.80 28.14 133.80 31.57Q133.80 35 135.17 36.91Q136.53 38.83 139 38.83M136.22 17.36L131.60 17.36L135.83 10.62L142.16 10.62L146.39 17.36L141.77 17.36L138.34 12.52L139.66 12.52';

const SYMBOL_TOP_PATH =
  'M8 18A10 10 0 0 1 18 8H46A10 10 0 0 1 56 18V20L20 56H18A10 10 0 0 1 8 46Z';
const SYMBOL_BOTTOM_PATH = 'M56 28V46A10 10 0 0 1 46 56H28Z';

const SYMBOL_16_TOP_PATH =
  'M1 4A3 3 0 0 1 4 1H12A3 3 0 0 1 15 4V4.5L4.5 15H4A3 3 0 0 1 1 12Z';
const SYMBOL_16_BOTTOM_PATH = 'M15 7.2V12A3 3 0 0 1 12 15H7.2Z';

export function ValoLogo({
  variant = 'horizontal',
  title,
  className = '',
  ...rest
}: ValoLogoProps) {
  if (variant === 'symbol-16') {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 16 16"
        width={16}
        height={16}
        fill="none"
        className={className}
        {...rest}
      >
        {title && <title>{title}</title>}
        <path d={SYMBOL_16_TOP_PATH} className="fill-brand" />
        <path d={SYMBOL_16_BOTTOM_PATH} className="fill-brand" />
      </svg>
    );
  }

  if (variant === 'symbol') {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        fill="none"
        className={className}
        {...rest}
      >
        {title && <title>{title}</title>}
        <path d={SYMBOL_TOP_PATH} className="fill-brand" />
        <path d={SYMBOL_BOTTOM_PATH} className="fill-brand" />
      </svg>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 153 56"
      fill="none"
      className={className}
      {...rest}
    >
      {title && <title>{title}</title>}
      <path d={HORIZONTAL_SYMBOL_TOP_PATH} className="fill-brand" />
      <path d={HORIZONTAL_SYMBOL_BOTTOM_PATH} className="fill-brand" />
      <path d={HORIZONTAL_WORDMARK_PATH} className="fill-primary" />
    </svg>
  );
}
