'use client';

import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { use, useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import LoadingState from '@/components/LoadingState';
import { toast } from 'sonner';
import { fetchUserById, resetUserPassword, updateUser } from '@/lib/api';
import EditUserModal from '@/components/EditUserModal';
import AvatarImage from '@/components/AvatarImage';
import AccessDenied from '@/components/AccessDenied';
import { useAuth } from '@/providers/auth';
import { canManageSystemOwnership } from '@/lib/auth/role';
import type { Role } from '@/types';

const USER_ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: 'DEVELOPER', label: 'Developer' },
  { value: 'SUPER_ADMIN', label: 'Super Admin' },
  { value: 'ADMIN', label: 'SRC President / Admin' },
  { value: 'SRC_MEMBER', label: 'SRC Member' },
  { value: 'ICT_UNIT', label: 'ICT Unit Staff' },
  { value: 'SECURITY_UNIT', label: 'Security Unit Staff' },
  { value: 'HOSTEL_MANAGEMENT_UNIT', label: 'Hostel Unit Staff' },
  { value: 'DEANEARY', label: 'Deanery Unit Staff' },
  { value: 'CLASS_REP', label: 'Class Rep' },
  { value: 'STUDENT', label: 'Student' },
];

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

export default function UserProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const p = use(params);
  const id = p?.id;
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user: actor, loading: authLoading } = useAuth();
  const canViewDetails = canManageSystemOwnership(actor?.role ?? '');
  const availableRoles = useMemo(() => USER_ROLE_OPTIONS.filter(({ value }) => {
    if (actor?.role === 'DEVELOPER') return true;
    return value !== 'DEVELOPER' && value !== 'SUPER_ADMIN';
  }), [actor?.role]);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!authLoading && actor && !canViewDetails) router.replace('/users');
  }, [authLoading, actor, canViewDetails, router]);

  const { data: user, isLoading, isError, error } = useQuery({
    queryKey: ['user', id],
    queryFn: () => fetchUserById(id),
    enabled: Boolean(id && canViewDetails),
  });

  const resetMutation = useMutation({
    mutationFn: () => resetUserPassword(id),
    onSuccess: () => {
      toast.success('Password reset. Temporary password delivered.');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['user', id] });
    },
    onError: (err: unknown) => {
      toast.error('Failed to reset password', { description: getErrorMessage(err, 'Could not reset password.') });
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: () => updateUser(id, { isActive: false }),
    onSuccess: () => {
      toast.success('User deactivated');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['user', id] });
      router.push('/users');
    },
    onError: (err: unknown) => {
      toast.error('Failed to deactivate user', { description: getErrorMessage(err, 'Could not deactivate this user.') });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ userId, data }: { userId: string; data: Record<string, unknown> }) => updateUser(userId, data),
    onSuccess: () => {
      toast.success('User updated successfully');
      setEditing(false);
      queryClient.invalidateQueries({ queryKey: ['user', id] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err: unknown) => {
      toast.error('Failed to update user', { description: getErrorMessage(err, 'Could not update this user.') });
    },
  });

  if (authLoading || (canViewDetails && isLoading)) return <LoadingState message="Loading user profile..." />;
  if (!actor || !canViewDetails) return <AccessDenied />;
  if (isError) return <div className="p-6 text-red-700">{getErrorMessage(error, 'Failed to load user profile.')}</div>;
  if (!user) return <div className="p-6">User not found</div>;

  return (
    <div className="p-6">
      <div className="max-w-4xl mx-auto">
        <Card className="p-6 flex flex-col md:flex-row gap-6">
          <div className="w-full md:w-1/3 text-center">
            <div className="w-32 h-32 rounded-full overflow-hidden mx-auto bg-gray-100">
            {/* Always attempt to load the avatar via the backend redirect endpoint. If it fails, AvatarImage shows a graceful initial fallback. */}
            {/* AvatarImage handles its own onError and fallback state so we don't rely on user.avatarUrl presence. */}
            <div className="w-full h-full">
              {/* AvatarImage is a client-side component that renders an <img> and falls back to initials on error */}
              {/* Import is at top of file; kept as relative to components folder */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <AvatarImage userId={id} name={user.name} className="w-full h-full" size="128" />
            </div>
            </div>
            <p className="mt-3 font-semibold text-lg">{user.name}</p>
            <p className="text-sm text-gray-500">{user.role}</p>
          </div>

          <div className="w-full md:w-2/3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-gray-500 uppercase">Email</p>
                <p className="font-medium">{user.email}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase">Phone</p>
                <p className="font-medium">{user.phoneNumber || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase">Student ID</p>
                <p className="font-medium">{user.studentId || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase">Level</p>
                <p className="font-medium">{user.level ? (typeof user.level === 'number' ? `${user.level}L` : user.level) : '—'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase">Department</p>
                <p className="font-medium">{user.department?.name || 'Unassigned'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase">Status</p>
                <p className="font-medium">{user.isActive ? 'Active' : 'Deactivated'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase">Created</p>
                <p className="font-medium">{new Date(user.createdAt).toLocaleString()}</p>
              </div>
            </div>

            {canViewDetails && <div className="mt-6 flex flex-wrap gap-3">
              <Button
                onClick={() => setEditing(true)}
                className="bg-blue-700 text-white disabled:opacity-70"
                disabled={resetMutation.isPending || deactivateMutation.isPending || updateMutation.isPending}
              >
                {updateMutation.isPending ? 'Updating...' : 'Edit'}
              </Button>
              <Button
                onClick={() => {
                  if (confirm(`Reset password for ${user.name}? This will set a temporary password.`)) {
                    resetMutation.mutate();
                  }
                }}
                variant="secondary"
                disabled={resetMutation.isPending || deactivateMutation.isPending || updateMutation.isPending}
              >
                {resetMutation.isPending ? 'Resetting...' : 'Reset Password'}
              </Button>
              <Button
                onClick={() => deactivateMutation.mutate()}
                variant="danger"
                disabled={resetMutation.isPending || deactivateMutation.isPending || updateMutation.isPending}
              >
                {deactivateMutation.isPending ? 'Deactivating...' : 'Deactivate'}
              </Button>
            </div>}
          </div>
        </Card>

        {editing && (
          <EditUserModal
            user={user}
            availableRoles={availableRoles}
            onClose={() => setEditing(false)}
            updateUserMutation={updateMutation}
          />
        )}
      </div>
    </div>
  );
}
