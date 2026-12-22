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
});
