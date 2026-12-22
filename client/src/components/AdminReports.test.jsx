import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import AdminReports from './AdminReports';
import { api } from '../api';

vi.mock('../api', () => ({ api: vi.fn(), fmtDate: () => 'Tue, 22 Dec' }));
const report = { id: 4, roomName: 'A-101', building: 'Building A', category: 'equipment', description: 'Projector is broken', userName: 'Student Demo', status: 'open', createdAt: '2026-12-22 10:00:00' };

describe('AdminReports', () => {
  beforeEach(() => vi.resetAllMocks());
  it('lists open reports first', async () => {
    api.mockResolvedValue({ reports: [report] });
    render(<AdminReports />);
    expect(await screen.findByText('Projector is broken')).toBeInTheDocument();
    expect(api).toHaveBeenCalledWith('/reports?status=open');
  });
  it('resolves a report and reloads the list', async () => {
    api.mockImplementation((url, opts) => Promise.resolve(opts ? { report: { ...report, status: 'resolved' } } : { reports: api.mock.calls.length > 2 ? [] : [report] }));
    render(<AdminReports />);
    fireEvent.click(await screen.findByRole('button', { name: 'Mark resolved' }));
    expect(api).toHaveBeenCalledWith('/reports/4/resolve', { method: 'PATCH' });
    expect(await screen.findByText('No reports to show.')).toBeInTheDocument();
  });
  it('switches the status filter', async () => {
    api.mockResolvedValue({ reports: [] });
    render(<AdminReports />);
    fireEvent.change(await screen.findByLabelText('Show'), { target: { value: 'resolved' } });
    await waitFor(() => expect(api).toHaveBeenLastCalledWith('/reports?status=resolved'));
  });
});
