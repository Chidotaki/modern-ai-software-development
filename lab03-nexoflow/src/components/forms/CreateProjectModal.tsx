import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  CalendarCheck2,
  Check,
  Code2,
  FilePlus2,
  Flag,
  Layers,
  Megaphone,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PROJECT_TEMPLATES } from '../../data/demoData';
import { useAppStore } from '../../store/useAppStore';
import { DEMO_TODAY } from '../../utils/calculations';
import { UserAvatar } from '../common/UserAvatar';

export const CreateProjectModal: React.FC = () => {
  const navigate = useNavigate();
  const {
    isCreateProjectModalOpen,
    preselectedTemplateId,
    closeCreateProjectModal,
    createProjectFromTemplateApi,
    users,
    currentUserId,
  } = useAppStore();

  const [selectedTplId, setSelectedTplId] = useState<string>('tpl-marketing');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [industry, setIndustry] = useState('Tiếp thị & Truyền thông');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState(DEMO_TODAY);
  const [managerId, setManagerId] = useState(currentUserId || 'u-huong');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([
    'u-huong',
    'u-lan',
    'u-binh',
    'u-vy',
  ]);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const selectedTemplate =
    PROJECT_TEMPLATES.find((t) => t.id === selectedTplId) || PROJECT_TEMPLATES[0];

  useEffect(() => {
    if (isCreateProjectModalOpen) {
      const tplId = preselectedTemplateId || 'tpl-marketing';
      setSelectedTplId(tplId);
      const tpl = PROJECT_TEMPLATES.find((t) => t.id === tplId) || PROJECT_TEMPLATES[0];
      applyTemplateDefaults(tpl.id);
      setErrorMsg('');
    }
  }, [isCreateProjectModalOpen, preselectedTemplateId]);

  const applyTemplateDefaults = (tplId: string) => {
    const tpl = PROJECT_TEMPLATES.find((t) => t.id === tplId) || PROJECT_TEMPLATES[0];
    setSelectedTplId(tpl.id);
    setIndustry(tpl.category);

    const sampleNames: Record<string, { name: string; code: string; desc: string }> = {
      'tpl-blank': {
        name: 'Dự án Khởi tạo Mới Q4/2026',
        code: 'PRJ-06',
        desc: 'Dự án tùy chỉnh theo quy trình riêng của phòng ban.',
      },
      'tpl-software': {
        name: 'Phát triển Ứng dụng Mobile Customer Portal 2.0',
        code: 'APP-06',
        desc: 'Xây dựng ứng dụng di động tự phục vụ cho khách hàng doanh nghiệp theo chuẩn Agile.',
      },
      'tpl-marketing': {
        name: 'Chiến dịch Marketing Ra mắt Thương hiệu Tết 2027',
        code: 'MKT-06',
        desc: 'Chiến dịch truyền thông đa kênh tăng nhận diện thương hiệu và doanh số dịp đầu năm.',
      },
      'tpl-event': {
        name: 'Sự kiện Tri ân Đối tác & Khách hàng VIP 2026',
        code: 'EVT-06',
        desc: 'Tổ chức gala kết nối 300 đối tác chiến lược và giới thiệu định hướng năm mới.',
      },
      'tpl-recruitment': {
        name: 'Đợt Tuyển dụng Chuyên viên Kinh doanh & Sản phẩm',
        code: 'REC-06',
        desc: 'Tuyển dụng và đào tạo hội nhập nhân sự mới mở rộng thị trường miền Nam.',
      },
      'tpl-general': {
        name: 'Dự án Chuẩn hóa Quy trình Vận hành Liên phòng ban',
        code: 'OPS-06',
        desc: 'Tối ưu hóa quy trình phối hợp và phê duyệt nội bộ nhằm rút ngắn 30% thời gian xử lý.',
      },
    };

    const sample = sampleNames[tpl.id] || sampleNames['tpl-blank'];
    setName(sample.name);
    setCode(sample.code);
    setDescription(sample.desc);
  };

  if (!isCreateProjectModalOpen) return null;

  const getTemplateIcon = (iconName: string) => {
    switch (iconName) {
      case 'Code2':
        return <Code2 className="w-5 h-5" />;
      case 'Megaphone':
        return <Megaphone className="w-5 h-5" />;
      case 'CalendarCheck2':
        return <CalendarCheck2 className="w-5 h-5" />;
      case 'Users':
        return <Users className="w-5 h-5" />;
      case 'Briefcase':
        return <Briefcase className="w-5 h-5" />;
      default:
        return <FilePlus2 className="w-5 h-5" />;
    }
  };

  const toggleMember = (userId: string) => {
    setSelectedMembers((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Vui lòng nhập tên dự án.');
      return;
    }
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      await createProjectFromTemplateApi({
        name,
        code,
        description,
        industry,
        templateId: selectedTplId,
        startDate,
        managerId,
        memberIds: selectedMembers.length > 0 ? selectedMembers : [managerId],
        color: selectedTemplate.accentColor,
      });
      navigate('/projects');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể tạo dự án trên máy chủ.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const totalPreviewTasks = selectedTemplate.phases.reduce(
    (sum, p) =>
      sum +
      p.tasks.length +
      p.tasks.reduce((s, t) => s + (t.subtasks ? t.subtasks.length : 0), 0),
    0
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-5xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Khởi tạo Dự án Mới theo Mẫu (Template-First)
              </h2>
              <p className="text-xs text-slate-500">
                Chọn mẫu phù hợp để hệ thống tự động tạo các giai đoạn, công việc mẫu, cột mốc và phụ thuộc.
              </p>
            </div>
          </div>
          <button
            onClick={closeCreateProjectModal}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          {/* Left: Template Selector + Form */}
          <form onSubmit={handleSubmit} className="lg:col-span-7 p-6 space-y-5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                1. Chọn Mẫu Dự án (6 Mẫu Chuẩn Doanh nghiệp)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {PROJECT_TEMPLATES.map((tpl) => {
                  const active = tpl.id === selectedTplId;
                  return (
                    <button
                      type="button"
                      key={tpl.id}
                      onClick={() => applyTemplateDefaults(tpl.id)}
                      className={`text-left p-3 rounded-xl border transition-all flex items-start gap-3 ${
                        active
                          ? 'border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-600/15'
                          : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-white"
                        style={{ backgroundColor: tpl.accentColor }}
                      >
                        {getTemplateIcon(tpl.iconName)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {tpl.name}
                          </p>
                          {active && (
                            <Check className="w-4 h-4 text-indigo-600 shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                          {tpl.category} • {tpl.defaultDurationDays} ngày
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                {errorMsg}
              </div>
            )}

            <div className="space-y-4 pt-1">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                2. Thông tin Dự án & Đội ngũ
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-3">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tên dự án *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setErrorMsg('');
                    }}
                    placeholder="Nhập tên dự án..."
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Mã dự án
                  </label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="VD: MKT-06"
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Ngày bắt đầu dự kiến
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Quản lý dự án (PM)
                  </label>
                  <select
                    value={managerId}
                    onChange={(e) => setManagerId(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                  >
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.department})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Mô tả mục tiêu dự án
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Thành viên tham gia ({selectedMembers.length} nhân sự)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {users.map((u) => {
                    const checked = selectedMembers.includes(u.id);
                    return (
                      <button
                        type="button"
                        key={u.id}
                        onClick={() => toggleMember(u.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border transition-colors ${
                          checked
                            ? 'bg-indigo-50 border-indigo-300 text-indigo-900 font-medium'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <UserAvatar user={u} size="xs" />
                        <span>{u.name.split(' ').slice(-2).join(' ')}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={closeCreateProjectModal}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 shadow-xs flex items-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                <span>Tạo Dự án & Sinh {totalPreviewTasks} Công việc</span>
              </button>
            </div>
          </form>

          {/* Right: Live Structure Preview */}
          <div className="lg:col-span-5 bg-slate-50/80 p-6 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-600" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Cấu trúc Khởi tạo Tự động
                </h3>
              </div>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                {selectedTemplate.phases.length} giai đoạn • {totalPreviewTasks} hạng mục
              </span>
            </div>

            <p className="text-xs text-slate-600 mb-4 leading-relaxed">
              {selectedTemplate.description}
            </p>

            <div className="flex-1 space-y-3 overflow-y-auto pr-1">
              {selectedTemplate.phases.map((phase, idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-xl border border-slate-200/90 p-3.5 shadow-2xs"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: phase.color }}
                    />
                    <h4 className="text-xs font-bold text-slate-800">{phase.name}</h4>
                  </div>
                  <ul className="space-y-2 pl-1">
                    {phase.tasks.map((t, tIdx) => (
                      <li key={tIdx} className="text-xs text-slate-700">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            {t.isMilestone ? (
                              <Flag className="w-3.5 h-3.5 text-amber-500 shrink-0 fill-amber-500" />
                            ) : (
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" />
                            )}
                            <span
                              className={
                                t.isMilestone ? 'font-semibold text-amber-800' : 'font-medium'
                              }
                            >
                              {t.title}
                            </span>
                          </div>
                          <span className="text-[10px] font-mono text-slate-400 shrink-0">
                            {t.isMilestone ? 'Cột mốc' : `${t.estimatedHours}h`}
                          </span>
                        </div>
                        {t.subtasks && t.subtasks.length > 0 && (
                          <ul className="mt-1.5 ml-4 pl-2.5 border-l border-slate-200 space-y-1">
                            {t.subtasks.map((st, sIdx) => (
                              <li
                                key={sIdx}
                                className="text-[11px] text-slate-500 flex items-center justify-between"
                              >
                                <span>↳ {st.title}</span>
                                <span className="font-mono text-[10px]">{st.estimatedHours}h</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="mt-4 p-3 rounded-xl bg-indigo-50/70 border border-indigo-100 text-[11px] text-indigo-900">
              <strong>Tùy chỉnh 100% sau khi tạo:</strong> Bạn có thể thêm/xóa công việc, kéo thả lịch trên Smart Timeline hoặc phân bổ lại nhân sự bất cứ lúc nào.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
