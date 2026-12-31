import { supabase } from '../lib/supabase';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeInquiry(contactData) {
  const name = String(contactData?.name || '').trim();
  const email = String(contactData?.email || '').trim().toLowerCase();
  const phone = String(contactData?.phone || '').trim().slice(0, 30);
  const message = String(contactData?.message || '').trim();
  const pgId =
    contactData?.pgId !== null && contactData?.pgId !== undefined && /^\d+$/.test(String(contactData.pgId))
      ? Number(contactData.pgId)
      : null;

  if (!name || name.length > 200) {
    throw new Error('Please enter a valid name (1–200 characters).');
  }
  if (!EMAIL_RE.test(email) || email.length > 320) {
    throw new Error('Please enter a valid email address.');
  }
  if (message.length > 5000) {
    throw new Error('Message is too long (maximum 5,000 characters).');
  }

  return {
    pg_id: pgId,
    name,
    email,
    phone: phone || null,
    message,
    status: 'PENDING',
  };
}

/**
 * inquiryService handles booking inquiries and general contact messages.
 * Contact messages are posted without a pgId and surface in the admin inbox.
 * Reads/updates are restricted to admins by RLS; inserts are public.
 */
const inquiryService = {
  submitContact: async (contactData) => {
    try {
      const payload = sanitizeInquiry(contactData);
      // Do not chain .select().single(): anonymous users cannot read back inquiries under RLS.
      const { error } = await supabase.from('inquiries').insert(payload);
      if (error) throw new Error(error.message);
      return { submitted: true };
    } catch (error) {
      console.warn('Submit Contact failed:', error.message);
      throw new Error(error.message || 'Server unavailable. Please try again later.');
    }
  },

  getAll: async () => {
    try {
      const { data, error } = await supabase
        .from('inquiries')
        .select('id, pg_id, name, email, phone, message, status, created_at, pg:pgs(id, title, slug)')
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data || []).map((inq) => ({
        id: inq.id,
        name: inq.name,
        email: inq.email,
        phone: inq.phone,
        message: inq.message,
        status: inq.status,
        createdAt: inq.created_at,
        pg: inq.pg,
      }));
    } catch (error) {
      console.warn('Fetch Inquiries failed:', error.message);
      throw new Error(error.message || 'Server unavailable. Please try again later.');
    }
  },

  updateStatus: async (id, status) => {
    const allowed = new Set(['PENDING', 'CONTACTED', 'RESOLVED']);
    if (!allowed.has(status)) {
      throw new Error('Invalid inquiry status.');
    }
    try {
      const { data, error } = await supabase
        .from('inquiries')
        .update({ status })
        .eq('id', id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data;
    } catch (error) {
      console.warn('Update Inquiry Status failed:', error.message);
      throw new Error(error.message || 'Server unavailable. Please try again later.');
    }
  },
};

export default inquiryService;
