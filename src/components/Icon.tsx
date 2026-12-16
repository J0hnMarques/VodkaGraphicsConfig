import React from 'react';

export type IconName =
  | 'brand'
  | 'play'
  | 'stop'
  | 'settings'
  | 'palette'
  | 'console'
  | 'runtimes'
  | 'mods'
  | 'folder'
  | 'globe'
  | 'copy'
  | 'check'
  | 'shieldCheck'
  | 'chevron'
  | 'close'
  | 'spark'
  | 'refresh'
  | 'download'
  | 'upload'
  | 'info'
  | 'search'
  | 'revert'
  | 'save'
  | 'trash'
  | 'alert'
  | 'gpu'
  | 'cpu'
  | 'ram';

const FILLED: ReadonlySet<IconName> = new Set(['play', 'stop']);

const PATHS: Record<IconName, React.ReactNode> = {
  brand: (
    <>
      <rect x="2.2" y="2.2" width="11.6" height="11.6" rx="2.2" />
      <path d="M4.8 4.9 8 11l3.2-6.1" />
    </>
  ),
  play: <path d="M4.2 2.8a.6.6 0 0 1 .9-.52l8.1 4.8a.6.6 0 0 1 0 1.04l-8.1 4.8a.6.6 0 0 1-.9-.52V2.8Z" fill="currentColor" stroke="none" />,
  stop: <rect x="3.5" y="3.5" width="9" height="9" rx="1.2" fill="currentColor" stroke="none" />,
  settings: (
    <>
      <path d="M2.5 4.2h11M2.5 8h11M2.5 11.8h11" />
      <circle cx="5.5" cy="4.2" r="1.5" fill="var(--frame)" />
      <circle cx="10.5" cy="8" r="1.5" fill="var(--frame)" />
      <circle cx="6.8" cy="11.8" r="1.5" fill="var(--frame)" />
    </>
  ),
  palette: (
    <>
      <circle cx="8" cy="8" r="5.8" />
      <path d="M8 2.2a5.8 5.8 0 0 1 0 11.6V2.2Z" fill="currentColor" stroke="none" />
    </>
  ),
  console: (
    <>
      <rect x="2" y="2.5" width="12" height="11" rx="1.8" />
      <path d="M4.8 6.4 7 8.4l-2.2 2M8.4 10.4h2.8" />
    </>
  ),
  runtimes: (
    <>
      <path d="M8 2 13.5 5 8 8 2.5 5 8 2Z" />
      <path d="M2.5 8 8 11l5.5-3" />
      <path d="M2.5 11 8 14l5.5-3" />
    </>
  ),
  mods: <path d="M3 5.5h2.2a1.4 1.4 0 1 1 2.6 0H10v2.3a1.4 1.4 0 1 1 0 2.6V13H3V5.5Z" />,
  folder: <path d="M2 4.2A1.2 1.2 0 0 1 3.2 3h3l1.3 1.5h5.3A1.2 1.2 0 0 1 14 5.7v6.1a1.2 1.2 0 0 1-1.2 1.2H3.2A1.2 1.2 0 0 1 2 11.8V4.2Z" />,
  globe: (
    <>
      <circle cx="8" cy="8" r="5.8" />
      <path d="M2.4 8h11.2M8 2.2c3 3.2 3 8.4 0 11.6-3-3.2-3-8.4 0-11.6Z" />
    </>
  ),
  copy: (
    <>
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.2" />
      <path d="M10.5 5.5V3.7A1.2 1.2 0 0 0 9.3 2.5H3.7a1.2 1.2 0 0 0-1.2 1.2v5.6a1.2 1.2 0 0 0 1.2 1.2h1.8" />
    </>
  ),
  check: <path d="m3.5 8.4 3 3 6-6.4" strokeWidth={1.6} />,
  shieldCheck: (
    <>
      <path d="M8 2 13 4v4c0 3.1-2.1 5.1-5 6-2.9-.9-5-2.9-5-6V4l5-2Z" />
      <path d="m5.8 8.1 1.5 1.5 3.1-3.3" />
    </>
  ),
  chevron: <path d="m4.5 6.2 3.5 3.6 3.5-3.6" strokeWidth={1.5} />,
  close: <path d="m4.2 4.2 7.6 7.6M11.8 4.2l-7.6 7.6" strokeWidth={1.5} />,
  spark: <path d="M8 2.2v11.6M2.2 8h11.6M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6" />,
  refresh: (
    <>
      <path d="M13 8a5 5 0 1 1-1.3-3.4L13 6" />
      <path d="M13 2.8V6H9.8" />
    </>
  ),
  download: <path d="M8 2.5v7.8M5 7.5 8 10.6l3-3.1M3 13h10" />,
  upload: <path d="M8 10.5V2.7M5 5.6 8 2.5l3 3.1M3 13h10" />,
  info: (
    <>
      <circle cx="8" cy="8" r="5.8" />
      <path d="M8 7.3v3.5" />
      <circle cx="8" cy="5.1" r=".6" fill="currentColor" stroke="none" />
    </>
  ),
  search: (
    <>
      <circle cx="7.2" cy="7.2" r="4.5" />
      <path d="m10.8 10.8 2.8 2.8" />
    </>
  ),
  revert: (
    <>
      <path d="M4 5.5H10a3.5 3.5 0 1 1 0 7H6.5" />
      <path d="M6.2 3.2 3.8 5.5l2.4 2.3" />
    </>
  ),
  save: (
    <>
      <path d="M2.5 3h8.8l2.2 2.2v7.8h-11V3Z" />
      <path d="M5 3v3.4h5V3M5 13V9.4h6V13" />
    </>
  ),
  trash: (
    <>
      <path d="M2.8 4.4h10.4M6 4.4V2.8h4v1.6M4.2 4.4l.6 8.8h6.4l.6-8.8" />
      <path d="M6.6 6.8v4.2M9.4 6.8v4.2" />
    </>
  ),
  alert: (
    <>
      <path d="M8 2.4 14 13H2L8 2.4Z" />
      <path d="M8 6.5v3.2" />
      <circle cx="8" cy="11.4" r=".55" fill="currentColor" stroke="none" />
    </>
  ),
  gpu: (
    <>
      <rect x="2" y="3.4" width="12" height="9.2" rx="1.4" />
      <circle cx="6" cy="7" r="1.1" />
      <path d="m3 11.6 3-2.8 2.3 2 2-1.8 2.9 2.6" />
    </>
  ),
  cpu: (
    <>
      <rect x="4.2" y="4.2" width="7.6" height="7.6" rx="1.2" />
      <path d="M6.4 1.8v2.4M9.6 1.8v2.4M6.4 11.8v2.4M9.6 11.8v2.4M1.8 6.4h2.4M1.8 9.6h2.4M11.8 6.4h2.4M11.8 9.6h2.4" />
    </>
  ),
  ram: (
    <>
      <rect x="2" y="4.6" width="12" height="6.8" rx="1.2" />
      <path d="M4.6 11.4v2M7.1 11.4v2M8.9 11.4v2M11.4 11.4v2M4.6 7.2v1.6M7 7.2v1.6M9 7.2v1.6M11.4 7.2v1.6" />
    </>
  ),
};

interface IconProps extends Omit<React.SVGProps<SVGSVGElement>, 'name'> {
  name: IconName;
  size?: number;
}

/** Ícones SVG monoespaçados no estilo do launcher oficial (traço 1.4). */
export const Icon: React.FC<IconProps> = ({ name, size, className, ...props }) => (
  <svg
    viewBox="0 0 16 16"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth={FILLED.has(name) ? 0 : 1.4}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
    className={className}
    {...props}
  >
    {PATHS[name]}
  </svg>
);

export default Icon;
