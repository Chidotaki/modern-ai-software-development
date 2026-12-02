import { useState, type FormEvent } from 'react';
import { Trash2, UserPlus, X } from 'lucide-react';
import type { Member } from '../types';
import { Avatar } from './Avatar';

const PALETTE = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#f43f5e', '#8b5cf6', '#14b8a6'];

interface TeamModalProps {
  members: Member[];
  onClose: () => void;
  onAddMember: (payload: { name: string; role: string; color: string }) => Promise<void>;
  onDeleteMember: (id: string) => Promise<void>;
}

export function TeamModal({ members, onClose, onAddMember, onDeleteMember }: TeamModalProps) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [color, setColor] = useState(PALETTE[0]);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await onAddMember({
        name: name.trim(),
        role: role.trim() || 'Contributor',
        color,
      });
      setName('');
      setRole('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal modal-sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Team Members ({members.length})</h2>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Close team modal">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="member-list">
            {members.map((m) => (
              <div key={m.id} className="member-row">
                <div className="member-info">
                  <Avatar member={m} size={32} />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{m.name}</div>
                    <div className="member-role">{m.role}</div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-icon"
                  title="Remove member"
                  disabled={members.length <= 1 || busy}
                  onClick={() => void onDeleteMember(m.id)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 13, fontWeight: 700 }}>Add Member</div>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="member-name">Name</label>
                <input
                  id="member-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Jordan Lee"
                />
              </div>
              <div className="field">
                <label htmlFor="member-role">Role</label>
                <input
                  id="member-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="QA Engineer"
                />
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', gap: 6 }}>
                {PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    aria-label={`Select color ${c}`}
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: '999px',
                      background: c,
                      border: color === c ? '2px solid #0f172a' : '2px solid transparent',
                      cursor: 'pointer',
                    }}
                  />
                ))}
              </div>
              <button type="submit" className="btn btn-primary" disabled={busy || !name.trim()}>
                <UserPlus size={14} /> Add
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
