import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  BarChart3,
  Users,
  LogOut,
  Menu,
  X,
  GraduationCap,
  Bell,
  ChevronDown,
  Megaphone,
  Calendar,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const Navbar: React.FC = () => {
  const { userProfile, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const links = [
    {
      to: '/dashboard',
      icon: <LayoutDashboard size={18} />,
      label: 'Dashboard',
      roles: ['student', 'faculty', 'admin'],
    },
    {
      to: '/attendance',
      icon: <BookOpen size={18} />,
      label: 'Attendance',
      roles: ['student', 'faculty', 'admin'],
    },
    {
      to: '/timetable',
      icon: <Calendar size={18} />,
      label: 'Schedule',
      roles: ['student', 'faculty', 'admin'],
    },
    {
      to: '/notices',
      icon: <Megaphone size={18} />,
      label: 'Notices',
      roles: ['student', 'faculty', 'admin'],
    },
    {
      to: '/reports',
      icon: <BarChart3 size={18} />,
      label: 'Reports',
      roles: ['student', 'faculty', 'admin'],
    },
    {
      to: '/admin/users',
      icon: <Users size={18} />,
      label: 'Manage Users',
      roles: ['admin'],
    },
  ];

  const visibleLinks = links.filter((l) =>
    userProfile ? l.roles.includes(userProfile.role) : false
  );

  const roleBadge = () => {
    if (!userProfile) return null;
    const map: Record<string, string> = {
      student: 'badge-student',
      faculty: 'badge-faculty',
      admin: 'badge-admin',
    };
    return (
      <span className={map[userProfile.role]}>
        {userProfile.role.charAt(0).toUpperCase() + userProfile.role.slice(1)}
      </span>
    );
  };

  return (
    <nav className="glass border-b border-white/10 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-gradient-to-br from-primary-500 to-purple-600 rounded-lg flex items-center justify-center shadow-glow">
              <GraduationCap size={18} className="text-white" />
            </div>
            <span className="font-bold text-lg gradient-text">SmartAttend</span>
          </Link>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-1">
            {visibleLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={`nav-link text-sm ${location.pathname === link.to ? 'active' : ''}`}
              >
                {link.icon}
                {link.label}
              </Link>
            ))}
          </div>

          {/* Right side */}
          <div className="flex items-center gap-3">
            {/* Notification bell */}
            <button className="w-9 h-9 flex items-center justify-center rounded-xl text-white/60 hover:text-white hover:bg-white/10 transition-all">
              <Bell size={18} />
            </button>

            {/* Profile dropdown */}
            <div className="relative">
              <button
                onClick={() => setProfileOpen(!profileOpen)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/10 transition-all"
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm overflow-hidden">
                  {userProfile?.photoURL ? (
                    <img src={userProfile.photoURL} alt="avatar" className="w-full h-full object-cover" />
                  ) : (
                    userProfile?.name?.charAt(0).toUpperCase() || 'U'
                  )}
                </div>
                <div className="hidden sm:flex flex-col items-start">
                  <span className="text-white text-sm font-medium leading-none">{userProfile?.name}</span>
                  <span className="mt-0.5">{roleBadge()}</span>
                </div>
                <ChevronDown size={14} className={`text-white/50 transition-transform ${profileOpen ? 'rotate-180' : ''}`} />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-48 glass-card border border-white/10 rounded-xl shadow-xl p-2 z-50">
                  <div className="px-3 py-2 mb-1 border-b border-white/10">
                    <p className="text-white/80 text-sm font-medium truncate">{userProfile?.email}</p>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-3 py-2 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg text-sm font-medium transition-all"
                  >
                    <LogOut size={15} />
                    Sign out
                  </button>
                </div>
              )}
            </div>

            {/* Mobile menu button */}
            <button
              className="md:hidden w-9 h-9 flex items-center justify-center rounded-xl text-white/60 hover:text-white hover:bg-white/10 transition-all"
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        {mobileOpen && (
          <div className="md:hidden py-3 border-t border-white/10 flex flex-col gap-1 animate-fade-in">
            {visibleLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setMobileOpen(false)}
                className={`nav-link ${location.pathname === link.to ? 'active' : ''}`}
              >
                {link.icon}
                {link.label}
              </Link>
            ))}
            <button
              onClick={handleLogout}
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-red-400 hover:bg-red-500/10 transition-all font-medium"
            >
              <LogOut size={18} />
              Sign Out
            </button>
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
