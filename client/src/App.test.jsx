import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { useAuth } from './auth';

vi.mock('./auth', () => ({ useAuth: vi.fn() }));
vi.mock('./pages/Login', () => ({ default: () => <div>Login Page</div> }));
vi.mock('./pages/Register', () => ({ default: () => <div>Register Page</div> }));
vi.mock('./pages/Rooms', () => ({ default: () => <div>Rooms Page</div> }));
vi.mock('./pages/RoomDetail', () => ({ default: () => <div>Room Detail</div> }));
vi.mock('./pages/MyBookings', () => ({ default: () => <div>My Bookings</div> }));
vi.mock('./pages/MyReports', () => ({ default: () => <div>My Reports Page</div> }));
vi.mock('./pages/Admin', () => ({ default: () => <div>Admin Page</div> }));

describe('App routing and auth guard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows loading indicator while auth is resolving', () => {
    useAuth.mockReturnValue({ user: null, loading: true, signOut: vi.fn() });
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );
    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });

  it('redirects unauthenticated users from protected routes to login', () => {
    useAuth.mockReturnValue({ user: null, loading: false, signOut: vi.fn() });
    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <App />
      </MemoryRouter>
    );
    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('redirects non-admin users away from admin route', () => {
    useAuth.mockReturnValue({
      user: { name: 'Omar', role: 'student' },
      loading: false,
      signOut: vi.fn(),
    });
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>
    );
    expect(screen.getByText('Rooms Page')).toBeInTheDocument();
  });
});

describe('campus entry', () => {
  it('offers sign-in and registration without rendering private rooms', () => {
    useAuth.mockReturnValue({ user: null, loading: false });
    render(<MemoryRouter><App /></MemoryRouter>);
    expect(screen.getByRole('link', { name: /sign in to find/i })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: /create an account/i })).toHaveAttribute('href', '/register');
    expect(screen.queryByText('Rooms Page')).not.toBeInTheDocument();
  });

  it.each(['/rooms/1', '/admin'])('keeps %s private', (path) => {
    useAuth.mockReturnValue({ user: null, loading: false });
    render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });
});

describe('My reports route', () => {
  it('opens My reports for a signed-in user', () => {
    useAuth.mockReturnValue({ user: { name: 'Student Demo', role: 'student' }, loading: false, signOut: vi.fn() });
    render(<MemoryRouter initialEntries={['/reports']}><App /></MemoryRouter>);
    expect(screen.getByText('My Reports Page')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'My reports' })).toHaveAttribute('href', '/reports');
  });
  it('sends guests to sign in', () => {
    useAuth.mockReturnValue({ user: null, loading: false, signOut: vi.fn() });
    render(<MemoryRouter initialEntries={['/reports']}><App /></MemoryRouter>);
    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });
});
