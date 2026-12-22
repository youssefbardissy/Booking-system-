import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MyBookings from './MyBookings';
import { api } from '../api';
import { downloadICS } from '../calendar';

vi.mock('../api', () => ({ api: vi.fn(), nowLocal: () => '2026-12-22T09:00', fmtDate: () => 'Wed, Dec 23', fmtTime: t => t.slice(11, 16) }));
vi.mock('../calendar', () => ({ downloadICS: vi.fn() }));
const upcoming = { id: 1, title: 'CSCI207', roomId: 3, roomName: 'A-201', building: 'Building A', start: '2026-12-23T10:00', end: '2026-12-23T11:00', status: 'approved' };
const past = { ...upcoming, id: 2, title: 'Old meeting', start: '2026-12-01T10:00', end: '2026-12-01T11:00' };

describe('My bookings calendar export', () => {
  beforeEach(() => vi.resetAllMocks());
  it('downloads an upcoming booking as a calendar file', async () => {
    api.mockResolvedValue({ bookings: [upcoming] });
    render(<MemoryRouter><MyBookings /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'Add CSCI207 to calendar' }));
    expect(downloadICS).toHaveBeenCalledWith(upcoming);
  });
  it('does not offer past bookings', async () => {
    api.mockResolvedValue({ bookings: [past] });
    render(<MemoryRouter><MyBookings /></MemoryRouter>);
    expect(await screen.findByText('Old meeting')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /to calendar/ })).not.toBeInTheDocument();
  });
});
