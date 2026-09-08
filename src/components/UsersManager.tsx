import React, { useState } from 'react';
import {
  ShieldCheck,
  UserPlus,
  Lock,
  CheckCircle2,
  XCircle,
  KeyRound,
  Users,
  ShieldAlert,
} from 'lucide-react';
import { User, UserRole, RolePermissions } from '../types';
import { db } from '../db/localDatabase';

interface UsersManagerProps {
  users: User[];
  currentUser: User;
  onSelectUser: (user: User) => void;
  onDataUpdated: () => void;
}

export const UsersManager: React.FC<UsersManagerProps> = ({
  users,
  currentUser,
  onSelectUser,
  onDataUpdated,
}) => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<UserRole>('pharmacist');

  // Permission settings
  const [perms, setPerms] = useState<RolePermissions>({
    canManageAccounts: false,
    canManageInventory: true,
    canSell: true,
    canBuy: false,
    canViewReports: false,
    canManageUsers: false,
  });

  const handleRoleChange = (newRole: UserRole) => {
    setRole(newRole);
    if (newRole === 'admin') {
      setPerms({
        canManageAccounts: true,
        canManageInventory: true,
        canSell: true,
        canBuy: true,
        canViewReports: true,
        canManageUsers: true,
      });
    } else if (newRole === 'pharmacist') {
      setPerms({
        canManageAccounts: false,
        canManageInventory: true,
        canSell: true,
        canBuy: true,
        canViewReports: false,
        canManageUsers: false,
      });
    } else if (newRole === 'cashier') {
      setPerms({
        canManageAccounts: false,
        canManageInventory: false,
        canSell: true,
        canBuy: false,
        canViewReports: false,
        canManageUsers: false,
      });
    } else if (newRole === 'accountant') {
      setPerms({
        canManageAccounts: true,
        canManageInventory: false,
        canSell: false,
        canBuy: true,
        canViewReports: true,
        canManageUsers: false,
      });
    }
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !username.trim()) return;

    const newUser: User = {
      id: `user-${Date.now()}`,
      username: username.trim().toLowerCase(),
      name: name.trim(),
      role: role,
      permissions: perms,
      isActive: true,
      createdAt: new Date().toISOString(),
    };

    const currentUsers = [...users, newUser];
    db.saveUsers(currentUsers);
    onDataUpdated();
    setShowAddModal(false);
    setName('');
    setUsername('');
    alert(`تم إنشاء المستخدم (${newUser.name}) وتحديد صلاحياته بنجاح!`);
  };

  const toggleUserStatus = (u: User) => {
    if (u.id === currentUser.id) {
      alert('لا يمكنك تعطيل حسابك النشط الحالي.');
      return;
    }
    const currentUsers = db.getUsers();
    const idx = currentUsers.findIndex((user) => user.id === u.id);
    if (idx !== -1) {
      currentUsers[idx].isActive = !currentUsers[idx].isActive;
      db.saveUsers(currentUsers);
      onDataUpdated();
    }
  };

  return (
    <div className="space-y-6 text-right">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-emerald-600" />
              إدارة المستخدمين وصلاحيات النظام الصيدلاني
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              التحكم الكامل في أدوار (المدير، الصيدلي، الكاشير، المحاسب) وتخصيص صلاحيات الوصول لكل شاشة.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                handleRoleChange('pharmacist');
                setShowAddModal(true);
              }}
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <UserPlus className="w-4 h-4" />
              + إضافة مستخدم جديد
            </button>
          </div>
        </div>

        {/* Current logged in banner */}
        <div className="mt-4 p-4 bg-emerald-50 rounded-xl border border-emerald-200 flex items-center justify-between text-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-700 text-white font-bold flex items-center justify-center text-sm">
              {currentUser.name.slice(0, 1)}
            </div>
            <div>
              <span className="text-emerald-950 font-bold block">
                المستخدم المسجل حالياً: {currentUser.name}
              </span>
              <span className="text-emerald-700 font-mono text-[11px]">
                الدور: {currentUser.role} | اسم المستخدم: @{currentUser.username}
              </span>
            </div>
          </div>

          <span className="bg-white text-emerald-800 font-bold px-3 py-1 rounded-lg border border-emerald-300">
            جلسة نشطة محلياً (Offline Session)
          </span>
        </div>
      </div>

      {/* Users List Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {users.map((u) => {
          const isCurrent = u.id === currentUser.id;
          return (
            <div
              key={u.id}
              className={`p-5 rounded-2xl border transition text-right bg-white flex flex-col justify-between ${
                isCurrent ? 'border-emerald-500 shadow-md ring-2 ring-emerald-500/20' : 'border-slate-200 shadow-xs'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      u.role === 'admin'
                        ? 'bg-rose-100 text-rose-800'
                        : u.role === 'pharmacist'
                        ? 'bg-emerald-100 text-emerald-800'
                        : u.role === 'accountant'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {u.role === 'admin'
                      ? 'مدير النظام'
                      : u.role === 'pharmacist'
                      ? 'صيدلي مسؤول'
                      : u.role === 'accountant'
                      ? 'محاسب مالي'
                      : 'أمين صندوق (كاشير)'}
                  </span>

                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      u.isActive ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                    title={u.isActive ? 'نشط' : 'معطل'}
                  />
                </div>

                <h3 className="font-bold text-sm text-slate-900">{u.name}</h3>
                <div className="text-xs text-slate-500 font-mono mb-3">@{u.username}</div>

                {/* Permissions badge summary */}
                <div className="space-y-1.5 pt-3 border-t border-slate-100 text-[11px] text-slate-600">
                  <div className="flex items-center justify-between">
                    <span>شجرة الحسابات والقيود:</span>
                    {u.permissions.canManageAccounts ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-slate-300" />
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    <span>إدارة المخزون والأدوية:</span>
                    {u.permissions.canManageInventory ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-slate-300" />
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    <span>نقطة البيع (POS):</span>
                    {u.permissions.canSell ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-slate-300" />
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    <span>فواتير المشتريات:</span>
                    {u.permissions.canBuy ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-slate-300" />
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    <span>التقارير المالية:</span>
                    {u.permissions.canViewReports ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-slate-300" />
                    )}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                {!isCurrent ? (
                  <button
                    onClick={() => onSelectUser(u)}
                    className="w-full py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold transition cursor-pointer"
                  >
                    تبديل للمستخدم
                  </button>
                ) : (
                  <span className="text-[11px] font-bold text-emerald-700 w-full text-center">
                    الحساب الحالي
                  </span>
                )}

                <button
                  onClick={() => toggleUserStatus(u)}
                  className={`text-[10px] px-2 py-1.5 rounded-lg border font-bold cursor-pointer transition ${
                    u.isActive
                      ? 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                  }`}
                >
                  {u.isActive ? 'تعطيل' : 'تفعيل'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add User Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 text-right">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-emerald-600" />
                إضافة مستخدم وتخصيص الصلاحيات
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-4 my-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  الاسم الكامل <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="مثال: د. حسام المحاسب"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  اسم المستخدم (Login Username) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="مثال: hossam_acc"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">الدور الوظيفي الرئيسي</label>
                <select
                  value={role}
                  onChange={(e) => handleRoleChange(e.target.value as UserRole)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white font-bold text-slate-900"
                >
                  <option value="pharmacist">صيدلي مسؤول (Pharmacist)</option>
                  <option value="cashier">أمين صندوق / كاشير (Cashier)</option>
                  <option value="accountant">محاسب مالي (Accountant)</option>
                  <option value="admin">مدير النظام كامل الصلاحيات (Admin)</option>
                </select>
              </div>

              {/* Granular permissions checkboxes */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
                <span className="font-bold text-slate-800 block mb-1">صلاحيات الوصول التفصيلية:</span>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={perms.canManageAccounts}
                    onChange={(e) => setPerms({ ...perms, canManageAccounts: e.target.checked })}
                    className="rounded text-emerald-600 focus:ring-0"
                  />
                  <span>إدارة شجرة الحسابات والقيود وسندات الصرف والقبض</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={perms.canManageInventory}
                    onChange={(e) => setPerms({ ...perms, canManageInventory: e.target.checked })}
                    className="rounded text-emerald-600 focus:ring-0"
                  />
                  <span>إدارة بطاقات الأدوية والمستودعات والرفوف والتشغيلات</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={perms.canSell}
                    onChange={(e) => setPerms({ ...perms, canSell: e.target.checked })}
                    className="rounded text-emerald-600 focus:ring-0"
                  />
                  <span>نقطة البيع (POS) وفواتير المبيعات</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={perms.canBuy}
                    onChange={(e) => setPerms({ ...perms, canBuy: e.target.checked })}
                    className="rounded text-emerald-600 focus:ring-0"
                  />
                  <span>فواتير المشتريات والموردين ومصاريف النقل</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={perms.canViewReports}
                    onChange={(e) => setPerms({ ...perms, canViewReports: e.target.checked })}
                    className="rounded text-emerald-600 focus:ring-0"
                  />
                  <span>الاطلاع على التقارير المالية وميزان المراجعة والأرباح</span>
                </label>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold cursor-pointer"
                >
                  حفظ المستخدم
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
