import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ReactivateAccountModal from '../ReactivateAccountModal';

const account = {
  name: 'Student Example',
  email: 'student@example.edu',
  studentId: 'SZ/2022/CSC/001',
  department: {
    name: 'Computer Science',
    faculty: { name: 'Science' },
  },
};

describe('ReactivateAccountModal', () => {
  it('cancels without submitting', () => {
    const onClose = vi.fn();
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(<ReactivateAccountModal account={account} onClose={onClose} onConfirm={onConfirm} />);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('confirms, shows loading, prevents duplicate submission, and closes on success', async () => {
    let resolveRequest!: () => void;
    const request = new Promise<void>((resolve) => {
      resolveRequest = resolve;
    });
    const onClose = vi.fn();
    const onConfirm = vi.fn(() => request);
    render(<ReactivateAccountModal account={account} onClose={onClose} onConfirm={onConfirm} />);

    const confirmButton = screen.getByRole('button', { name: 'Confirm Reactivation' });
    fireEvent.click(confirmButton);

    expect(await screen.findByRole('button', { name: 'Reactivating...' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Reactivating...' }));
    expect(onConfirm).toHaveBeenCalledOnce();

    resolveRequest();
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });

  it('keeps the modal open and shows a useful error when reactivation fails', async () => {
    const onClose = vi.fn();
    const onConfirm = vi.fn().mockRejectedValue(new Error('Account could not be activated.'));
    render(<ReactivateAccountModal account={account} onClose={onClose} onConfirm={onConfirm} />);

    fireEvent.click(screen.getByRole('button', { name: 'Confirm Reactivation' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Account could not be activated.');
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
