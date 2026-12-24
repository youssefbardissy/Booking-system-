import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MyReports from './MyReports';
import { api } from '../api';

vi.mock('../api', () => ({ api: vi.fn(), fmtDate: () => 'Wed, Dec 23' }));
const report = { id: 1, roomName: 'A-101', building: 'Building A', category: 'equipment', description: 'Projector is broken', status: 'open', createdAt: '2026-12-22 10:00:00', resolvedAt: null };
const view = () => render(<MemoryRouter><MyReports /></MemoryRouter>);

describe('My reports', () => {
  beforeEach(() => vi.resetAllMocks());
  it('lists my reports with their status', async () => {
    api.mockResolvedValue({ reports: [report] });
    view();
    expect(await screen.findByText('Projector is broken')).toBeInTheDocument();
    expect(screen.getByText('open')).toBeInTheDocument();
    expect(api).toHaveBeenCalledWith('/reports/mine');
  });
  it('shows the resolved date for fixed problems', async () => {
    api.mockResolvedValue({ reports: [{ ...report, status: 'resolved', resolvedAt: '2026-12-23 09:00:00' }] });
    view();
    expect(await screen.findByText(/resolved Wed, Dec 23/)).toBeInTheDocument();
  });
  it('shows the error and loads again on retry', async () => {
    api.mockRejectedValueOnce(Error('Network unavailable')).mockResolvedValue({ reports: [report] });
    view();
    expect(await screen.findByRole('alert')).toHaveTextContent('Network unavailable');
    await act(() => screen.getByRole('button', { name: 'Try again' }).click());
    expect(await screen.findByText('Projector is broken')).toBeInTheDocument();
  });
  it('explains when there are no reports', async () => {
    api.mockResolvedValue({ reports: [] });
    view();
    expect(await screen.findByText('You have not reported any problems.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse rooms' })).toHaveAttribute('href', '/');
  });
});
