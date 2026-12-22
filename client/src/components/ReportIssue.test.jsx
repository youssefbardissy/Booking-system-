import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ReportIssue from './ReportIssue';
import { api } from '../api';

vi.mock('../api', () => ({ api: vi.fn() }));
const room = { id: 3, name: 'A-101' };

describe('ReportIssue', () => {
  beforeEach(() => vi.resetAllMocks());
  it('sends the chosen category and description', async () => {
    api.mockImplementation((url, opts) => Promise.resolve(opts ? { report: {} } : { open: 0 }));
    render(<ReportIssue room={room} />);
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'furniture' } });
    fireEvent.change(screen.getByLabelText('What is wrong?'), { target: { value: 'Broken chair' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send report' }));
    expect(await screen.findByText(/campus team will look/)).toBeInTheDocument();
    expect(api).toHaveBeenCalledWith('/reports', { method: 'POST', body: { roomId: 3, category: 'furniture', description: 'Broken chair' } });
  });
});
