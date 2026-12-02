import React from 'react';
import { User } from '../../models/types';

interface UserAvatarProps {
  user?: User | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showName?: boolean;
  className?: string;
}

const SIZE_CLASSES = {
  xs: 'w-5 h-5 text-[10px]',
  sm: 'w-6 h-6 text-[11px]',
  md: 'w-8 h-8 text-xs',
  lg: 'w-10 h-10 text-sm',
};

export const UserAvatar: React.FC<UserAvatarProps> = ({
  user,
  size = 'sm',
  showName = false,
  className = '',
}) => {
  if (!user) {
    return (
      <div className={`inline-flex items-center gap-1.5 ${className}`}>
        <div
          className={`${SIZE_CLASSES[size]} rounded-full bg-slate-200 border border-dashed border-slate-400 text-slate-500 flex items-center justify-center font-medium shrink-0`}
          title="Chưa phân công"
        >
          ?
        </div>
        {showName && <span className="text-xs text-slate-400 italic">Chưa gán</span>}
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2 ${className}`}>
      <div
        className={`${SIZE_CLASSES[size]} rounded-full text-white flex items-center justify-center font-semibold tracking-tight shrink-0 shadow-sm`}
        style={{ backgroundColor: user.avatarColor }}
        title={`${user.name} (${user.role})`}
      >
        {user.initials}
      </div>
      {showName && (
        <span className="text-xs font-medium text-slate-700 truncate">{user.name}</span>
      )}
    </div>
  );
};
