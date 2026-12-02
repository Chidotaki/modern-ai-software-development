import type { Member } from '../types';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

interface AvatarProps {
  member?: Member | null;
  size?: number;
}

export function Avatar({ member, size = 26 }: AvatarProps) {
  if (!member) {
    return (
      <span
        className="avatar"
        title="Unassigned"
        style={{
          width: size,
          height: size,
          fontSize: Math.round(size * 0.42),
          background: '#cbd5e1',
          color: '#475569',
        }}
      >
        ?
      </span>
    );
  }

  return (
    <span
      className="avatar"
      title={`${member.name} (${member.role})`}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.42),
        background: member.color,
      }}
    >
      {getInitials(member.name)}
    </span>
  );
}
