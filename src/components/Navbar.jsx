import React, { useState } from 'react';
import { Compass, Menu, X } from 'lucide-react';

const NAV_ITEMS = [
  { id: 'home', label: 'Home' },
  { id: 'map', label: 'Explore Map' },
  { id: 'nature', label: 'Nature' },
  { id: 'hydration', label: 'Hydration' },
  { id: 'community', label: 'Community' },
  { id: 'passport', label: 'My Passport' },
];

export function Navbar({ activePage, onNavigate }) {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleNav = (id) => {
    onNavigate(id);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 bg-[#F7F6EF]/95 backdrop-blur-md border-b border-[#174C38]/12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <button
          onClick={() => handleNav('home')}
          className="flex items-center gap-2.5 shrink-0 focus:outline-none group"
          aria-label="NATURENAV Home"
        >
          <span className="w-9 h-9 rounded-lg bg-[#174C38] flex items-center justify-center text-[#F7F6EF] group-hover:bg-[#103B2D] transition-colors">
            <Compass className="w-5 h-5" strokeWidth={2.2} />
          </span>
          <span className="font-display font-bold tracking-tight text-[20px] text-[#103B2D]">
            NATURENAV
          </span>
        </button>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'text-[#174C38] bg-[#DCE8D8]/75 font-semibold'
                    : 'text-[#68756C] hover:text-[#202B25] hover:bg-[#174C38]/5'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          <button
            onClick={() => handleNav('map')}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#174C38] hover:bg-[#103B2D] text-[#FFFFFF] text-sm font-semibold transition-colors whitespace-nowrap"
          >
            Start Exploring
          </button>

          <button
            onClick={() => setMenuOpen((o) => !o)}
            className="lg:hidden p-2 rounded-lg text-[#174C38] hover:bg-[#DCE8D8]/60 transition-colors"
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {menuOpen && (
        <div className="lg:hidden bg-[#FFFFFF] border-b border-[#174C38]/12 px-4 py-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#DCE8D8]/75 text-[#174C38] font-semibold'
                    : 'text-[#202B25] hover:bg-[#F7F6EF]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            onClick={() => handleNav('about')}
            className={`w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              activePage === 'about'
                ? 'bg-[#DCE8D8]/75 text-[#174C38] font-semibold'
                : 'text-[#68756C] hover:bg-[#F7F6EF]'
            }`}
          >
            About NATURENAV
          </button>
          <div className="pt-2">
            <button
              onClick={() => handleNav('map')}
              className="w-full py-2.5 rounded-lg bg-[#174C38] text-white text-sm font-semibold"
            >
              Start Exploring
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
