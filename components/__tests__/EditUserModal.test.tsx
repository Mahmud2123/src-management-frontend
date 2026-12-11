import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import EditUserModal from '../EditUserModal';
import { fetchDepartments, fetchFaculties } from '@/lib/api';

vi.mock('@/lib/api', () => ({
  fetchDepartments: vi.fn(),
  fetchFaculties: vi.fn(),
}));

vi.mock('sonner', () => ({
  toast: { error: vi.fn() },
}));

const user = {
  id: 'student-1',
  name: 'Student Example',
  email: 'student@example.edu',
  studentId: 'SZ/2022/CSC/001',
  role: 'STUDENT' as const,
  department: {
    id: 'department-1',
    faculty: { id: 'faculty-1' },
  },
};

function renderModal(availableRoles?: { value: 'STUDENT'; label: string }[]) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const updateUserMutation = { mutate: vi.fn(), isPending: false };
  const result = render(
    <QueryClientProvider client={queryClient}>
      <EditUserModal
        user={user}
        onClose={vi.fn()}
        updateUserMutation={updateUserMutation}
        availableRoles={availableRoles}
      />
    </QueryClientProvider>,
  );
  return { ...result, updateUserMutation };
}

describe('EditUserModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchDepartments).mockResolvedValue([]);
  });

  it('handles a missing role-options array without crashing or changing the existing role', async () => {
    vi.mocked(fetchFaculties).mockResolvedValue([]);

    renderModal(undefined);

    await waitFor(() => expect(screen.getByLabelText('Role')).toHaveValue('STUDENT'));
    expect(screen.getByLabelText('Role').querySelector('option')).toHaveTextContent('STUDENT');
  });

  it('preserves selected faculty and department while option arrays load asynchronously', async () => {
    let resolveFaculties!: (value: Awaited<ReturnType<typeof fetchFaculties>>) => void;
    let resolveDepartments!: (value: Awaited<ReturnType<typeof fetchDepartments>>) => void;
    vi.mocked(fetchFaculties).mockImplementation(
      () => new Promise((resolve) => { resolveFaculties = resolve; }),
    );
    vi.mocked(fetchDepartments).mockImplementation(
      () => new Promise((resolve) => { resolveDepartments = resolve; }),
    );

    const { updateUserMutation } = renderModal([
      { value: 'STUDENT', label: 'Student' },
    ]);

    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled();
    resolveFaculties([{ id: 'faculty-1', name: 'Science', code: 'SCI' }]);
    resolveDepartments([{ id: 'department-1', name: 'Computer Science', code: 'CSC' }]);

    await waitFor(() => expect(screen.getByRole('button', { name: 'Save Changes' })).toBeEnabled());
    expect(screen.getByLabelText('Faculty')).toHaveValue('faculty-1');
    expect(screen.getByLabelText('Department')).toHaveValue('department-1');

    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    expect(updateUserMutation.mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'student-1',
        data: expect.objectContaining({ departmentId: 'department-1' }),
      }),
    );
  });
});
