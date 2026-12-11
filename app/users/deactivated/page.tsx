'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ChevronLeft, ChevronRight, History, RotateCcw, Search, Users, X } from 'lucide-react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { Card } from '@/components/Card';
import { Button } from '@/components/Button';
import LoadingState from '@/components/LoadingState';
import AccessDenied from '@/components/AccessDenied';
import ReactivateAccountModal from '@/components/ReactivateAccountModal';
import { useAuth } from '@/providers/auth';
import {
  activateUser,
  fetchDeactivatedAccounts,
  fetchFaculties,
  fetchDepartments,
  fetchUserStatusHistory,
} from '@/lib/api';
import { canManageSystemOwnership, canManageUsers } from '@/lib/auth/role';

interface DeactivatedAccount {
  id: string;
  name: string;
  email: string;
  studentId: string | null;
  role: string;
  department: {
    id: string;
    name: string;
    faculty: { id: string; name: string } | null;
  } | null;
  deactivatedAt: string | null;
  reason: string | null;
  administrator: { id: string; name: string; email: string } | null;
}

interface StatusHistoryEvent {
  id: string;
  action: 'ACTIVATE' | 'DEACTIVATE';
  createdAt: string;
  reason: string | null;
  administrator: { id: string; name: string; email: string; role: string };
}

interface FacultyOption {
  id: string;
  name: string;
}

interface DepartmentOption {
  id: string;
  name: string;
}

interface DeactivatedAccountsResponse {
  data: DeactivatedAccount[];
  meta: { total: number; page: number; totalPages: number };
}

function getErrorMessage(error: unknown, fallback: string) {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = error.response;
    if (
      typeof response === 'object' &&
      response !== null &&
      'data' in response &&
      typeof response.data === 'object' &&
      response.data !== null &&
      'message' in response.data &&
      typeof response.data.message === 'string'
    ) {
      return response.data.message;
    }
  }
  return error instanceof Error ? error.message : fallback;
}

const ROLES = [
  ['STUDENT', 'Student'],
  ['CLASS_REP', 'Class Representative'],
  ['SRC_MEMBER', 'SRC Member'],
  ['ICT_UNIT', 'ICT Unit'],
  ['SECURITY_UNIT', 'Security Unit'],
  ['HOSTEL_MANAGEMENT_UNIT', 'Hostel Management'],
  ['DEANEARY', 'Deanery'],
];

function formatDate(value: string | null) {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Not recorded' : date.toLocaleString();
}

export default function DeactivatedAccountsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const role = user?.role ?? '';
  const canView = canManageUsers(role);
  const canReactivate = canManageSystemOwnership(role);

  const [search, setSearch] = useState('');
  const [selectedRole, setSelectedRole] = useState('');
  const [facultyId, setFacultyId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [page, setPage] = useState(1);
  const [historyAccount, setHistoryAccount] = useState<DeactivatedAccount | null>(null);
  const [reactivationAccount, setReactivationAccount] = useState<DeactivatedAccount | null>(null);
  const limit = 20;

  useEffect(() => {
    if (!authLoading && user && !canView) router.replace('/dashboard');
  }, [authLoading, user, canView, router]);

  const { data: faculties = [] } = useQuery<FacultyOption[]>({
    queryKey: ['deactivated-account-faculties'],
    queryFn: fetchFaculties,
    enabled: canView,
  });

  const { data: departments = [] } = useQuery<DepartmentOption[]>({
    queryKey: ['deactivated-account-departments', facultyId],
    queryFn: () => fetchDepartments(facultyId),
    enabled: canView && Boolean(facultyId),
  });

  const {
    data: accountsResult,
    isLoading,
    isError,
    error,
  } = useQuery<DeactivatedAccountsResponse>({
    queryKey: ['deactivated-accounts', { page, limit, search, selectedRole, facultyId, departmentId }],
    queryFn: () => fetchDeactivatedAccounts({
      page,
      limit,
      search: search || undefined,
      role: selectedRole || undefined,
      facultyId: facultyId || undefined,
      departmentId: departmentId || undefined,
    }),
    enabled: canView,
  });

  const accounts: DeactivatedAccount[] = accountsResult?.data ?? [];
  const meta = accountsResult?.meta ?? { total: 0, page: 1, totalPages: 1 };

  const { data: history = [], isLoading: historyLoading, isError: historyError } = useQuery<StatusHistoryEvent[]>({
    queryKey: ['user-status-history', historyAccount?.id],
    queryFn: () => fetchUserStatusHistory(historyAccount!.id),
    enabled: Boolean(historyAccount),
  });

  const activateMutation = useMutation({
    mutationFn: (account: DeactivatedAccount) => activateUser(account.id),
    onSuccess: (_data, account) => {
      toast.success(`${account.name}'s account is active again.`);
      setReactivationAccount(null);
      queryClient.invalidateQueries({ queryKey: ['deactivated-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['user-status-history', account.id] });
    },
  });

  const updateFaculty = (value: string) => {
    setFacultyId(value);
    setDepartmentId('');
    setPage(1);
  };

  if (authLoading || (canView && isLoading)) return <LoadingState message="Loading deactivated accounts..." />;
  if (!user || !canView) return <AccessDenied />;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-green-50/30 p-4 sm:p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="flex items-center gap-3 text-2xl font-bold text-gray-900 sm:text-3xl">
              <Users className="h-8 w-8 text-green-700" />
              Deactivated Accounts
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              {meta.total} deactivated account{meta.total === 1 ? '' : 's'} · account status history is retained
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => router.push('/users')}>User Management</Button>
          </div>
        </div>

        <Card className="grid gap-3 p-4 shadow-md md:grid-cols-4">
          <label className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(event) => { setSearch(event.target.value); setPage(1); }}
              placeholder="Search name, email, or matriculation number"
              className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-3 text-sm text-gray-900 outline-none focus:border-green-700"
            />
          </label>
          <select
            value={selectedRole}
            onChange={(event) => { setSelectedRole(event.target.value); setPage(1); }}
            className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-900"
          >
            <option value="">All roles</option>
            {[
              ...ROLES,
              ...(canReactivate
                ? [['ADMIN', 'SRC President'], ['SUPER_ADMIN', 'Super Admin'], ['DEVELOPER', 'Developer']]
                : []),
            ].map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <select
            value={facultyId}
            onChange={(event) => updateFaculty(event.target.value)}
            className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-900"
          >
            <option value="">All faculties</option>
            {faculties.map((faculty) => <option key={faculty.id} value={faculty.id}>{faculty.name}</option>)}
          </select>
          <select
            value={departmentId}
            onChange={(event) => { setDepartmentId(event.target.value); setPage(1); }}
            disabled={!facultyId}
            className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-900 disabled:opacity-50"
          >
            <option value="">All departments</option>
            {departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
          </select>
        </Card>

        {isError ? (
          <Card className="flex items-center gap-3 p-6 text-red-700">
            <AlertCircle className="h-5 w-5" />
            <span>{getErrorMessage(error, 'Failed to load deactivated accounts.')}</span>
          </Card>
        ) : accounts.length === 0 ? (
          <Card className="p-12 text-center text-gray-600">
            <Users className="mx-auto mb-3 h-10 w-10 text-gray-300" />
            No deactivated accounts match these filters.
          </Card>
        ) : (
          <Card className="overflow-hidden border-0 p-0 shadow-lg">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-gray-50 text-xs uppercase text-gray-600">
                  <tr>
                    <th className="px-4 py-3">Student / Account</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Department / Faculty</th>
                    <th className="px-4 py-3">Deactivated</th>
                    <th className="px-4 py-3">Administrator</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {accounts.map((account) => (
                    <tr key={account.id} className="align-top hover:bg-gray-50/70">
                      <td className="px-4 py-4">
                        <div className="font-semibold text-gray-900">{account.name}</div>
                        <div className="mt-1 text-xs text-gray-500">
                          {account.studentId || 'No matriculation number'} · {account.role.replace(/_/g, ' ')}
                        </div>
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-700">{account.email}</td>
                      <td className="px-4 py-4 text-sm text-gray-700">
                        <div>{account.department?.name || 'Not assigned'}</div>
                        <div className="text-xs text-gray-500">{account.department?.faculty?.name || 'Faculty unavailable'}</div>
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-700">{formatDate(account.deactivatedAt)}</td>
                      <td className="px-4 py-4 text-sm text-gray-700">
                        {account.administrator?.name || 'Not recorded'}
                        {account.administrator?.email && (
                          <div className="text-xs text-gray-500">{account.administrator.email}</div>
                        )}
                        {account.reason && <p className="mt-1 max-w-xs text-xs text-gray-500">{account.reason}</p>}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-wrap gap-2">
                          <Button variant="secondary" onClick={() => setHistoryAccount(account)} className="inline-flex items-center gap-1">
                            <History className="h-4 w-4" /> History
                          </Button>
                          {canReactivate && (
                            <Button
                              onClick={() => setReactivationAccount(account)}
                              disabled={activateMutation.isPending}
                              className="inline-flex items-center gap-1 bg-green-700 text-white"
                            >
                              <RotateCcw className="h-4 w-4" /> Activate
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-600">Page {meta.page} of {Math.max(meta.totalPages, 1)}</p>
          <div className="flex gap-2">
            <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
              <ChevronLeft className="h-4 w-4" /> Previous
            </Button>
            <Button variant="secondary" disabled={page >= meta.totalPages} onClick={() => setPage((value) => value + 1)}>
              Next <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {historyAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="history-title">
          <Card className="max-h-[85vh] w-full max-w-2xl overflow-y-auto p-6">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 id="history-title" className="text-xl font-bold text-gray-900">Account status history</h2>
                <p className="mt-1 text-sm text-gray-600">{historyAccount.name} · {historyAccount.studentId || historyAccount.email}</p>
              </div>
              <button onClick={() => setHistoryAccount(null)} aria-label="Close history" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            {historyLoading ? (
              <p className="py-8 text-center text-sm text-gray-500">Loading history...</p>
            ) : historyError ? (
              <p className="py-8 text-center text-sm text-red-700">Could not load account history.</p>
            ) : history.length === 0 ? (
              <p className="py-8 text-center text-sm text-gray-500">No status history is recorded for this account.</p>
            ) : (
              <ol className="space-y-3">
                {history.map((event) => (
                  <li key={event.id} className="rounded-xl border border-gray-100 bg-gray-50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`rounded-full px-3 py-1 text-xs font-bold ${event.action === 'DEACTIVATE' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
                        {event.action === 'DEACTIVATE' ? 'Deactivated' : 'Activated'}
                      </span>
                      <time className="text-sm text-gray-600">{formatDate(event.createdAt)}</time>
                    </div>
                    <p className="mt-3 text-sm text-gray-800">
                      By {event.administrator.name} ({event.administrator.role.replace(/_/g, ' ')})
                    </p>
                    {event.reason && <p className="mt-1 text-sm text-gray-600">Reason: {event.reason}</p>}
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      )}
      {canReactivate && reactivationAccount && (
        <ReactivateAccountModal
          account={reactivationAccount}
          onClose={() => {
            if (!activateMutation.isPending) setReactivationAccount(null);
          }}
          onConfirm={() => activateMutation.mutateAsync(reactivationAccount)}
        />
      )}
    </div>
  );
}
