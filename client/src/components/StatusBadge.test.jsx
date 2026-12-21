import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import StatusBadge from './StatusBadge';

describe('StatusBadge', () => {
  it('renders the status text', () => {
    render(<StatusBadge status="confirmed" />);
    expect(screen.getByText('confirmed')).toBeInTheDocument();
  });

  it('applies the status class for different statuses', () => {
    const { rerender } = render(<StatusBadge status="confirmed" />);
    expect(screen.getByText('confirmed')).toHaveClass('badge', 'confirmed');

    rerender(<StatusBadge status="pending" />);
    expect(screen.getByText('pending')).toHaveClass('badge', 'pending');
  });
});
