import React from 'react';

const SHAPES: Record<string, string> = {
  grid: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>',
  users: '<path d="M16 19v-1.2a3.8 3.8 0 0 0-3.8-3.8H6.8A3.8 3.8 0 0 0 3 17.8V19"/><circle cx="9.5" cy="7.5" r="3.2"/><path d="M21 19v-1a3 3 0 0 0-2.5-3"/><path d="M15.8 4.4a3.2 3.2 0 0 1 0 6.2"/>',
  groups: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="11" r="2.1"/><circle cx="15.5" cy="11.5" r="1.7"/><path d="M5.8 16.5a3.5 3.5 0 0 1 6.4 0"/><path d="M13 16.5a2.8 2.8 0 0 1 5.2 0"/>',
  friends: '<path d="M15 19v-1.2a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 3 17.8V19"/><circle cx="9" cy="7.5" r="3"/><path d="M19 8v6M16 11h6"/>',
  receipt: '<path d="M6 3h12v18l-2.5-1.7L13 21l-2.5-1.7L8 21l-2-1.7V3Z"/><path d="M9.5 8.5h5M9.5 12h5M9.5 15.5h3.5"/>',
  scale: '<path d="M12 4v16M7 20h10M4 8h16"/><path d="M6 8l-2.5 5h5L6 8Z"/><path d="M18 8l-2.5 5h5L18 8Z"/>',
  exchange: '<path d="M7 7h12l-3-3M17 17H5l3 3"/><path d="M17 10l2-3M5 17l2-3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.2l3.3 2"/>',
  chart: '<path d="M4 19.5h16"/><rect x="6" y="12" width="3" height="5" rx="1"/><rect x="10.8" y="8" width="3" height="9" rx="1"/><rect x="15.5" y="5" width="3" height="12" rx="1"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2M12 18.5v2M4.8 7.8l1.7 1M17.5 15.2l1.7 1M4.8 16.2l1.7-1M17.5 8.8l1.7-1M3.5 12h2M18.5 12h2"/>',
  spark: '<path d="M12 3l2.1 5.9L20 11l-5.9 2.1L12 19l-2.1-5.9L4 11l5.9-2.1L12 3Z"/>',
  more: '<circle cx="6.5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="17.5" cy="12" r="1.4"/>',
  'more-horizontal': '<circle cx="6.5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="17.5" cy="12" r="1.4"/>',
  chevrons: '<path d="m14 7-5 5 5 5M19 7l-5 5 5 5"/>',
  search: '<circle cx="11" cy="11" r="6.8"/><path d="m16.2 16.2 4.3 4.3"/>',
  bell: '<path d="M6.8 10a5.2 5.2 0 1 1 10.4 0c0 4.5 1.8 6 1.8 6H5s1.8-1.5 1.8-6Z"/><path d="M10.2 19a2 2 0 0 0 3.6 0"/>',
  'chevron-down': '<path d="m7 10 5 5 5-5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M15 12.5h6"/><circle cx="15" cy="12.5" r=".7"/>',
  coin: '<circle cx="12" cy="12" r="8.5"/><path d="M9.5 9.2h4.2M9.5 12h4.2M11 9.2v6.6l3-2.5"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2.2"/><path d="M8 3.5V7M16 3.5V7M4 10h16"/>',
  arrow: '<path d="M5 12h14M14 7l5 5-5 5"/>',
  upRight: '<path d="M7 17 17 7M8 7h9v9"/>',
  sliders: '<path d="M4 8h16M4 16h16"/><circle cx="9" cy="8" r="2.2"/><circle cx="15" cy="16" r="2.2"/>',
  edit: '<path d="m4 20 4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z"/>',
  trash: '<path d="M5 7h14M9.5 7V4.5h5V7M7.5 7l.8 12.5h7.4L16.5 7"/>',
  download: '<path d="M12 4v11M8 11l4 4 4-4M5 19h14"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2"/>',
  check: '<path d="m5 12.5 4.2 4.2L19 7"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/>',
  'check-circle': '<circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/>',
  heart: '<path d="M20.8 8.8c0 5.3-8.8 11-8.8 11s-8.8-5.7-8.8-11A4.8 4.8 0 0 1 12 6a4.8 4.8 0 0 1 8.8 2.8Z"/>',
  'arrow-up-right': '<path d="M7 17 17 7M8 7h9v9"/>',
  'arrow-down-left': '<path d="M7 7 17 17M8 17h9V8"/>',
  'circle-plus': '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  'circle-check': '<circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/>',
  'user-check': '<path d="M16 21v-1.2a3.8 3.8 0 0 0-3.8-3.8H6.8A3.8 3.8 0 0 0 3 19.8V21"/><circle cx="9.5" cy="8.5" r="3.2"/><path d="m16 11 2 2 4-4"/>',
  'log-out': '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l2-2a5 5 0 0 0-7.07-7.07l-1.15 1.15"/><path d="M14 11a5 5 0 0 0-7.54-.54l-2 2a5 5 0 0 0 7.07 7.07l1.15-1.15"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>',
  camera: '<path d="M4 7h3l2-2h6l2 2h3v12H4V7Z"/><circle cx="12" cy="13" r="3.5"/>',
  // Category icons
  food: '<path d="M7 4v7.5a2 2 0 0 0 4 0V4M9 13.5V20M16.5 4v16M16.5 4c1.9 1.6 2.5 3.6 2.5 6.5h-2.5"/>',
  stay: '<path d="M4 18V9.5L12 4l8 5.5V18H4Z"/><path d="M9.5 18v-5h5v5"/>',
  transport: '<path d="M5 15V9.5L7.5 6h9L19 9.5V15"/><path d="M4 15h16v2.5H4z"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/>',
  tickets: '<path d="M4 7h16v3.5a1.6 1.6 0 0 0 0 3.2V17H4v-3.3a1.6 1.6 0 0 0 0-3.2V7Z"/><path d="M9.5 7.5v9"/>',
  groceries: '<path d="M6 8h12l-1.1 11H7.1L6 8Z"/><path d="M9 8a3 3 0 1 1 6 0"/>',
  essentials: '<rect x="5" y="4" width="14" height="16" rx="2.5"/><path d="M9 9h6M9 13h6"/>',
  supplies: '<path d="M5 19 19 5M14 5h5v5"/>',
  tag: '<path d="M4 11V4h7l9 9-7 7-9-9Z"/><circle cx="8" cy="8" r="1.1"/>',
  close: '<path d="M6 6l12 12M18 6l-12 12"/>',
  layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
};

interface IconProps {
  name: string;
  className?: string;
  style?: React.CSSProperties;
}

export const Icon: React.FC<IconProps> = ({ name, className = '', style }) => {
  const shape = SHAPES[name] || SHAPES.spark;
  return (
    <span className={`icon ${className}`} style={style} aria-hidden="true">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        dangerouslySetInnerHTML={{ __html: shape }}
      />
    </span>
  );
};
