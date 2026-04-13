import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';

export const ProfileDropdown = () => {
  const { user, logout } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getInitials = (name) => {
    return name
      ?.split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'U';
  };

  const handleLogout = () => {
    logout();
    setIsOpen(false);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Trigger Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 rounded-full border-2 border-pink-100 bg-white p-1 pr-3 transition-all hover:border-brand-300 hover:shadow-md"
      >
        {/* Avatar */}
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-rose-500 text-xs font-bold text-white">
          {user?.profileImageUrl ? (
            <img
              src={user.profileImageUrl}
              alt={user.fullName}
              className="h-full w-full rounded-full object-cover"
            />
          ) : (
            getInitials(user?.fullName)
          )}
        </div>
        
        {/* User Info - Hidden on mobile */}
        <div className="hidden text-left sm:block">
          <p className="text-sm font-semibold text-ink-900">{user?.fullName}</p>
          <p className="text-xs text-ink-500">{user?.email}</p>
        </div>

        {/* Chevron */}
        <svg
          className={`h-4 w-4 text-ink-500 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute right-0 z-50 mt-2 w-64 origin-top-right animate-in fade-in slide-in-from-top-2 rounded-2xl border border-pink-100 bg-white shadow-xl">
          {/* User Info Header - Mobile */}
          <div className="border-b border-pink-100 p-4 sm:hidden">
            <p className="font-semibold text-ink-900">{user?.fullName}</p>
            <p className="text-sm text-ink-500">{user?.email}</p>
          </div>

          {/* Menu Items */}
          <div className="p-2">
            <Link
              to="/profile"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-ink-700 transition-colors hover:bg-pink-50 hover:text-brand-700"
            >
              <span className="text-lg">👤</span>
              <span>My Profile</span>
            </Link>

            <Link
              to="/orders"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-ink-700 transition-colors hover:bg-pink-50 hover:text-brand-700"
            >
              <span className="text-lg">📦</span>
              <span>My Orders</span>
            </Link>

            <Link
              to="/addresses"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-ink-700 transition-colors hover:bg-pink-50 hover:text-brand-700"
            >
              <span className="text-lg">📍</span>
              <span>Saved Addresses</span>
            </Link>

            <Link
              to="/settings"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-ink-700 transition-colors hover:bg-pink-50 hover:text-brand-700"
            >
              <span className="text-lg">⚙️</span>
              <span>Settings</span>
            </Link>
          </div>

          {/* Logout */}
          <div className="border-t border-pink-100 p-2">
            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50"
            >
              <span className="text-lg">🚪</span>
              <span>Logout</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
