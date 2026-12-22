import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Rooms from './Rooms';
import { api } from '../api';

vi.mock('../api', () => ({ api: vi.fn(), todayStr: () => '2026-12-22', TIME_SLOTS: ['09:00', '10:00', '11:00', '12:00'] }));
const room = { id: 1, name: 'Study room', building: 'A', type: 'meeting', capacity: 6, equipment: [], available: false };
function view() { return render(<MemoryRouter><Rooms /></MemoryRouter>); }

describe('Campus room discovery', () => {
  beforeEach(() => vi.resetAllMocks());
  it('keeps reserved rooms navigable and preserves the chosen slot', async () => {
    api.mockImplementation(url => Promise.resolve(url === '/rooms/buildings' ? { buildings: ['A'] } : { rooms: [room] }));
    view();
    expect(await screen.findByText('Reserved')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View schedule' })).toHaveAttribute('href', '/rooms/1?date=2026-12-22&start=10%3A00&end=11%3A00');
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '10:00' } });
    expect(screen.getByRole('alert')).toHaveTextContent(/end time after/i);
    expect(screen.queryByText('Reserved')).not.toBeInTheDocument();
  });
  it('discards an outdated response after the search changes', async () => {
    let resolveOld;
    api.mockImplementation(url => url === '/rooms/buildings' ? Promise.resolve({ buildings: ['A'] }) : url.includes('type=lab') ? Promise.resolve({ rooms: [] }) : new Promise(resolve => { resolveOld = resolve; }));
    view();
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'lab' } });
    expect(await screen.findByText('No rooms match these filters.')).toBeInTheDocument();
    await act(async () => resolveOld({ rooms: [room] }));
    expect(screen.queryByText('Study room')).not.toBeInTheDocument();
  });
  it('asks the server for favorite rooms only when the filter is ticked', async () => {
    api.mockImplementation(url => Promise.resolve(url === '/rooms/buildings' ? { buildings: [] } : { rooms: [room] }));
    view();
    expect(await screen.findByText('Reserved')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Favorites only'));
    await waitFor(() => expect(api).toHaveBeenLastCalledWith(expect.stringContaining('favorites=true')));
  });
  it('shows an error and retries the current search', async () => {
    api.mockImplementation(url => url === '/rooms/buildings' ? Promise.resolve({ buildings: [] }) : Promise.reject(Error('Network unavailable')));
    view();
    expect(await screen.findByRole('alert')).toHaveTextContent('Network unavailable');
    api.mockResolvedValue({ rooms: [room] });
    fireEvent.click(screen.getByRole('button', { name: 'Retry search' }));
    await waitFor(() => expect(screen.getByText('Reserved')).toBeInTheDocument());
  });
});
