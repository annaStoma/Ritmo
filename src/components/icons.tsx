import type { ReactNode } from 'react';

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export const PlusIcon = () => (
  <Icon>
    <path d="M10 4v12M4 10h12" />
  </Icon>
);

export const EditIcon = () => (
  <Icon>
    <path d="M4 16l.8-3.4L13 4.4l2.6 2.6-8.2 8.2z" />
  </Icon>
);

export const DeleteIcon = () => (
  <Icon>
    <path d="M4 6h12M8 6V4h4v2M6 6l.7 10h6.6L14 6" />
  </Icon>
);

export const CloudIcon = () => (
  <Icon>
    <path d="M6 15.5a3.5 3.5 0 0 1-.4-7A4.8 4.8 0 0 1 14.8 8a3.8 3.8 0 0 1-.6 7.5z" />
  </Icon>
);

export const SettingsIcon = () => (
  <Icon>
    <path d="M3 6h7M14 6h3M3 14h3M10 14h7" />
    <circle cx="12" cy="6" r="2" />
    <circle cx="8" cy="14" r="2" />
  </Icon>
);

export const TasksIcon = () => (
  <Icon>
    <rect x="3.2" y="3.2" width="5.6" height="5.6" rx="1.8" />
    <rect x="11.2" y="3.2" width="5.6" height="5.6" rx="1.8" />
    <rect x="3.2" y="11.2" width="5.6" height="5.6" rx="1.8" />
    <rect x="11.2" y="11.2" width="5.6" height="5.6" rx="1.8" />
  </Icon>
);

export const WeekIcon = () => (
  <Icon>
    <rect x="3" y="4.4" width="14" height="12.4" rx="3" />
    <path d="M3 8.6h14M7 2.8v3M13 2.8v3M7 12.6h.1M10 12.6h.1M13 12.6h.1" />
  </Icon>
);

export const CloseIcon = () => (
  <Icon>
    <path d="M5 5l10 10M15 5L5 15" />
  </Icon>
);

export const HelpIcon = () => (
  <Icon>
    <circle cx="10" cy="10" r="7.3" />
    <path d="M7.8 8a2.2 2.2 0 1 1 3.2 2c-.7.4-1 .8-1 1.5M10 13.9v.1" />
  </Icon>
);

export const EmojiIcon = () => (
  <Icon>
    <circle cx="10" cy="10" r="7.3" />
    <path d="M7 11.8a3.6 3.6 0 0 0 6 0M7.6 8v.1M12.4 8v.1" />
  </Icon>
);

export const UpIcon = () => (
  <Icon>
    <path d="M10 16V4.5M5.2 9L10 4.2 14.8 9" />
  </Icon>
);

export const BackIcon = () => (
  <Icon>
    <path d="M16 10H4.5M9 5.2L4.2 10 9 14.8" />
  </Icon>
);

export const ForwardIcon = () => (
  <Icon>
    <path d="M4 10h11.5M11 5.2l4.8 4.8-4.8 4.8" />
  </Icon>
);

export const UserIcon = () => (
  <Icon>
    <path d="M10 9.6a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM4.4 16.4a5.6 5.6 0 0 1 11.2 0" />
  </Icon>
);

/** Оценка сделанного занятия. Размер и цвет задаёт место, где сердечко стоит */
export const HeartIcon = ({ className }: { className?: string | undefined }) => (
  <svg className={className} viewBox="0 0 12 11" fill="currentColor" aria-hidden="true">
    <path d="M6 10.5C2.4 7.9.5 6 .5 3.7A2.9 2.9 0 0 1 6 2.3a2.9 2.9 0 0 1 5.5 1.4C11.5 6 9.6 7.9 6 10.5z" />
  </svg>
);
