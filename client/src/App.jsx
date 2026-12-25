import { Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import ThemeToggle from './components/ThemeToggle';
import Login from './pages/Login';
import Register from './pages/Register';
import Rooms from './pages/Rooms';
import RoomDetail from './pages/RoomDetail';
import MyBookings from './pages/MyBookings';
import MyReports from './pages/MyReports';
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
          <ThemeToggle />
        </div>
        {user && (
          <nav>
            <NavLink to="/" end>Rooms</NavLink>
            <NavLink to="/bookings">My bookings</NavLink>
            <NavLink to="/reports">My reports</NavLink>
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
          <Route path="/" element={<Home />} />
          <Route path="/rooms/:id" element={<Protected><RoomDetail /></Protected>} />
          <Route path="/bookings" element={<Protected><MyBookings /></Protected>} />
          <Route path="/reports" element={<Protected><MyReports /></Protected>} />
          <Route path="/admin" element={<Protected admin><Admin /></Protected>} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </>
  );
}


function Home() {
  const { user, loading } = useAuth();
  if (loading || user) return <Protected><Rooms /></Protected>;

  return (
    <div className="welcome">
      <section className="campus">
        <p>Nile University</p>
        <h1>Your space.<br /><span>Your time.</span></h1>
        <p>Choose a room, check its schedule and book a space on campus.</p>
        <div className="actions">
          <NavLink to="/login" className="btn">Sign in to find a room →</NavLink>
          <NavLink to="/register">Create an account</NavLink>
        </div>
      </section>
      <h2>Explore campus spaces</h2>
      <dl className="spaces">
        <div><dt>Classrooms</dt><dd>Lectures and study groups</dd></div>
        <div><dt>Laboratories</dt><dd>Practical sessions</dd></div>
        <div><dt>Meeting rooms</dt><dd>Project discussions</dd></div>
        <div><dt>Halls</dt><dd>Events and seminars require approval</dd></div>
      </dl>
    </div>
  );
}
