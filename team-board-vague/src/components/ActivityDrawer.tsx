import { X } from 'lucide-react';
import type { Activity, Member } from '../types';
import { Avatar } from './Avatar';

interface ActivityDrawerProps {
  activities: Activity[];
  members: Member[];
  onClose: () => void;
}

export function ActivityDrawer({ activities, members, onClose }: ActivityDrawerProps) {
  const memberMap = new Map(members.map((m) => [m.id, m]));

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Recent Activity</h2>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Close activity">
            <X size={16} />
          </button>
        </div>

        <div className="activity-list">
          {activities.length === 0 ? (
            <div className="empty-column">No activity yet.</div>
          ) : (
            activities.map((act) => {
              const actor = act.actorId ? memberMap.get(act.actorId) : undefined;
              return (
                <div key={act.id} className="activity-item">
                  <Avatar member={actor} size={28} />
                  <div>
                    <div>
                      <strong>{actor?.name ?? 'Someone'}</strong> {act.action}
                    </div>
                    <div className="activity-time">{new Date(act.timestamp).toLocaleString()}</div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
