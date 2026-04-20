import React from 'react';
import Navbar from './Navbar';

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  return (
    <div className="min-h-screen flex flex-col mesh-gradient">
      <Navbar />
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 relative z-10">
        {children}
      </main>
      <footer className="border-t border-white/5 py-4 text-center text-white/20 text-xs relative z-10">
        © {new Date().getFullYear()} SmartAttend — AI-Powered Attendance Management System
      </footer>
    </div>
  );
};

export default Layout;
