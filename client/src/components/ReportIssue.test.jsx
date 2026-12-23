import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render as renderPlain, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ReportIssue from './ReportIssue';
import { api } from '../api';

vi.mock('../api', () => ({ api: vi.fn() }));
const room = { id: 3, name: 'A-101' };
const render = ui => renderPlain(<MemoryRouter>{ui}</MemoryRouter>);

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
  it('keeps the text and shows the server error when sending fails', async () => {
    api.mockImplementation((url, opts) => opts ? Promise.reject(Error('Room not found')) : Promise.resolve({ open: 0 }));
    render(<ReportIssue room={room} />);
    fireEvent.change(screen.getByLabelText('What is wrong?'), { target: { value: 'Broken chair' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send report' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Room not found');
    expect(screen.getByLabelText('What is wrong?')).toHaveValue('Broken chair');
  });
  it('warns when problems are already open for the room', async () => {
    api.mockResolvedValue({ open: 2 });
    render(<ReportIssue room={room} />);
    await waitFor(() => expect(screen.getByText(/2 open problems/)).toBeInTheDocument());
  });
});
