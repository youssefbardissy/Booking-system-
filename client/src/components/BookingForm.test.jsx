import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import BookingForm from './BookingForm';
import { api } from '../api';

vi.mock('../api', () => ({
  api: vi.fn(),
  TIME_SLOTS: ['09:00', '10:00', '11:00', '12:00'],
  todayStr: () => '2026-12-20',
}));

const room = { id: 1, name: 'Room A', capacity: 10, type: 'room' };
const hall = { id: 2, name: 'Main Hall', capacity: 100, type: 'hall' };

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

  it('shows admin approval note for halls and triggers cancel callback', () => {
    const onCancel = vi.fn();
    render(<BookingForm room={hall} onCancel={onCancel} />);

    expect(screen.getByText(/hall bookings need admin approval/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('submits booking payload and calls onBooked on success', async () => {
    const booked = { id: 99 };
    api.mockResolvedValueOnce({ booking: booked });
    const onBooked = vi.fn();

    render(<BookingForm room={room} onBooked={onBooked} />);
    fireEvent.change(screen.getByLabelText(/what is it for/i), { target: { value: 'Study group' } });
    fireEvent.change(screen.getByLabelText(/people/i), { target: { value: '4' } });
    fireEvent.submit(screen.getByRole('button', { name: /book room/i }).closest('form'));

    await waitFor(() => {
      expect(api).toHaveBeenCalledWith('/bookings', {
        method: 'POST',
        body: {
          roomId: 1,
          title: 'Study group',
          attendees: 4,
          start: '2026-12-20T10:00',
          end: '2026-12-20T11:00',
        },
      });
      expect(onBooked).toHaveBeenCalledWith(booked);
    });
  });

  it('displays error message when api fails', async () => {
    api.mockRejectedValueOnce(new Error('Slot unavailable'));

    render(<BookingForm room={room} />);
    fireEvent.change(screen.getByLabelText(/what is it for/i), { target: { value: 'Study group' } });
    fireEvent.submit(screen.getByRole('button', { name: /book room/i }).closest('form'));

    expect(await screen.findByText('Slot unavailable')).toBeInTheDocument();
  });
});
