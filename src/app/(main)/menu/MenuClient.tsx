'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { AnimatePresence } from 'framer-motion';
import MenuItemCard from '@/components/menu/MenuItemCard';
import { Search, ChevronDown } from 'lucide-react';
import { menuItems, MENU_CATEGORIES, getFromPrice } from '@/data/menuData';
import type { MenuItem } from '@/data/menuData';

export default function MenuClient() {
  const [searchTerm, setSearchTerm] = useState('');
  const [openCategories, setOpenCategories] = useState<Set<string>>(new Set());
  
  // Filter states
  const [vegetarianOnly, setVegetarianOnly] = useState(false);
  const [spicyOnly, setSpicyOnly] = useState(false);
  const [under500Only, setUnder500Only] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Dynamically get categories from menu items in flyer order
  const categories = useMemo(() => {
    if (!menuItems || menuItems.length === 0) return [];
    const uniqueCategories = [...new Set(menuItems.map(item => item.category))];
    const categoryOrder = [...MENU_CATEGORIES];
    
    return uniqueCategories.sort((a, b) => {
      const aIndex = categoryOrder.indexOf(a as (typeof MENU_CATEGORIES)[number]);
      const bIndex = categoryOrder.indexOf(b as (typeof MENU_CATEGORIES)[number]);
      if (aIndex === -1 && bIndex === -1) return a.localeCompare(b);
      if (aIndex === -1) return 1;
      if (bIndex === -1) return -1;
      return aIndex - bIndex;
    });
  }, []);

  // Filter menu items based on search and special filters
  const filteredMenuItems = useMemo(() => {
    let filtered = menuItems;
    
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(item => 
        item.name.toLowerCase().includes(term) ||
        item.description.toLowerCase().includes(term) ||
        item.category.toLowerCase().includes(term)
      );
    }
    
    if (vegetarianOnly) {
      filtered = filtered.filter(item => item.isvegetarian);
    }
    
    if (spicyOnly) {
      filtered = filtered.filter(item => item.isspicy);
    }
    
    if (under500Only) {
      filtered = filtered.filter(item => getFromPrice(item) < 500);
    }
    
    return filtered;
  }, [searchTerm, vegetarianOnly, spicyOnly, under500Only]);

  // Initialize open categories when categories are available
  useEffect(() => {
    if (categories.length > 0 && openCategories.size === 0) {
      setOpenCategories(new Set(categories));
    }
  }, [categories, openCategories.size]);

  const handleSearch = useCallback((searchTerm: string) => {
    setSearchTerm(searchTerm);
  }, []);

  const toggleCategory = useCallback((category: string) => {
    setOpenCategories(prev => {
      const newSet = new Set(prev);
      if (newSet.has(category)) {
        newSet.delete(category);
      } else {
        newSet.add(category);
      }
      return newSet;
    });
  }, []);

  // Memoized search input handler
  const handleSearchInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    handleSearch(e.target.value);
  }, [handleSearch]);

  return (
    <div className="overflow-x-hidden bg-white">
      <div className="mx-auto w-full max-w-[1200px]">
        {/* Search and Filter Section */}
        <div className="mb-8">
          {/* Filter Pills and Search Bar Row */}
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 mb-4">
            {/* Filter Pills - Left Side */}
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <button
                onClick={() => setVegetarianOnly(prev => !prev)}
                className={`rounded-btn px-4 py-2 font-display text-xs font-bold uppercase tracking-wider transition-colors ${
                  vegetarianOnly
                    ? 'bg-green-600 text-white shadow-md'
                    : 'border border-gray-300 bg-white text-gray-700 hover:border-your-orange'
                }`}
              >
                Vegetarian
              </button>
              <button
                onClick={() => setSpicyOnly(prev => !prev)}
                className={`rounded-btn px-4 py-2 font-display text-xs font-bold uppercase tracking-wider transition-colors ${
                  spicyOnly
                    ? 'bg-your-orange text-white shadow-md'
                    : 'border border-gray-300 bg-white text-gray-700 hover:border-your-orange'
                }`}
              >
                Spicy
              </button>
              <button
                onClick={() => setUnder500Only(prev => !prev)}
                className={`rounded-btn px-4 py-2 font-display text-xs font-bold uppercase tracking-wider transition-colors ${
                  under500Only
                    ? 'bg-your-orange text-white shadow-md'
                    : 'border border-gray-300 bg-white text-gray-700 hover:border-your-orange'
                }`}
              >
                Under Rs. 500
              </button>
            </div>

            {/* Search Bar - Right Side */}
            <div className="relative w-full lg:w-80">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search for dishes..."
                value={searchTerm}
                onChange={handleSearchInput}
                className="w-full rounded-btn border-2 border-gray-200 bg-white py-3 pl-10 pr-4 shadow-sm transition-all duration-200 hover:shadow-md focus:border-your-orange focus:ring-2 focus:ring-your-orange"
              />
            </div>
          </div>
        </div>

        {/* Menu Items by Category */}
        <div className="divide-y divide-gray-200 bg-transparent rounded-none shadow-none border-none">
          <AnimatePresence>
            {categories.map((category) => {
              const categoryItems = filteredMenuItems.filter(item => item.category === category);
              if (categoryItems.length === 0) return null;

              return (
                <div key={category} className="border-0 rounded-none">
                  <button
                    onClick={() => toggleCategory(category)}
                    className="w-full text-center font-display font-bold py-1 md:py-2 px-0 text-base md:text-xl bg-transparent no-underline flex items-center justify-between hover:bg-gray-50 transition-colors"
                  >
                    <span className="flex-1 text-left font-display text-xl font-bold uppercase tracking-tight text-black md:text-2xl">{category}</span>
                    <span className="text-sm text-gray-500 mr-2">({categoryItems.length})</span>
                    <ChevronDown 
                      className={`w-5 h-5 transition-transform ${
                        openCategories.has(category) ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence>
                    {openCategories.has(category) && (
                      <div className="px-0 pb-6 pt-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                          {categoryItems.map(item => (
                            <MenuItemCard
                              key={item.id}
                              item={item}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </AnimatePresence>
        </div>

        {/* No Results Message */}
        {filteredMenuItems.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500 text-lg">No items found matching your search.</p>
            <button
              onClick={() => {
                setSearchTerm('');
                setVegetarianOnly(false);
                setSpicyOnly(false);
                setUnder500Only(false);
              }}
              className="mt-4 px-6 py-2 bg-your-orange text-white rounded-lg hover:bg-your-orange/90 transition-colors"
            >
              Clear Filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
