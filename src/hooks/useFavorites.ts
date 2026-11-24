import { useState, useEffect } from "react";

interface FavoritesHook {
  favorites: string[];
  isFavorite: (packId: string) => boolean;
  toggleFavorite: (packId: string) => void;
}

export function useFavorites(): FavoritesHook {
  const [favorites, setFavorites] = useState<string[]>(() => {
    const stored = localStorage.getItem("bf_favorites_ids");
    return stored ? JSON.parse(stored) : [];
  });

  useEffect(() => {
    localStorage.setItem("bf_favorites_ids", JSON.stringify(favorites));
  }, [favorites]);

  const isFavorite = (packId: string) => favorites.includes(packId);

  const toggleFavorite = (packId: string) => {
    setFavorites((prev) =>
      prev.includes(packId)
        ? prev.filter((id) => id !== packId)
        : [...prev, packId]
    );
  };

  return { favorites, isFavorite, toggleFavorite };
}
