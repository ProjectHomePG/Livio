"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import authService from '@/services/authService';
import pgService from '@/services/pgService';

const PreferencesContext = createContext(undefined);

export function PreferencesProvider({ children }) {
  const [showTotalBeforeTax, setShowTotalBeforeTax] = useState(false);
  const [activeNavTab, setActiveNavTab] = useState('stays'); // 'stays' | 'experiences'
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [selectedLocation, setSelectedLocationState] = useState('all');
  const [userCoords, setUserCoordsState] = useState(null);
  const [isMapView, setIsMapView] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState(() => new Set());

  const setSelectedLocation = (value) => {
    setSelectedLocationState((prev) => {
      const next = typeof value === 'function' ? value(prev) : value;
      try {
        localStorage.setItem('livio_selected_location', next || 'all');
      } catch (e) {
        // ignore
      }
      return next;
    });
  };

  const setUserCoords = (value) => {
    setUserCoordsState((prev) => {
      const next = typeof value === 'function' ? value(prev) : value;
      try {
        if (next && typeof next.lat === 'number' && typeof next.lng === 'number') {
          localStorage.setItem('livio_user_coords', JSON.stringify(next));
        } else {
          localStorage.removeItem('livio_user_coords');
        }
      } catch (e) {
        // ignore
      }
      return next;
    });
  };

  const [searchParams, setSearchParams] = useState({
    location: '',
    checkIn: '',
    checkOut: '',
    duration: '',
    visitTime: '',
    guests: 1,
    sharing: 'ALL',
    gender: 'ALL',
    category: 'all',
    minPrice: '',
    maxPrice: '',
    amenities: [],
  });

  // Load preferences from localStorage on mount (Default to INR)
  useEffect(() => {
    try {
      const savedTaxPref = localStorage.getItem('livio_show_total_tax');
      if (savedTaxPref !== null) {
        setShowTotalBeforeTax(savedTaxPref === 'true');
      }

      const savedLocation = localStorage.getItem('livio_selected_location');
      if (savedLocation) {
        setSelectedLocationState(savedLocation);
      }

      const savedCoords = localStorage.getItem('livio_user_coords');
      if (savedCoords) {
        try {
          const parsed = JSON.parse(savedCoords);
          if (parsed && typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
            setUserCoordsState(parsed);
          }
        } catch {
          // ignore malformed coords
        }
      }
    } catch {
      // ignore
    }

    let mounted = true;
    async function loadFavoritesAndMerge() {
      if (authService.isAuthenticated()) {
        // Merge any guest wishlist items saved in localStorage into Supabase
        try {
          const localFavs = JSON.parse(localStorage.getItem('livio_local_favs') || '[]');
          if (Array.isArray(localFavs) && localFavs.length > 0) {
            await Promise.allSettled(localFavs.map((pgId) => pgService.addFavorite(pgId)));
            localStorage.removeItem('livio_local_favs');
          }
        } catch {
          // ignore merge errors
        }
        const ids = await pgService.getFavoriteIds();
        if (mounted) setFavoriteIds(new Set(ids));
      } else {
        try {
          const localFavs = JSON.parse(localStorage.getItem('livio_local_favs') || '[]');
          if (mounted) setFavoriteIds(new Set(localFavs));
        } catch {
          // ignore
        }
      }
    }
    loadFavoritesAndMerge();
    const handleAuthChanged = () => {
      loadFavoritesAndMerge();
    };
    window.addEventListener('livio-auth-changed', handleAuthChanged);
    return () => {
      mounted = false;
      window.removeEventListener('livio-auth-changed', handleAuthChanged);
    };
  }, []);

  const isFavorite = useCallback((pgId) => favoriteIds.has(pgId), [favoriteIds]);

  const toggleFavorite = useCallback(async (pgId) => {
    const currentlyFav = favoriteIds.has(pgId);
    const nextState = !currentlyFav;

    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (nextState) next.add(pgId);
      else next.delete(pgId);
      return next;
    });

    try {
      if (authService.isAuthenticated()) {
        if (nextState) {
          await pgService.addFavorite(pgId);
        } else {
          await pgService.removeFavorite(pgId);
        }
      } else {
        const localFavs = JSON.parse(localStorage.getItem('livio_local_favs') || '[]');
        const updated = nextState
          ? Array.from(new Set([...localFavs, pgId]))
          : localFavs.filter((id) => id !== pgId);
        localStorage.setItem('livio_local_favs', JSON.stringify(updated));
      }
    } catch (err) {
      console.warn('Favorite toggle error:', err);
    }
  }, [favoriteIds]);

  const toggleShowTotalBeforeTax = () => {
    setShowTotalBeforeTax((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('livio_show_total_tax', String(next));
      } catch (e) {}
      return next;
    });
  };

  const toggleMapView = () => {
    setIsMapView((prev) => !prev);
  };

  const formatPrice = (amountInInr) => {
    if (!amountInInr) return '0';
    let numeric = Number(amountInInr);
    if (showTotalBeforeTax) {
      // Standard total with 12% GST / maintenance included
      numeric = Math.round(numeric * 1.12);
    }

    return `₹${Math.round(numeric).toLocaleString('en-IN')}`;
  };

  return (
    <PreferencesContext.Provider
      value={{
        showTotalBeforeTax,
        toggleShowTotalBeforeTax,
        formatPrice,
        activeNavTab,
        setActiveNavTab,
        isFilterModalOpen,
        setIsFilterModalOpen,
        isSearchModalOpen,
        setIsSearchModalOpen,
        selectedLocation,
        setSelectedLocation,
        userCoords,
        setUserCoords,
        searchParams,
        setSearchParams,
        isMapView,
        setIsMapView,
        toggleMapView,
        favoriteIds,
        isFavorite,
        toggleFavorite,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    return {
      showTotalBeforeTax: false,
      toggleShowTotalBeforeTax: () => {},
      formatPrice: (p) => `₹${Number(p || 0).toLocaleString('en-IN')}`,
      activeNavTab: 'stays',
      setActiveNavTab: () => {},
      isFilterModalOpen: false,
      setIsFilterModalOpen: () => {},
      isSearchModalOpen: false,
      setIsSearchModalOpen: () => {},
      selectedLocation: 'all',
      setSelectedLocation: () => {},
      userCoords: null,
      setUserCoords: () => {},
      searchParams: {},
      setSearchParams: () => {},
      isMapView: false,
      setIsMapView: () => {},
      toggleMapView: () => {},
      favoriteIds: new Set(),
      isFavorite: () => false,
      toggleFavorite: async () => {},
    };
  }
  return ctx;
}
