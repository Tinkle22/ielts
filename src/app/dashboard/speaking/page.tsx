"use client";

import React from 'react';
import Link from 'next/link';
import { Mic, MessageCircle, Users, GraduationCap, ArrowLeft, Clock, Lock } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function SpeakingHubPage() {
  const router = useRouter();

  const modules = [
    {
      id: 'part-1',
      title: 'Part 1: Introduction',
      description: 'Answer general questions about yourself, your home, family, job, and interests.',
      duration: '4-5 mins',
      icon: MessageCircle,
      href: '/dashboard/speaking/part-1',
      available: true,
      color: 'bg-blue-50 text-blue-600',
    },
    {
      id: 'part-2',
      title: 'Part 2: Long Turn',
      description: 'Speak for up to two minutes on a given topic after one minute of preparation.',
      duration: '3-4 mins',
      icon: Mic,
      href: '/dashboard/speaking/part-2',
      available: true,
      color: 'bg-primary/10 text-primary',
    },
    {
      id: 'part-3',
      title: 'Part 3: Discussion',
      description: 'Discuss more abstract issues and concepts related to the topic in Part 2.',
      duration: '4-5 mins',
      icon: Users,
      href: '/dashboard/speaking/part-3',
      available: false,
      color: 'bg-purple-50 text-purple-600',
    },
    {
      id: 'full-mock',
      title: 'Full Mock Test',
      description: 'Complete a full IELTS Speaking test simulation with all three parts.',
      duration: '11-14 mins',
      icon: GraduationCap,
      href: '/dashboard/speaking/mock',
      available: false,
      color: 'bg-orange-50 text-orange-600',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 pb-24 md:pb-12">
      {/* Header */}
      <header className="px-6 pt-12 pb-6 bg-white border-b border-slate-100 sticky top-0 z-40">
        <div className="max-w-4xl mx-auto flex items-center gap-4">
          <Link href="/dashboard" className="p-2 -ml-2 rounded-full hover:bg-slate-50 transition-colors">
            <ArrowLeft className="w-5 h-5 text-slate-600" />
          </Link>
          <h1 className="text-xl font-bold text-slate-900">Speaking Practice</h1>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <div className="mb-8">
           <h2 className="text-2xl font-bold text-slate-900 mb-2">Select Module</h2>
           <p className="text-slate-600">Choose a specific part to practice or take a full mock test.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {modules.map((module) => (
            <button
              key={module.id}
              onClick={() => module.available && router.push(module.href)}
              disabled={!module.available}
              className={`group relative text-left p-6 rounded-2xl border transition-all ${
                module.available 
                  ? 'bg-white border-slate-200 shadow-sm hover:shadow-md hover:border-primary/30 cursor-pointer' 
                  : 'bg-slate-50 border-slate-200 opacity-75 cursor-not-allowed'
              }`}
            >
              <div className="flex justify-between items-start mb-4">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${module.color}`}>
                  <module.icon className="w-6 h-6" />
                </div>
                {!module.available && (
                   <span className="px-2 py-1 rounded-md bg-slate-200 text-slate-500 text-xs font-bold flex items-center gap-1">
                     <Lock className="w-3 h-3" />
                     Coming Soon
                   </span>
                )}
                {module.available && (
                   <span className="px-2 py-1 rounded-md bg-green-50 text-green-700 text-xs font-bold">
                     Available
                   </span>
                )}
              </div>

              <h3 className={`text-lg font-bold mb-2 ${module.available ? 'text-slate-900 group-hover:text-primary' : 'text-slate-500'}`}>
                {module.title}
              </h3>
              
              <p className="text-slate-600 text-sm mb-6 h-10 line-clamp-2">
                {module.description}
              </p>

              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 bg-slate-100 w-fit px-3 py-1.5 rounded-full">
                <Clock className="w-3.5 h-3.5" />
                {module.duration}
              </div>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}
