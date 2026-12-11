import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import PendingComplaintsAlert from '../PendingComplaintsAlert';

describe('PendingComplaintsAlert', () => {
  it('does not render a danger indicator when no complaints are pending', () => {
    render(<PendingComplaintsAlert count={0} collapsed={false} onReview={vi.fn()} />);

    expect(screen.queryByText(/awaiting verification/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Review' })).not.toBeInTheDocument();
  });

  it('shows the accurate pending count and review action for genuine pending complaints', () => {
    const onReview = vi.fn();
    render(<PendingComplaintsAlert count={2} collapsed={false} onReview={onReview} />);

    expect(screen.getByText('2 complaints awaiting verification')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Review' }));
    expect(onReview).toHaveBeenCalledOnce();
  });
});
