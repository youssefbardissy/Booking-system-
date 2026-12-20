import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import BookingForm from './BookingForm';

vi.mock('../api', () => ({
  api: vi.fn(),
  TIME_SLOTS: ['09:00', '10:00', '11:00', '12:00'],
  todayStr: () => '2026-12-20',
}));

const room = { id: 1, name: 'Room A', capacity: 10, type: 'room' };

describe('BookingForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders form fields and submit button', () => {
    render(<BookingForm room={room} />);
    expect(screen.getByLabelText(/what is it for/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/date/i)).toHaveValue('2026-12-20');
    expect(screen.getByRole('button', { name: /book room/i })).toBeInTheDocument();
  });
});
