"use client";

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Star, X, Check, Loader2, MessageSquarePlus } from 'lucide-react';
import reviewService from '../../services/reviewService';
import authService from '../../services/authService';
import Link from 'next/link';

const RATING_LABELS = {
  1: 'Terrible',
  2: 'Poor',
  3: 'Average',
  4: 'Very Good',
  5: 'Excellent',
};

export default function ReviewFormModal({ pgId, pgTitle, isOpen, onClose, onReviewAdded }) {
  const [mounted, setMounted] = useState(false);
  const [user, setUser] = useState(null);
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setUser(authService.getCurrentUser());
    setError(null);
    setSuccess(false);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose, submitting]);

  if (!isOpen || !mounted) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!rating || rating < 1 || rating > 5) {
      setError('Please select a rating between 1 and 5 stars.');
      return;
    }
    if (!comment.trim() || comment.trim().length < 10) {
      setError('Please provide at least 10 characters describing your experience.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const newReview = await reviewService.create(pgId, rating, comment.trim());
      setSuccess(true);
      if (onReviewAdded) {
        onReviewAdded(newReview);
      }
      setTimeout(() => {
        setSuccess(false);
        setComment('');
        onClose();
      }, 1000);
    } catch (err) {
      console.error('Failed to submit review:', err);
      setError(err.message || 'Failed to submit review. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const modalUi = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
      onClick={() => {
        if (!submitting) onClose?.();
      }}
      className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full sm:max-w-md max-h-[90dvh] flex flex-col bg-white dark:bg-slate-900 rounded-t-[2rem] sm:rounded-3xl shadow-2xl border border-stone-200 dark:border-slate-800 overflow-hidden animate-sheet-up sm:animate-in sm:zoom-in-95"
      >
        {/* Mobile Handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
          <span className="w-10 h-1 rounded-full bg-stone-300 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-stone-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-primary-600 dark:text-primary-400 shrink-0">
              <MessageSquarePlus className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 id="review-modal-title" className="text-sm sm:text-base font-black text-slate-900 dark:text-white leading-tight">
                Rate &amp; Review
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {pgTitle || 'This accommodation'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            aria-label="Close review modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto overscroll-contain p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {!user ? (
            <div className="py-4 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-500 flex items-center justify-center mx-auto">
                <Star className="w-6 h-6 fill-amber-400" />
              </div>
              <div className="space-y-1">
                <h4 className="text-base font-black text-slate-900 dark:text-white">
                  Sign in to leave a review
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
                  We verify resident reviews to keep PG ratings trustworthy for everyone.
                </p>
              </div>
              <div className="pt-1 flex justify-center gap-2.5">
                <Link
                  href="/login"
                  className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-xs hover:opacity-90 transition-opacity"
                >
                  Log In
                </Link>
                <Link
                  href="/register"
                  className="px-5 py-2.5 rounded-xl border border-stone-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs hover:bg-stone-50 dark:hover:bg-slate-800 transition-colors"
                >
                  Sign Up
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 rounded-xl text-xs text-rose-700 dark:text-rose-300 font-semibold">
                  {error}
                </div>
              )}

              {success && (
                <div className="p-3 bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 rounded-xl text-xs text-teal-800 dark:text-teal-300 font-bold flex items-center gap-2">
                  <Check className="w-4 h-4 text-teal-600 shrink-0" />
                  <span>Thank you! Your review has been submitted.</span>
                </div>
              )}

              {/* Star Rating Selector */}
              <div className="space-y-2 text-center py-2 rounded-2xl bg-stone-50 dark:bg-slate-800/60 border border-stone-100 dark:border-slate-800">
                <span className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                  Overall Experience
                </span>
                <div className="flex items-center justify-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = (hoverRating || rating) >= star;
                    return (
                      <button
                        key={star}
                        type="button"
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(0)}
                        onClick={() => setRating(star)}
                        className="p-1 transition-transform hover:scale-125 active:scale-95 focus:outline-none cursor-pointer"
                        aria-label={`Rate ${star} stars`}
                      >
                        <Star
                          className={`w-7 h-7 sm:w-8 sm:h-8 transition-colors ${
                            active
                              ? 'fill-amber-400 text-amber-400 drop-shadow-xs'
                              : 'text-stone-300 dark:text-slate-700'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
                <span className="text-xs font-extrabold text-primary-600 dark:text-rose-400 inline-block min-h-[16px]">
                  {RATING_LABELS[hoverRating || rating] || ''}
                </span>
              </div>

              {/* Comment */}
              <div className="space-y-1.5">
                <label
                  htmlFor="review-comment"
                  className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider"
                >
                  Your Feedback
                </label>
                <textarea
                  id="review-comment"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="How was the food, cleanliness, warden, WiFi, and overall vibe?"
                  rows={3}
                  className="w-full bg-stone-50 dark:bg-slate-800/80 text-xs sm:text-sm font-medium p-3 rounded-2xl border border-stone-200 dark:border-slate-700 outline-none focus:border-primary-500 focus:ring-4 focus:ring-primary-500/15 transition-all resize-none placeholder-slate-400 text-slate-900 dark:text-white"
                  required
                />
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Minimum 10 characters</span>
                  <span className={comment.trim().length >= 10 ? 'text-teal-600 font-bold' : ''}>
                    {comment.length} chars
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={submitting}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-primary-600 to-rose-500 hover:from-primary-700 hover:to-rose-600 active:scale-95 transition-all shadow-md shadow-primary-500/20 cursor-pointer disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <span>Submit Review</span>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(modalUi, document.body);
}
