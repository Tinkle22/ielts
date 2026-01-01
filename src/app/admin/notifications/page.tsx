"use client";

import React, { useState } from 'react';
import { Bell, Send, Loader2, Users, User } from 'lucide-react';

export default function AdminNotificationsPage() {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [type, setType] = useState('info');
  const [targetAudience, setTargetAudience] = useState('all');
  const [specificUserId, setSpecificUserId] = useState('');
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error', message: string } | null>(null);

  const sendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setStatus(null);

    try {
      const res = await fetch('/api/admin/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          message,
          type,
          target_audience: targetAudience,
          user_id: targetAudience === 'specific' ? specificUserId : undefined
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setStatus({ type: 'success', message: `Successfully sent to ${data.count} users` });
        setTitle('');
        setMessage('');
        setSpecificUserId('');
      } else {
        setStatus({ type: 'error', message: data.error || 'Failed to send' });
      }
    } catch (error) {
      setStatus({ type: 'error', message: 'Network error occurred' });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-slate-900">Send Notifications</h1>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm max-w-2xl">
        <form onSubmit={sendNotification} className="space-y-6">
          
          {/* Target Audience */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Target Audience</label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input 
                  type="radio" 
                  name="audience" 
                  value="all" 
                  checked={targetAudience === 'all'}
                  onChange={(e) => setTargetAudience(e.target.value)}
                  className="text-primary focus:ring-primary"
                />
                <span className="flex items-center gap-1 text-sm text-slate-600">
                  <Users className="w-4 h-4" /> All Users
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input 
                  type="radio" 
                  name="audience" 
                  value="specific" 
                  checked={targetAudience === 'specific'}
                  onChange={(e) => setTargetAudience(e.target.value)}
                  className="text-primary focus:ring-primary"
                />
                <span className="flex items-center gap-1 text-sm text-slate-600">
                  <User className="w-4 h-4" /> Specific User ID
                </span>
              </label>
            </div>
          </div>

          {targetAudience === 'specific' && (
            <div className="animate-in fade-in slide-in-from-top-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">User ID</label>
              <input
                type="text"
                value={specificUserId}
                onChange={(e) => setSpecificUserId(e.target.value)}
                placeholder="e.g. 123e4567-e89b-..."
                className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                required
              />
            </div>
          )}

          {/* Notification Content */}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Notification Title"
                className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Message</label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write your message here..."
                rows={4}
                className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white"
              >
                <option value="info">Info (Blue)</option>
                <option value="success">Success (Green)</option>
                <option value="warning">Warning (Yellow)</option>
                <option value="error">Error (Red)</option>
              </select>
            </div>
          </div>

          {/* Status Message */}
          {status && (
            <div className={`p-3 rounded-xl text-sm ${
              status.type === 'success' ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-red-50 text-red-700 border border-red-100'
            }`}>
              {status.message}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={sending}
              className="flex items-center gap-2 px-6 py-2.5 bg-primary text-white rounded-xl hover:bg-primary/90 disabled:opacity-50 transition-colors font-medium shadow-sm shadow-primary/20"
            >
              {sending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
              Send Notification
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
