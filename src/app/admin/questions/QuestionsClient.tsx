"use client";

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronRight, Loader2, PlusCircle, Save } from 'lucide-react';

type Tab = 'existing' | 'create';
type QuestionType = 'writing' | 'speaking';
type SpeakingPart = 'part-1' | 'part-2' | 'part-3';
type Status = { type: 'success' | 'error'; message: string } | null;

type WritingQuestion = {
  id: string;
  prompt: string;
  created_at: string;
};

type SpeakingQuestion = {
  id: string;
  part: SpeakingPart;
  title: string | null;
  topic: string | null;
  questions: string[] | null;
  bullets: string[] | null;
  created_at: string;
};

type ListItem =
  | { kind: 'writing'; key: string; item: WritingQuestion }
  | { kind: 'speaking'; key: string; item: SpeakingQuestion };

const normalizeList = (value: string) =>
  value
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean);

const toTextAreaValue = (items: string[] | null | undefined) => (items && items.length ? items.join('\n') : '');

function SegmentTabs({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
  return (
    <div className="inline-flex p-1 bg-slate-100 rounded-2xl border border-slate-200">
      <button
        type="button"
        onClick={() => onChange('existing')}
        className={`px-4 h-10 rounded-xl text-sm font-semibold transition ${
          tab === 'existing' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        Existing
      </button>
      <button
        type="button"
        onClick={() => onChange('create')}
        className={`px-4 h-10 rounded-xl text-sm font-semibold transition ${
          tab === 'create' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        Create
      </button>
    </div>
  );
}

function TypeFilter({ value, onChange }: { value: QuestionType | 'all'; onChange: (v: QuestionType | 'all') => void }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as QuestionType | 'all')}
      className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-slate-900"
    >
      <option value="all">All types</option>
      <option value="writing">Writing</option>
      <option value="speaking">Speaking</option>
    </select>
  );
}

function PartFilter({ value, onChange }: { value: SpeakingPart | 'all'; onChange: (v: SpeakingPart | 'all') => void }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as SpeakingPart | 'all')}
      className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-slate-900"
    >
      <option value="all">All parts</option>
      <option value="part-1">Part 1</option>
      <option value="part-2">Part 2</option>
      <option value="part-3">Part 3</option>
    </select>
  );
}

function StatusBanner({ status }: { status: Status }) {
  if (!status) return null;
  return (
    <div
      className={`p-3 rounded-xl text-sm ${
        status.type === 'success'
          ? 'bg-green-50 text-green-700 border border-green-100'
          : 'bg-red-50 text-red-700 border border-red-100'
      }`}
    >
      {status.message}
    </div>
  );
}

function WritingEditor({
  item,
  onSaved,
}: {
  item: WritingQuestion;
  onSaved: () => void;
}) {
  const [prompt, setPrompt] = useState(item.prompt);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  const dirty = prompt.trim() !== item.prompt.trim();

  const save = async () => {
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch('/api/admin/questions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'writing', id: item.id, prompt }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: 'error', message: data.error || 'Failed to save' });
      } else {
        setStatus({ type: 'success', message: 'Saved' });
        onSaved();
      }
    } catch {
      setStatus({ type: 'error', message: 'Network error occurred' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-purple-700">WRITING</div>
            <div className="text-lg font-bold text-slate-900">Edit writing prompt</div>
          </div>
          <div className="flex items-center gap-2">
            {dirty && <span className="text-xs font-semibold text-amber-600 bg-amber-50 border border-amber-100 px-2 py-1 rounded-lg">Unsaved changes</span>}
            <span className="text-xs text-slate-500">{new Date(item.created_at).toLocaleString()}</span>
          </div>
        </div>
        <div className="text-sm text-slate-500">Keep prompts concise and focused on a single Task 2 topic.</div>
      </div>
      <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
        <label className="block text-sm font-medium text-slate-700 mb-2">Prompt</label>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={8}
          placeholder="Enter a writing task prompt"
          className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white"
        />
      </div>
      <StatusBanner status={status} />
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          disabled={saving || !dirty}
          onClick={save}
          className="flex items-center gap-2 px-4 h-10 rounded-xl bg-primary text-white font-semibold hover:bg-primary/90 disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save changes
        </button>
      </div>
    </div>
  );
}

function SpeakingEditor({
  item,
  onSaved,
}: {
  item: SpeakingQuestion;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  const [title, setTitle] = useState(item.title ?? '');
  const [questions, setQuestions] = useState(toTextAreaValue(item.questions));
  const [topic, setTopic] = useState(item.topic ?? '');
  const [bullets, setBullets] = useState(toTextAreaValue(item.bullets));

  const dirty = useMemo(() => {
    if (item.part === 'part-2') {
      return topic.trim() !== (item.topic ?? '').trim() ||
        normalizeList(bullets).join('\n') !== (item.bullets ?? []).map((b) => b.trim()).filter(Boolean).join('\n');
    }
    return title.trim() !== (item.title ?? '').trim() ||
      normalizeList(questions).join('\n') !== (item.questions ?? []).map((q) => q.trim()).filter(Boolean).join('\n');
  }, [bullets, item.bullets, item.part, item.questions, item.title, item.topic, questions, title, topic]);

  const save = async () => {
    setSaving(true);
    setStatus(null);

    const payload =
      item.part === 'part-2'
        ? { type: 'speaking', id: item.id, part: item.part, topic, bullets: normalizeList(bullets) }
        : { type: 'speaking', id: item.id, part: item.part, title, questions: normalizeList(questions) };

    try {
      const res = await fetch('/api/admin/questions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: 'error', message: data.error || 'Failed to save' });
      } else {
        setStatus({ type: 'success', message: 'Saved' });
        onSaved();
      }
    } catch {
      setStatus({ type: 'error', message: 'Network error occurred' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-xs font-bold text-blue-700">SPEAKING • {item.part.toUpperCase()}</div>
          <div className="text-lg font-bold text-slate-900">Edit speaking set</div>
          <div className="text-sm text-slate-500 mt-1">
            {item.part === 'part-2' ? 'Cue card topic with bullet prompts.' : 'Theme title with a list of questions.'}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {dirty && <span className="text-xs font-semibold text-amber-600 bg-amber-50 border border-amber-100 px-2 py-1 rounded-lg">Unsaved changes</span>}
          <span className="text-xs text-slate-500">{new Date(item.created_at).toLocaleString()}</span>
        </div>
      </div>

      {item.part === 'part-2' ? (
        <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 space-y-4">
          <div className="text-sm font-semibold text-slate-800">Cue card</div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-slate-700">Topic prompt</label>
              <input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Describe a time you solved a problem"
                className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white"
              />
              <div className="text-xs text-slate-500">Short topic line shown to candidates.</div>
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-slate-700">Cue card bullets</label>
              <textarea
                value={bullets}
                onChange={(e) => setBullets(e.target.value)}
                rows={6}
                placeholder="What the problem was\nWhy it was challenging\nHow you solved it\nHow you felt afterwards"
                className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white"
              />
              <div className="text-xs text-slate-500">One bullet per line.</div>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 space-y-4">
          <div className="text-sm font-semibold text-slate-800">
            {item.part === 'part-1' ? 'Interview set' : 'Discussion set'}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-slate-700">Topic title</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Work and Studies"
                className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white"
              />
              <div className="text-xs text-slate-500">Short theme for the question set.</div>
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-slate-700">Questions list</label>
              <textarea
                value={questions}
                onChange={(e) => setQuestions(e.target.value)}
                rows={6}
                placeholder="Do you work or are you a student?\nWhat do you like about it?\nWould you change anything?"
                className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white"
              />
              <div className="text-xs text-slate-500">One question per line.</div>
            </div>
          </div>
        </div>
      )}

      <StatusBanner status={status} />
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          disabled={saving || !dirty}
          onClick={save}
          className="flex items-center gap-2 px-4 h-10 rounded-xl bg-primary text-white font-semibold hover:bg-primary/90 disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save changes
        </button>
      </div>
    </div>
  );
}

function CreateWritingCard() {
  const [prompt, setPrompt] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setStatus(null);

    try {
      const res = await fetch('/api/admin/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'writing', prompt }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: 'error', message: data.error || 'Failed to add writing question' });
      } else {
        setStatus({ type: 'success', message: 'Writing question added' });
        setPrompt('');
      }
    } catch {
      setStatus({ type: 'error', message: 'Network error occurred' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Create writing prompt</h2>
          <div className="text-sm text-slate-500">Add a new IELTS Task 2 question.</div>
        </div>
        <div className="text-xs px-2 py-1 rounded-lg bg-slate-100 text-slate-600 font-semibold">Task 2</div>
      </div>
      <form onSubmit={submit} className="space-y-4">
        <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
          <label className="block text-sm font-medium text-slate-700 mb-2">Prompt</label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={8}
            placeholder="Some people believe that... To what extent do you agree or disagree?"
            className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white"
            required
          />
          <div className="text-xs text-slate-500 mt-2">Keep one task per prompt and avoid multi-part questions.</div>
        </div>

        <StatusBanner status={status} />
        <div className="flex items-center justify-end gap-2">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 px-5 h-10 bg-primary text-white rounded-xl hover:bg-primary/90 disabled:opacity-50 transition-colors font-semibold"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <PlusCircle className="w-4 h-4" />}
            Add question
          </button>
        </div>
      </form>
    </div>
  );
}

function CreateSpeakingCard() {
  const [part, setPart] = useState<SpeakingPart>('part-2');
  const [title, setTitle] = useState('');
  const [questions, setQuestions] = useState('');
  const [topic, setTopic] = useState('');
  const [bullets, setBullets] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  const partDescription =
    part === 'part-2'
      ? 'Create a cue card with a topic line and bullet prompts.'
      : part === 'part-1'
        ? 'Create an interview set with a theme and short questions.'
        : 'Create a discussion set with abstract follow-up questions.';

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setStatus(null);

    const payload =
      part === 'part-2'
        ? { type: 'speaking', part, topic, bullets: normalizeList(bullets) }
        : { type: 'speaking', part, title, questions: normalizeList(questions) };

    try {
      const res = await fetch('/api/admin/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: 'error', message: data.error || 'Failed to add speaking question' });
      } else {
        setStatus({ type: 'success', message: 'Speaking question added' });
        setTitle('');
        setQuestions('');
        setTopic('');
        setBullets('');
      }
    } catch {
      setStatus({ type: 'error', message: 'Network error occurred' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Create speaking set</h2>
          <div className="text-sm text-slate-500">{partDescription}</div>
        </div>
        <div className="text-xs px-2 py-1 rounded-lg bg-slate-100 text-slate-600 font-semibold">IELTS</div>
      </div>
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-2">
          <label className="block text-sm font-medium text-slate-700">Part</label>
          <div className="inline-flex p-1 bg-slate-100 rounded-2xl border border-slate-200">
            {(['part-1', 'part-2', 'part-3'] as SpeakingPart[]).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setPart(value)}
                className={`px-4 h-10 rounded-xl text-sm font-semibold transition ${
                  part === value ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {value === 'part-1' ? 'Part 1' : value === 'part-2' ? 'Part 2' : 'Part 3'}
              </button>
            ))}
          </div>
        </div>

        {part === 'part-2' ? (
          <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 space-y-4">
            <div className="text-sm font-semibold text-slate-800">Cue card</div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700">Topic prompt</label>
                <input
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Describe a person you admire"
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white"
                  required
                />
                <div className="text-xs text-slate-500">Short topic line shown to candidates.</div>
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700">Cue card bullets</label>
                <textarea
                  value={bullets}
                  onChange={(e) => setBullets(e.target.value)}
                  rows={6}
                  placeholder="Who the person is\nHow you know them\nWhy you admire them\nExplain how they influenced you"
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white"
                  required
                />
                <div className="text-xs text-slate-500">One bullet per line.</div>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 space-y-4">
            <div className="text-sm font-semibold text-slate-800">
              {part === 'part-1' ? 'Interview set' : 'Discussion set'}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700">Topic title</label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Travel and Holidays"
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white"
                  required
                />
                <div className="text-xs text-slate-500">Short theme for the question set.</div>
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700">Questions list</label>
                <textarea
                  value={questions}
                  onChange={(e) => setQuestions(e.target.value)}
                  rows={6}
                  placeholder="Do you like to travel?\nWhere did you go last time?\nWhat do you enjoy about traveling?"
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white"
                  required
                />
                <div className="text-xs text-slate-500">One question per line.</div>
              </div>
            </div>
          </div>
        )}

        <StatusBanner status={status} />
        <div className="flex items-center justify-end gap-2">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 px-5 h-10 bg-primary text-white rounded-xl hover:bg-primary/90 disabled:opacity-50 transition-colors font-semibold"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <PlusCircle className="w-4 h-4" />}
            Add set
          </button>
        </div>
      </form>
    </div>
  );
}

export default function QuestionsClient() {
  const [tab, setTab] = useState<Tab>('existing');
  const [typeFilter, setTypeFilter] = useState<QuestionType | 'all'>('all');
  const [partFilter, setPartFilter] = useState<SpeakingPart | 'all'>('all');
  const [query, setQuery] = useState('');

  const [loading, setLoading] = useState(false);
  const [writing, setWriting] = useState<WritingQuestion[]>([]);
  const [speaking, setSpeaking] = useState<SpeakingQuestion[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams();
      params.set('type', 'all');
      const res = await fetch(`/api/admin/questions?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setLoadError(data.error || 'Failed to load questions');
        setWriting([]);
        setSpeaking([]);
      } else {
        setWriting((data.writing || []) as WritingQuestion[]);
        setSpeaking((data.speaking || []) as SpeakingQuestion[]);
      }
    } catch {
      setLoadError('Network error occurred');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab !== 'existing') return;
    load();
  }, [load, tab]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const w: ListItem[] = writing
      .filter(() => typeFilter === 'all' || typeFilter === 'writing')
      .filter((item) => (q ? item.prompt.toLowerCase().includes(q) : true))
      .map((item) => ({ kind: 'writing' as const, key: `writing:${item.id}`, item }));
    const s: ListItem[] = speaking
      .filter(() => typeFilter === 'all' || typeFilter === 'speaking')
      .filter((item) => (partFilter === 'all' ? true : item.part === partFilter))
      .filter((item) => {
        if (!q) return true;
        const hay = [item.title, item.topic, ...(item.questions || []), ...(item.bullets || [])]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      })
      .map((item) => ({ kind: 'speaking' as const, key: `speaking:${item.id}`, item }));

    return [...w, ...s].sort((a, b) => {
      const aDate = new Date(a.item.created_at).getTime();
      const bDate = new Date(b.item.created_at).getTime();
      return bDate - aDate;
    });
  }, [partFilter, query, speaking, typeFilter, writing]);

  const selected = useMemo(() => items.find((i) => i.key === selectedKey) ?? null, [items, selectedKey]);

  useEffect(() => {
    if (items.length === 0) {
      if (selectedKey) setSelectedKey(null);
      return;
    }
    if (!selectedKey || !items.some((item) => item.key === selectedKey)) {
      setSelectedKey(items[0].key);
    }
  }, [items, selectedKey]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Questions</h1>
          <div className="text-sm text-slate-500">Create, review, and edit practice questions.</div>
        </div>
        <SegmentTabs tab={tab} onChange={setTab} />
      </div>

      {tab === 'create' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <CreateWritingCard />
          <CreateSpeakingCard />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
            <div className="flex flex-col sm:flex-row gap-2">
              <TypeFilter value={typeFilter} onChange={setTypeFilter} />
              <PartFilter value={partFilter} onChange={setPartFilter} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search questions"
                className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-slate-900"
              />
            </div>
            <button
              type="button"
              onClick={load}
              disabled={loading}
              className="px-4 h-10 rounded-xl border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50 disabled:opacity-50"
            >
              Refresh
            </button>
          </div>

          {loadError && <div className="p-3 rounded-xl bg-red-50 text-red-700 border border-red-100 text-sm">{loadError}</div>}

          <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <div className="font-semibold text-slate-900">Existing</div>
                <div className="text-xs text-slate-500">{items.length} items</div>
              </div>

              {loading ? (
                <div className="p-6 flex items-center justify-center text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin" />
                </div>
              ) : items.length === 0 ? (
                <div className="p-6 text-sm text-slate-500">No questions found.</div>
              ) : (
                <div className="max-h-[560px] overflow-auto">
                  {items.map((row) => {
                    const active = row.key === selectedKey;
                    const label =
                      row.kind === 'writing'
                        ? (row.item as WritingQuestion).prompt
                        : (row.item as SpeakingQuestion).part === 'part-2'
                          ? (row.item as SpeakingQuestion).topic || ''
                          : (row.item as SpeakingQuestion).title || '';

                    return (
                      <button
                        key={row.key}
                        type="button"
                        onClick={() => setSelectedKey(row.key)}
                        className={`w-full text-left px-4 py-3 border-b border-slate-50 hover:bg-slate-50 transition flex items-center gap-3 ${
                          active ? 'bg-slate-50' : 'bg-white'
                        }`}
                      >
                        <div className="shrink-0">
                          <div
                            className={`text-[11px] px-2 py-1 rounded-lg font-bold border ${
                              row.kind === 'writing'
                                ? 'bg-purple-50 text-purple-700 border-purple-100'
                                : 'bg-blue-50 text-blue-700 border-blue-100'
                            }`}
                          >
                            {row.kind === 'writing'
                              ? 'WRITING'
                              : (row.item as SpeakingQuestion).part.toUpperCase()}
                          </div>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm text-slate-900 font-semibold line-clamp-2">{label}</div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {new Date(row.item.created_at).toLocaleDateString()}
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-300" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6">
              {!selected ? (
                <div className="text-sm text-slate-500">Select a question to edit.</div>
              ) : selected.kind === 'writing' ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-purple-700">WRITING</div>
                      <div className="text-lg font-bold text-slate-900">Edit prompt</div>
                    </div>
                  </div>
                  <WritingEditor key={selected.key} item={selected.item as WritingQuestion} onSaved={load} />
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-blue-700">{(selected.item as SpeakingQuestion).part.toUpperCase()}</div>
                      <div className="text-lg font-bold text-slate-900">Edit speaking item</div>
                    </div>
                  </div>
                  <SpeakingEditor key={selected.key} item={selected.item as SpeakingQuestion} onSaved={load} />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
