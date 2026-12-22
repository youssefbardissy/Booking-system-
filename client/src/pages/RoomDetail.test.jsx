import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import RoomDetail from './RoomDetail';
import { api } from '../api';

vi.mock('../api', () => ({ api: vi.fn(), todayStr: () => '2026-12-22', fmtTime: t => t.slice(11, 16) }));
vi.mock('../components/BookingForm', () => ({ default: () => null }));
const room = { id: 7, name: 'A-101', building: 'A', type: 'classroom', capacity: 30, equipment: [] };

describe('Room page favorites', () => {
  beforeEach(() => vi.resetAllMocks());
  it('shows a filled star for a saved room', async () => {
    api.mockImplementation(url => Promise.resolve(url === '/favorites' ? { roomIds: [7] } : url === '/rooms/7' ? { room } : { schedule: [] }));
    render(<MemoryRouter initialEntries={['/rooms/7']}><Routes><Route path="/rooms/:id" element={<RoomDetail />} /></Routes></MemoryRouter>);
    expect(await screen.findByRole('button', { name: 'Favorite A-101' })).toHaveAttribute('aria-pressed', 'true');
  });
});
