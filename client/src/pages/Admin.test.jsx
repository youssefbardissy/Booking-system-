import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Admin from './Admin';
import { api } from '../api';
vi.mock('../api', () => ({ api: vi.fn(), fmtDate: () => 'Dec 22', fmtTime: t => t.slice(11, 16) }));
const booking = { id: 7, start: '2026-12-22T10:00', end: '2026-12-22T11:00', roomName: 'Hall', userName: 'Student', title: 'Seminar', attendees: 15, status: 'pending' };
const room = { id: 1, name: 'Hall', type: 'hall', building: 'A', capacity: 40, isActive: true, equipment: [] };
const data = url => url.includes('/stats/') ? { rooms: 1, today: 1, pending: 1, users: 1 } : url.startsWith('/rooms') ? { rooms: [room] } : { bookings: [booking] };

describe('Admin overview', () => {
  beforeEach(() => vi.resetAllMocks());
  it('does not claim there are no pending requests before data loads', async () => {
    api.mockImplementation(() => Promise.reject(Error('Offline')));
    render(<Admin/>);
    expect(screen.getByRole('status')).toHaveTextContent(/updating/i);
    expect(await screen.findByRole('alert')).toHaveTextContent('Offline');
    expect(screen.queryByText('Nothing to review.')).not.toBeInTheDocument();
    api.mockImplementation(url => Promise.resolve(data(url)));
    fireEvent.click(screen.getByRole('button', { name: 'Refresh overview' }));
    expect(await screen.findByText('Room management', { selector: 'h2' })).toBeInTheDocument();
  });
  it('blocks repeated review actions while a request is pending', async () => {
    let finish;
    api.mockImplementation((url, opts) => opts?.method === 'PATCH' ? new Promise(resolve => { finish = resolve; }) : Promise.resolve(data(url)));
    render(<Admin/>);
    const approve = await screen.findByRole('button', { name: 'Approve' });
    fireEvent.click(approve);
    expect(approve).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeDisabled();
    fireEvent.click(approve);
    expect(api.mock.calls.filter(([, opts]) => opts?.method === 'PATCH')).toHaveLength(1);
    finish({});
    await waitFor(() => expect(approve).toBeEnabled());
  });
});
