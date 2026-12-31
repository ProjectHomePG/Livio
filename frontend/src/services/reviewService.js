import { supabase } from '../lib/supabase';
import authService from './authService';

async function fetchPublicProfileMap(ids) {
  const uniqueIds = Array.from(new Set((ids || []).filter(Boolean)));
  const map = new Map();
  if (uniqueIds.length === 0) return map;
  const { data, error } = await supabase
    .from('public_profiles')
    .select('id, name, role')
    .in('id', uniqueIds);
  if (!error && Array.isArray(data)) {
    data.forEach((p) => map.set(p.id, p));
  }
  return map;
}

export const reviewService = {
  getByPgId: async (pgId) => {
    try {
      const { data, error } = await supabase
        .from('reviews')
        .select('id, rating, comment, created_at, user_id')
        .eq('pg_id', pgId)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);

      const profileMap = await fetchPublicProfileMap((data || []).map((r) => r.user_id));

      return (data || []).map((review) => ({
        id: review.id,
        rating: review.rating,
        comment: review.comment,
        createdAt: review.created_at,
        user: profileMap.get(review.user_id) || { id: review.user_id, name: 'Resident' },
      }));
    } catch (error) {
      console.warn('Reviews fetch failed:', error);
      return [];
    }
  },

  /** Admin view: all reviews across all listings. */
  getAll: async () => {
    try {
      const { data, error } = await supabase
        .from('reviews')
        .select('id, rating, comment, created_at, pg_id, pg:pgs(id, title, city, slug), user:profiles(id, name, email)')
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data || []).map((review) => ({
        id: review.id,
        rating: review.rating,
        comment: review.comment,
        createdAt: review.created_at,
        pgId: review.pg_id,
        pg: review.pg,
        user: review.user,
      }));
    } catch (error) {
      console.warn('All reviews fetch failed:', error);
      return [];
    }
  },

  /** Owner view: only reviews left on properties owned by the signed-in host. */
  getForOwner: async (ownerProfileId) => {
    if (!ownerProfileId) return [];
    try {
      const { data: myPgs, error: pgErr } = await supabase
        .from('pgs')
        .select('id')
        .eq('owner_id', ownerProfileId);
      if (pgErr || !myPgs?.length) return [];

      const pgIds = myPgs.map((p) => p.id);
      const { data, error } = await supabase
        .from('reviews')
        .select('id, rating, comment, created_at, pg_id, user_id, pg:pgs(id, title, city, slug)')
        .in('pg_id', pgIds)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);

      const profileMap = await fetchPublicProfileMap((data || []).map((r) => r.user_id));
      return (data || []).map((review) => ({
        id: review.id,
        rating: review.rating,
        comment: review.comment,
        createdAt: review.created_at,
        pgId: review.pg_id,
        pg: review.pg,
        user: profileMap.get(review.user_id) || { id: review.user_id, name: 'Resident' },
      }));
    } catch (error) {
      console.warn('Owner reviews fetch failed:', error);
      return [];
    }
  },

  /** Customer view: reviews written by the currently signed-in user. */
  getMine: async (userProfileId) => {
    if (!userProfileId) return [];
    try {
      const { data, error } = await supabase
        .from('reviews')
        .select('id, rating, comment, created_at, pg_id, pg:pgs(id, title, city, slug)')
        .eq('user_id', userProfileId)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data || []).map((review) => ({
        id: review.id,
        rating: review.rating,
        comment: review.comment,
        createdAt: review.created_at,
        pgId: review.pg_id,
        pg: review.pg,
      }));
    } catch (error) {
      console.warn('My reviews fetch failed:', error);
      return [];
    }
  },

  create: async (pgId, rating, comment) => {
    const user = authService.getCurrentUser();
    if (!user) throw new Error('You must be signed in to submit a review.');

    const numericRating = Math.round(Number(rating));
    if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
      throw new Error('Rating must be between 1 and 5.');
    }
    const cleanComment = String(comment || '').trim();
    if (cleanComment.length > 2000) {
      throw new Error('Review comment must be 2,000 characters or fewer.');
    }

    const { data, error } = await supabase
      .from('reviews')
      .insert({
        pg_id: pgId,
        user_id: user.id,
        rating: numericRating,
        comment: cleanComment,
      })
      .select('id, rating, comment, created_at, user_id')
      .single();

    if (error) throw new Error(error.message);
    return {
      id: data.id,
      rating: data.rating,
      comment: data.comment,
      createdAt: data.created_at,
      user: { id: user.id, name: user.name },
    };
  },

  delete: async (id) => {
    const { error } = await supabase.from('reviews').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return true;
  },
};

export default reviewService;
