import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './auth';
import { api, setToken } from './api';

vi.mock('./api', () => ({ api: vi.fn(), getToken: () => null, setToken: vi.fn() }));
vi.mock('./pages/Register', () => ({ default: () => <div>Register Page</div> }));
vi.mock('./pages/Rooms', () => ({ default: () => <div>Rooms Page</div> }));
vi.mock('./pages/RoomDetail', () => ({ default: () => <div>Room Detail</div> }));
vi.mock('./pages/MyBookings', () => ({ default: () => <div>My Bookings</div> }));
vi.mock('./pages/Admin', () => ({ default: () => <div>Admin Page</div> }));

function renderApp(path = '/login') {
  return render(<MemoryRouter initialEntries={[path]}><AuthProvider><App /></AuthProvider></MemoryRouter>);
}

function submitLogin() {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'user@example.test' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'example-password' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
}

describe('dedicated administrator login', () => {
  beforeEach(() => vi.resetAllMocks());

  it('links to admin login without displaying demo credentials', () => {
    renderApp();
    expect(screen.queryByText(/demo accounts/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Admin Login' }));
    expect(screen.getByRole('heading', { name: 'Admin sign in' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Create one' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to student sign in' })).toBeInTheDocument();
  });

  it('rejects a non-admin account before storing a session', async () => {
    api.mockResolvedValue({ token: 'student-token', user: { name: 'Student', role: 'student' } });
    renderApp('/admin/login');
    submitLogin();
    expect(await screen.findByText('Administrator access is required.')).toBeInTheDocument();
    expect(setToken).not.toHaveBeenCalled();
    expect(screen.queryByText('Admin Page')).not.toBeInTheDocument();
  });

  it('routes a successful admin login to the admin dashboard', async () => {
    api.mockResolvedValue({ token: 'admin-token', user: { name: 'Admin User', role: 'admin' } });
    renderApp('/admin/login');
    submitLogin();
    expect(await screen.findByText('Admin Page')).toBeInTheDocument();
    expect(setToken).toHaveBeenCalledWith('admin-token');
    expect(screen.queryByRole('link', { name: 'Admin Login' })).not.toBeInTheDocument();
  });

  it('retains ordinary student sign-in and registration discovery', async () => {
    api.mockResolvedValue({ token: 'student-token', user: { name: 'Student', role: 'student' } });
    renderApp();
    expect(screen.getByRole('link', { name: 'Create one' })).toBeInTheDocument();
    submitLogin();
    await waitFor(() => expect(screen.getByText('Rooms Page')).toBeInTheDocument());
    expect(setToken).toHaveBeenCalledWith('student-token');
  });
});
