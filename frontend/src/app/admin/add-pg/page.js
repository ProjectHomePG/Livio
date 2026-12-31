"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldAlert, Loader2 } from 'lucide-react';
import pgService from '../../../services/pgService';
import authService from '../../../services/authService';
import AdminHeader from '../../../components/Admin/AdminHeader';
import PGForm from '../../../components/Admin/PGForm';

export default function AdminAddPGPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [userRole, setUserRole] = useState(null);

  useEffect(() => {
    let active = true;
    authService.getSessionUser().then((user) => {
      if (!active) return;
      if (!user) {
        router.replace('/login?next=/admin/add-pg');
        return;
      }
      if (user.role !== 'ROLE_ADMIN' && user.role !== 'ROLE_OWNER') {
        router.replace('/account');
        return;
      }
      setUserRole(user.role);
    });
    return () => {
      active = false;
    };
  }, [router]);

  const handleSubmit = async (formData) => {
    setSubmitting(true);
    setError(null);
    try {
      if (userRole === 'ROLE_ADMIN') {
        await pgService.create(formData);
      } else if (userRole === 'ROLE_OWNER') {
        await pgService.createMyPG(formData);
      }
      router.push('/admin');
    } catch (err) {
      setError(err.message || 'Failed to create stay listing.');
      setSubmitting(false);
    }
  };

  if (!userRole) {
    return (
      <div className="flex items-center justify-center min-h-[360px]">
        <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <AdminHeader
        title="Add PG Stay"
        subtitle={
          userRole === 'ROLE_ADMIN'
            ? 'Publish a new verified PG listing directly to Livio.'
            : 'Submit a new PG stay. Listings enter review before going live.'
        }
      />

      {error && (
        <div className="bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/30 p-4 rounded-2xl flex items-center space-x-3 text-xs text-rose-600 dark:text-rose-400 font-semibold">
          <ShieldAlert className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <PGForm onSubmit={handleSubmit} submitting={submitting} />
    </div>
  );
}
