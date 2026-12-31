import { supabase } from '../lib/supabase';
import authService from './authService';

const LIST_SELECT =
  'id,title,slug,description,address,city,state,zip_code,price,price_single,price_double,price_triple,gender_type,sharing_type,property_type,status,latitude,longitude,rating,reviews_count,owner_id,created_at,updated_at,images(id,url,is_primary)';
const DETAIL_SELECT =
  LIST_SELECT +
  ', amenities(id,name,icon)' +
  ', pg_nearby_places(id,name,distance,type)' +
  ', reviews(id,rating,comment,created_at,user_id)';

const SNAKE_TO_CAMEL = {
  zip_code: 'zipCode',
  gender_type: 'genderType',
  sharing_type: 'sharingType',
  price_single: 'priceSingle',
  price_double: 'priceDouble',
  price_triple: 'priceTriple',
  google_place_id: 'googlePlaceId',
  google_maps_url: 'googleMapsUrl',
  property_type: 'propertyType',
  deposit_amount: 'depositAmount',
  maintenance_charges: 'maintenanceCharges',
  cancellation_policy: 'cancellationPolicy',
  reviews_count: 'reviewsCount',
  owner_id: 'ownerId',
  created_at: 'createdAt',
  updated_at: 'updatedAt',
};

function sanitizeSearchTerm(q) {
  return String(q || '')
    .replace(/[,()\\%_*."']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function filterValidHttpsUrls(urls) {
  if (!Array.isArray(urls)) return [];
  return urls
    .map((u) => String(u || '').trim())
    .filter((u) => {
      try {
        return new URL(u).protocol === 'https:';
      } catch {
        return false;
      }
    });
}

async function fetchPublicProfileMap(ids) {
  const uniqueIds = Array.from(
    new Set((ids || []).filter((id) => typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id)))
  );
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

function mapPg(row, profileMap = null) {
  if (!row) return row;
  const pg = {};
  for (const [key, value] of Object.entries(row)) {
    if (
      key === 'amenities' ||
      key === 'pg_nearby_places' ||
      key === 'owner' ||
      key === 'reviews' ||
      key === 'images'
    ) continue;
    pg[SNAKE_TO_CAMEL[key] || key] = value;
  }
  pg.images = (row.images || []).map((img) => ({
    id: img.id,
    url: img.url,
    isPrimary: img.is_primary,
  }));
  pg.amenities = row.amenities || [];
  pg.nearbyPlaces = (row.pg_nearby_places || []).map((place) => ({
    id: place.id,
    name: place.name,
    distance: place.distance,
    type: place.type,
  }));
  if (row.owner_id && profileMap?.has(row.owner_id)) {
    pg.owner = profileMap.get(row.owner_id);
  } else if (row.owner) {
    pg.owner = row.owner;
  }
  if (row.reviews) {
    pg.reviews = row.reviews.map((review) => ({
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      createdAt: review.created_at,
      user:
        (review.user_id && profileMap?.get(review.user_id)) ||
        review.user || { id: review.user_id, name: 'Resident' },
    }));
  }
  return pg;
}

function mapList(rows) {
  return (rows || []).map((row) => mapPg(row));
}

/** Form payload -> snake_case database row (only fields the UI can edit). */
function toRow(data) {
  const row = {};
  if (data.title !== undefined) row.title = data.title;
  if (data.description !== undefined) row.description = data.description;
  if (data.address !== undefined) row.address = data.address;
  if (data.city !== undefined) row.city = data.city;
  if (data.state !== undefined) row.state = data.state;
  if (data.zipCode !== undefined) row.zip_code = data.zipCode;
  if (data.price !== undefined) row.price = Number(data.price);
  if (data.priceSingle !== undefined && data.priceSingle !== null && data.priceSingle !== '') {
    row.price_single = Number(data.priceSingle);
  }
  if (data.priceDouble !== undefined && data.priceDouble !== null && data.priceDouble !== '') {
    row.price_double = Number(data.priceDouble);
  }
  if (data.priceTriple !== undefined && data.priceTriple !== null && data.priceTriple !== '') {
    row.price_triple = Number(data.priceTriple);
  }
  if (data.depositAmount !== undefined && data.depositAmount !== null && data.depositAmount !== '') {
    row.deposit_amount = Number(data.depositAmount);
  }
  if (data.phone !== undefined) row.phone = data.phone;
  if (data.rules !== undefined) row.rules = data.rules;
  if (data.genderType !== undefined) row.gender_type = data.genderType;
  if (data.sharingType !== undefined) row.sharing_type = data.sharingType;
  if (data.latitude !== undefined) {
    row.latitude = data.latitude === null || data.latitude === '' ? null : Number(data.latitude);
  }
  if (data.longitude !== undefined) {
    row.longitude = data.longitude === null || data.longitude === '' ? null : Number(data.longitude);
  }
  return row;
}

const BASE_PRICES = {
  mumbai: 15000, bangalore: 10000, bengaluru: 10000, delhi: 12000,
  pune: 8000, hyderabad: 9000, chennai: 8500, kolkata: 7000,
  gurugram: 14000, gurgaon: 14000, noida: 9000, ghaziabad: 7000,
};
const MULTIPLIERS = { SINGLE: 1.3, DOUBLE: 1.0, TRIPLE: 0.75, QUAD: 0.6 };

function estimatePrice(city, sharing) {
  const base = BASE_PRICES[(city || 'bangalore').toLowerCase()] ?? 10000;
  const mult = MULTIPLIERS[(sharing || 'SINGLE').toUpperCase()] ?? 1.0;
  return Math.round((base * mult) / 500) * 500;
}

function applyPriceFallback(row) {
  const isSet = (v) => v !== null && v !== undefined && v > 0;
  if ([row.price, row.price_single, row.price_double, row.price_triple].some(isSet)) return;
  row.price_single = estimatePrice(row.city, 'SINGLE');
  row.price_double = estimatePrice(row.city, 'DOUBLE');
  row.price_triple = estimatePrice(row.city, 'TRIPLE');
  row.price = row.price_single;
}

function slugify(title) {
  return (title || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function uniqueSlug(title) {
  const base = slugify(title) || 'pg-stay';
  let slug = base;
  for (let attempt = 2; attempt <= 50; attempt++) {
    const { data, error } = await supabase
      .from('pgs').select('id').eq('slug', slug).limit(1);
    if (error) throw new Error(error.message);
    if (!data.length) return slug;
    slug = `${base}-${attempt}`;
  }
  return `${base}-${Date.now().toString(36)}`;
}

async function orderImages(query) {
  return query.order('id', { referencedTable: 'images', ascending: true });
}

function throwIf(error, fallback) {
  if (error) throw new Error(error.message || fallback);
}

export const pgService = {
  getAll: async () => {
    const pageSize = 1000;
    const allRows = [];
    let offset = 0;

    while (true) {
      const { data, error } = await orderImages(
        supabase
          .from('pgs')
          .select(LIST_SELECT)
          .eq('status', 'APPROVED')
          .order('id', { ascending: true })
          .range(offset, offset + pageSize - 1)
      );
      throwIf(error, 'Failed to load PG stays');
      if (!data || data.length === 0) break;
      allRows.push(...data);
      if (data.length < pageSize) break;
      offset += pageSize;
    }

    return mapList(allRows);
  },

  getAllForAdmin: async () => {
    const pageSize = 1000;
    const allRows = [];
    let offset = 0;

    while (true) {
      const { data, error } = await orderImages(
        supabase
          .from('pgs')
          .select(LIST_SELECT)
          .order('created_at', { ascending: false })
          .range(offset, offset + pageSize - 1)
      );
      throwIf(error, 'Failed to load listings');
      if (!data || data.length === 0) break;
      allRows.push(...data);
      if (data.length < pageSize) break;
      offset += pageSize;
    }

    return mapList(allRows);
  },

  updateStatus: async (id, status) => {
    const allowed = new Set([
      'DRAFT',
      'PENDING_VERIFICATION',
      'APPROVED',
      'REJECTED',
      'SUSPENDED',
      'ARCHIVED',
    ]);
    if (!allowed.has(status)) throw new Error('Invalid listing status.');

    const { data, error } = await supabase
      .from('pgs')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('id, status')
      .single();
    throwIf(error, 'Failed to update listing status');
    return data;
  },

  search: async (query, filters = {}) => {
    const buildQuery = (from, to) => {
      let qb = supabase
        .from('pgs')
        .select(LIST_SELECT)
        .eq('status', 'APPROVED')
        .order('id', { ascending: true })
        .range(from, to);

      const safe = sanitizeSearchTerm(query);
      if (safe) {
        qb = qb.or(
          `title.ilike.%${safe}%,city.ilike.%${safe}%,state.ilike.%${safe}%,address.ilike.%${safe}%`
        );
      }
      if (filters.gender && filters.gender !== 'ALL') {
        qb = qb.ilike('gender_type', sanitizeSearchTerm(filters.gender));
      }
      if (filters.sharing && filters.sharing !== 'ALL') {
        qb = qb.ilike('sharing_type', sanitizeSearchTerm(filters.sharing));
      }
      if (filters.minPrice) qb = qb.gte('price', Number(filters.minPrice));
      if (filters.maxPrice) qb = qb.lte('price', Number(filters.maxPrice));
      return qb;
    };

    const pageSize = 1000;
    const allRows = [];
    let offset = 0;
    while (true) {
      const { data, error } = await orderImages(buildQuery(offset, offset + pageSize - 1));
      throwIf(error, 'Search failed');
      if (!data || data.length === 0) break;
      allRows.push(...data);
      if (data.length < pageSize) break;
      offset += pageSize;
    }

    let results = mapList(allRows);

    if (filters.sortBy && results.length > 0) {
      if (filters.sortBy === 'PRICE_LOW_HIGH') {
        results.sort((a, b) => (a.priceTriple || a.priceDouble || a.price || 0) - (b.priceTriple || b.priceDouble || b.price || 0));
      } else if (filters.sortBy === 'PRICE_HIGH_LOW') {
        results.sort((a, b) => (b.priceTriple || b.priceDouble || b.price || 0) - (a.priceTriple || a.priceDouble || a.price || 0));
      } else if (filters.sortBy === 'RATING') {
        results.sort((a, b) => (b.rating || 5.0) - (a.rating || 5.0));
      }
    }
    return results;
  },

  getSuggestions: async (query, limit = 6) => {
    const safe = sanitizeSearchTerm(query);
    if (!safe || safe.length < 2) return { pgs: [], locations: [] };

    try {
      const { data, error } = await supabase
        .from('pgs')
        .select('id, title, slug, city, state, address, price, price_single, price_double, price_triple, sharing_type, gender_type, rating, images(id,url,is_primary)')
        .eq('status', 'APPROVED')
        .or(`title.ilike.%${safe}%,city.ilike.%${safe}%,state.ilike.%${safe}%,address.ilike.%${safe}%`)
        .limit(limit);

      if (error) throw new Error(error.message);

      const locMap = new Map();
      (data || []).forEach((row) => {
        if (row.city) {
          const key = row.state ? `${row.city}, ${row.state}` : row.city;
          if (!locMap.has(key)) {
            locMap.set(key, { name: row.city, label: key, type: 'city' });
          }
        }
        if (row.address) {
          const parts = row.address.split(',').map((p) => p.trim()).filter(Boolean);
          if (parts[0] && !locMap.has(parts[0])) {
            locMap.set(parts[0], { name: parts[0], label: `${parts[0]}${row.city ? ', ' + row.city : ''}`, type: 'area' });
          }
        }
      });

      return {
        pgs: mapList(data || []),
        locations: Array.from(locMap.values()).slice(0, 5),
      };
    } catch (err) {
      console.warn('getSuggestions failed:', err.message);
      return { pgs: [], locations: [] };
    }
  },

  getBySlug: async (slug) => {
    const { data, error } = await supabase
      .from('pgs')
      .select(DETAIL_SELECT)
      .eq('slug', slug)
      .eq('status', 'APPROVED')
      .order('id', { referencedTable: 'images', ascending: true })
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw new Error(`PG stay not found with slug: ${slug}`);

    const profileMap = await fetchPublicProfileMap([
      data.owner_id,
      ...(data.reviews || []).map((r) => r.user_id),
    ]);
    return mapPg(data, profileMap);
  },

  getById: async (id) => {
    const { data, error } = await supabase
      .from('pgs')
      .select(DETAIL_SELECT)
      .eq('id', id)
      .order('id', { referencedTable: 'images', ascending: true })
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw new Error('PG stay not found');

    const profileMap = await fetchPublicProfileMap([
      data.owner_id,
      ...(data.reviews || []).map((r) => r.user_id),
    ]);
    return mapPg(data, profileMap);
  },

  create: async (pgData) => {
    const user = authService.getCurrentUser();
    if (!user) throw new Error('You must be signed in to create a listing.');

    const row = toRow(pgData);
    row.owner_id = user.id;
    row.slug = await uniqueSlug(pgData.title);
    row.status = user.role === 'ROLE_ADMIN' ? 'APPROVED' : 'PENDING_VERIFICATION';
    row.property_type = row.property_type || 'PG';
    applyPriceFallback(row);

    const { data, error } = await supabase
      .from('pgs')
      .insert(row)
      .select(LIST_SELECT)
      .single();
    throwIf(error, 'Failed to create listing');

    const validUrls = filterValidHttpsUrls(pgData.imageUrls);
    if (validUrls.length > 0 && data?.id) {
      const imageRows = validUrls.map((url, idx) => ({
        pg_id: data.id,
        url,
        is_primary: idx === 0,
      }));
      const { error: imgErr } = await supabase.from('images').insert(imageRows);
      if (imgErr) throw new Error(imgErr.message || 'Listing created, but failed to save images.');
    }

    return mapPg(data);
  },

  update: async (id, pgData) => {
    const row = toRow(pgData);
    row.updated_at = new Date().toISOString();
    const { data, error } = await supabase
      .from('pgs')
      .update(row)
      .eq('id', id)
      .select('id');
    throwIf(error, 'Failed to update listing');
    if (!data?.length) throw new Error('You are not allowed to edit this listing.');

    if (Array.isArray(pgData.imageUrls)) {
      const validUrls = filterValidHttpsUrls(pgData.imageUrls);
      // Fetch existing image IDs first so we only delete old rows AFTER new inserts succeed.
      const { data: existingImgs } = await supabase
        .from('images')
        .select('id')
        .eq('pg_id', id);
      const oldIds = (existingImgs || []).map((img) => img.id);

      if (validUrls.length > 0) {
        const imageRows = validUrls.map((url, idx) => ({
          pg_id: id,
          url,
          is_primary: idx === 0,
        }));
        const { error: insertErr } = await supabase.from('images').insert(imageRows);
        throwIf(insertErr, 'Failed to save new images');
      }

      if (oldIds.length > 0) {
        const { error: delErr } = await supabase.from('images').delete().in('id', oldIds);
        throwIf(delErr, 'Failed to replace previous images');
      }
    }

    const { data: full, error: fullError } = await supabase
      .from('pgs')
      .select(LIST_SELECT)
      .eq('id', id)
      .single();
    throwIf(fullError, 'Failed to load updated listing');
    return mapPg(full);
  },

  delete: async (id) => {
    const { data, error } = await supabase
      .from('pgs')
      .delete()
      .eq('id', id)
      .select('id');
    throwIf(error, 'Failed to delete listing');
    if (!data?.length) throw new Error('You are not allowed to delete this listing.');
    return { message: 'Listing deleted' };
  },

  submitInquiry: async (inquiryData) => {
    const name = String(inquiryData?.name || '').trim();
    const email = String(inquiryData?.email || '').trim().toLowerCase();
    const phone = String(inquiryData?.phone || '').trim().slice(0, 30);
    const message = String(inquiryData?.message || '').trim().slice(0, 5000);
    if (!name || name.length > 200) throw new Error('Please enter a valid name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Please enter a valid email address.');

    const { error } = await supabase.from('inquiries').insert({
      pg_id: inquiryData.pgId ?? null,
      name,
      email,
      phone: phone || null,
      message,
      status: 'PENDING',
    });
    throwIf(error, 'Failed to submit inquiry');
    return { message: 'Inquiry submitted' };
  },

  addFavorite: async (pgId) => {
    const user = authService.getCurrentUser();
    if (!user) throw new Error('Sign in to save favorites.');
    const { error } = await supabase
      .from('favorites')
      .upsert(
        { user_id: user.id, pg_id: pgId },
        { onConflict: 'user_id,pg_id', ignoreDuplicates: true }
      );
    throwIf(error, 'Failed to save favorite');
    return { message: 'Added to favorites' };
  },

  removeFavorite: async (pgId) => {
    const user = authService.getCurrentUser();
    if (!user) throw new Error('Sign in to manage favorites.');
    const { error } = await supabase
      .from('favorites')
      .delete()
      .eq('user_id', user.id)
      .eq('pg_id', pgId);
    throwIf(error, 'Failed to remove favorite');
    return { message: 'Removed from favorites' };
  },

  getFavorites: async () => {
    try {
      const user = authService.getCurrentUser();
      if (!user) return [];
      const { data, error } = await supabase
        .from('favorites')
        .select(`pg:pgs(${LIST_SELECT})`)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return mapList((data || []).map((f) => f.pg).filter(Boolean));
    } catch (err) {
      console.warn('Get favorites failed:', err.message);
      return [];
    }
  },

  getFavoriteIds: async () => {
    try {
      const user = authService.getCurrentUser();
      if (!user) return [];
      const { data, error } = await supabase
        .from('favorites')
        .select('pg_id')
        .eq('user_id', user.id);
      if (error) throw new Error(error.message);
      return (data || []).map((f) => f.pg_id);
    } catch (err) {
      console.warn('Get favorite IDs failed:', err.message);
      return [];
    }
  },

  checkFavoriteStatus: async (pgId) => {
    try {
      const user = authService.getCurrentUser();
      if (!user) return false;
      const { data, error } = await supabase
        .from('favorites')
        .select('id')
        .eq('user_id', user.id)
        .eq('pg_id', pgId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return !!data;
    } catch (err) {
      console.warn('Check favorite status failed:', err.message);
      return false;
    }
  },

  getMyPGs: async () => {
    try {
      const user = authService.getCurrentUser();
      if (!user) return [];
      const { data, error } = await orderImages(
        supabase.from('pgs').select(LIST_SELECT).eq('owner_id', user.id).limit(10000)
      );
      if (error) throw new Error(error.message);
      return mapList(data);
    } catch (err) {
      console.warn('Get my PGs failed:', err.message);
      return [];
    }
  },

  createMyPG: async (pgData) => pgService.create(pgData),

  updateMyPG: async (pgId, pgData) => pgService.update(pgId, pgData),

  deleteMyPG: async (pgId) => pgService.delete(pgId),
};

export default pgService;
