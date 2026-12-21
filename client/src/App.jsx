import { Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import Login from './pages/Login';
import Register from './pages/Register';
import Rooms from './pages/Rooms';
import RoomDetail from './pages/RoomDetail';
import MyBookings from './pages/MyBookings';
import Admin from './pages/Admin';

function Protected({ children, admin }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="muted center" role="status" aria-live="polite">Loading...</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (admin && user.role !== 'admin') return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const { user, signOut } = useAuth();

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <span className="logo">NR</span> Nile Rooms
          {!user && <NavLink className="btn ghost small" to="/admin/login">Admin Login</NavLink>}
        </div>
        {user && (
          <nav>
            <NavLink to="/" end>Rooms</NavLink>
            <NavLink to="/bookings">My bookings</NavLink>
            {user.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
            <span className="who">
              {user.name} <em>{user.role}</em>
            </span>
            <button className="btn ghost small" onClick={signOut}>Sign out</button>
          </nav>
        )}
      </header>

      <main className="container">
        <Routes>
          <Route path="/login" element={user ? <Navigate to="/" /> : <Login key="student" />} />
          <Route path="/admin/login" element={user ? <Navigate to={user.role === 'admin' ? '/admin' : '/'} replace /> : <Login key="admin" adminOnly />} />
          <Route path="/register" element={user ? <Navigate to="/" /> : <Register />} />
          <Route path="/" element={<Protected><Rooms /></Protected>} />
          <Route path="/rooms/:id" element={<Protected><RoomDetail /></Protected>} />
          <Route path="/bookings" element={<Protected><MyBookings /></Protected>} />
          <Route path="/admin" element={<Protected admin><Admin /></Protected>} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </>
  );
}

