import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import type { UUID } from '../../types/domain';
import {
  grantManualSubscriptionForAdmin,
  listAdminUsersAndRoles,
  listSubscriptionPlansForAdmin,
  setAdminUserRole,
  type UserRoleRecord,
} from '../../services/adminSuite.service';
import { archiveAndResetAccountForTest } from '../../services/adminAccount.service';

interface AdminUserRow extends UserRoleRecord {
  email?: string | null;
  user_email?: string | null;
  user_id?: UUID;
  uid?: string;
}

export function AdminPermissionsPanel() {
  const queryClient = useQueryClient();
  const toastTimerRef = useRef<number | null>(null);
  const [deletedToast, setDeletedToast] = useState<{
    text: string;
    variant: 'success' | 'error';
  } | null>(null);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
  const [removedUserIds, setRemovedUserIds] = useState<string[]>([]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleQuickDeleteStudent = async (targetUser: AdminUserRow) => {
    const roleVal = String(targetUser.role ?? '').trim().toLowerCase();
    if (roleVal === 'admin' || roleVal === 'super_admin') return;
    const uid = String(targetUser.id ?? targetUser.user_id ?? targetUser.uid ?? '').trim();
    const email = String(targetUser.email ?? targetUser.user_email ?? '').trim();
    const identifier = uid || email;
    if (!identifier) return;

    const rollbackRemoved = () => {
      setRemovedUserIds((prev) => prev.filter((item) => item !== uid && item !== email));
    };

    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setDeletedToast(null);
    setDeletingUserId(uid || identifier);
    setRemovedUserIds((prev) => {
      const next = new Set(prev);
      if (uid) next.add(uid);
      if (email) next.add(email);
      return Array.from(next);
    });

    try {
      await archiveAndResetAccountForTest(identifier);
      try {
        localStorage.removeItem('safwa_student_first_name');
      } catch {
        // Ignore storage restrictions
      }
      void queryClient.invalidateQueries({ queryKey: ['admin-users-roles'] });
      setDeletedToast({ text: 'تم الحذف', variant: 'success' });
      toastTimerRef.current = window.setTimeout(() => {
        setDeletedToast((curr) => (curr?.text === 'تم الحذف' ? null : curr));
        toastTimerRef.current = null;
      }, 2200);
    } catch (err) {
      rollbackRemoved();
      const msg = err instanceof Error && err.message ? err.message : 'تعذر الحذف';
      setDeletedToast({ text: msg, variant: 'error' });
    } finally {
      setDeletingUserId(null);
    }
  };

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
        {deletedToast && (
          <div
            role={deletedToast.variant === 'error' ? 'alert' : 'status'}
            className={
              deletedToast.variant === 'error'
                ? 'rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-extrabold text-rose-800'
                : 'rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-emerald-800'
            }
          >
            {deletedToast.text}
          </div>
        )}
          
        <input
          type="text"
          value={userSearch}
          onChange={(e) => setUserSearch(e.target.value)}
          placeholder="ابحث بالاسم أو الدور أو المعرّف..."
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {((usersQuery.data ?? []) as AdminUserRow[])
            .filter((u) => {
              const uid = String(u.id ?? '').trim();
              const email = String(u.email ?? u.user_email ?? '').trim();
              return !removedUserIds.includes(uid) && (!email || !removedUserIds.includes(email));
            })
            .map((u) => {
              const roleNorm = String(u.role ?? '').trim().toLowerCase();
              const isAdminRole = roleNorm === 'admin' || roleNorm === 'super_admin';
              const userEmail = String(u.email ?? u.user_email ?? '').trim();
              return (
                <div
                  key={String(u.id)}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 p-2.5 text-sm"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold">{u.full_name || 'بدون اسم'}</span>
                    <span className="text-xs text-slate-500">({String(u.id)})</span>
                    <span className="text-xs text-slate-500">
                      ({userEmail || '—'})
                    </span>
                    {!isAdminRole ? (
                      <button
                        type="button"
                        title="حذف الحساب"
                        aria-label={`حذف الحساب ${u.full_name || u.id}`}
                        disabled={deletingUserId === String(u.id)}
                        onClick={() => void handleQuickDeleteStudent(u)}
                        className="inline-flex h-5 w-5 items-center justify-center rounded border border-rose-200 bg-rose-50 text-xs font-extrabold text-rose-600 hover:bg-rose-100 disabled:opacity-40"
                      >
                        ×
                      </button>
                    ) : null}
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
              );
            })}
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
