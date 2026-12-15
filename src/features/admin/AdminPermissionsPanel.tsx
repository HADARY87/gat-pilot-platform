import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import type { UUID } from '../../types/domain';
import {
  grantManualSubscriptionForAdmin,
  listAdminUsersAndRoles,
  listSubscriptionPlansForAdmin,
  setAdminUserRole,
} from '../../services/adminSuite.service';

export function AdminPermissionsPanel() {
  const queryClient = useQueryClient();
  const [userSearch, setUserSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [grantDays, setGrantDays] = useState<number>(30);
  const [grantNote, setGrantNote] = useState('');
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const usersQuery = useQuery({
    queryKey: ['admin-users-roles', userSearch],
    queryFn: () => listAdminUsersAndRoles(userSearch),
  });

  const plansQuery = useQuery({
    queryKey: ['admin-subscription-plans'],
    queryFn: listSubscriptionPlansForAdmin,
  });

  async function handleRoleChange(targetUserId: UUID, newRole: string) {
    setActionMsg(null);
    try {
      await setAdminUserRole(targetUserId, newRole);
      await queryClient.invalidateQueries({ queryKey: ['admin-users-roles'] });
      setActionMsg('تم تحديث دور المستخدم وتسجيل الإجراء في سجل التدقيق.');
    } catch (e) {
      setActionMsg(e instanceof Error ? e.message : 'تعذر تحديث الدور.');
    }
  }

  async function handleGrantSubscription() {
    if (!selectedUserId || !selectedPlanId) {
      setActionMsg('اختر المستخدم والباقة أولاً.');
      return;
    }
    setActionMsg(null);
    try {
      await grantManualSubscriptionForAdmin({
        userId: selectedUserId as UUID,
        planId: selectedPlanId as UUID,
        days: grantDays,
        note: grantNote,
      });
      setActionMsg('تم منح / تمديد الاشتراك يدوياً بنجاح.');
    } catch (e) {
      setActionMsg(e instanceof Error ? e.message : 'تعذر منح الاشتراك.');
    }
  }

  return (
    <div className="space-y-6" dir="rtl">
      <div className="rounded-xl border border-slate-200 bg-white p-4 flex items-center gap-3">
        <ShieldCheck className="h-5 w-5 text-emerald-700 shrink-0" aria-hidden="true" />
        <div>
          <h3 className="font-bold text-slate-900">إدارة الصلاحيات والأدوار والاشتراكات</h3>
          <p className="text-xs text-slate-600">
            قسم مستقل لإدارة أدوار المستخدمين وصلاحيات المشرفين ومنح أو تمديد الاشتراكات يدوياً.
          </p>
        </div>
      </div>

      {actionMsg && (
        <div className="rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900">
          {actionMsg}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <h4 className="font-bold text-slate-900">إدارة المستخدمين والأدوار والصلاحيات</h4>
        <input
          type="text"
          value={userSearch}
          onChange={(e) => setUserSearch(e.target.value)}
          placeholder="ابحث بالاسم أو الدور أو المعرّف..."
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {(usersQuery.data ?? []).map((u) => (
            <div
              key={u.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 p-2.5 text-sm"
            >
              <div>
                <span className="font-semibold">{u.full_name || 'بدون اسم'}</span>{' '}
                <span className="text-xs text-slate-500">({u.id})</span>
              </div>
              <select
                value={u.role}
                onChange={(e) => void handleRoleChange(u.id, e.target.value)}
                className="rounded border border-slate-300 px-2 py-1 text-xs"
              >
                <option value="student">student</option>
                <option value="content_editor">content_editor</option>
                <option value="moderator">moderator</option>
                <option value="admin">admin</option>
              </select>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <h4 className="font-bold text-slate-900">منح أو تمديد اشتراك يدوياً</h4>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          <input
            type="text"
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            placeholder="معرّف المستخدم (UUID)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={selectedPlanId}
            onChange={(e) => setSelectedPlanId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">اختر الباقة</option>
            {(plansQuery.data ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.title_ar} ({p.duration_days} يوم)
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            value={grantDays}
            onChange={(e) => setGrantDays(Number(e.target.value) || 30)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={() => void handleGrantSubscription()}
            className="rounded-lg bg-slate-900 text-white px-4 py-2 text-sm font-medium"
          >
            منح / تمديد الاشتراك
          </button>
        </div>
        <input
          type="text"
          value={grantNote}
          onChange={(e) => setGrantNote(e.target.value)}
          placeholder="ملاحظة / مرجع العملية (اختياري)"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
      </div>
    </div>
  );
}
