create table if not exists public.writing_questions (
  id uuid default gen_random_uuid() primary key,
  prompt text not null,
  created_by uuid references auth.users,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.speaking_questions (
  id uuid default gen_random_uuid() primary key,
  part text not null,
  title text,
  topic text,
  questions text[],
  bullets text[],
  created_by uuid references auth.users,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.writing_questions enable row level security;
alter table public.speaking_questions enable row level security;

create policy "Admins can manage writing questions" on public.writing_questions
  for all using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

create policy "Admins can manage speaking questions" on public.speaking_questions
  for all using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

insert into public.writing_questions (prompt)
select v.prompt
from (
  values
    ('Some people believe that governments should spend more money on public transport than on building new roads. To what extent do you agree or disagree?'),
    ('Many universities now offer online courses as an alternative to face-to-face classes. Do the advantages of this trend outweigh the disadvantages?'),
    ('In some countries, people are living longer than ever before. What problems does this cause, and what solutions can you suggest?'),
    ('Some people think that children should start learning a foreign language in primary school. Do you agree or disagree?'),
    ('The best way to improve public health is by educating people about healthy lifestyles. To what extent do you agree?'),
    ('Many cities are facing housing shortages. What are the causes of this problem, and what measures can governments take to solve it?')
) as v(prompt)
where not exists (
  select 1 from public.writing_questions w where w.prompt = v.prompt
);

insert into public.speaking_questions (part, title, topic, questions, bullets)
select v.part, v.title, v.topic, v.questions, v.bullets
from (
  values
    ('part-1', 'Work and Studies', null, array[
      'Do you work or are you a student?',
      'What do you enjoy most about your job or studies?',
      'Is it easy to balance work or study with your free time?',
      'What would you like to do in the future?'
    ]::text[], null::text[]),
    ('part-1', 'Hometown', null, array[
      'Where is your hometown?',
      'What do you like most about your hometown?',
      'Has your hometown changed in recent years?',
      'Would you like to live there in the future?'
    ]::text[], null::text[]),
    ('part-1', 'Leisure Time', null, array[
      'What do you like to do in your free time?',
      'Do you prefer indoor or outdoor activities?',
      'How much free time do you usually have?',
      'Is it important to have hobbies?'
    ]::text[], null::text[]),
    ('part-2', null, 'Describe a time you solved a difficult problem.', null::text[], array[
      'What the problem was',
      'Why it was challenging',
      'What you did to solve it',
      'Explain how you felt after solving it'
    ]::text[]),
    ('part-2', null, 'Describe a place you would like to visit in the future.', null::text[], array[
      'Where it is',
      'How you learned about it',
      'What you would like to do there',
      'Explain why you want to visit it'
    ]::text[]),
    ('part-2', null, 'Describe a person who inspires you.', null::text[], array[
      'Who the person is',
      'How you know them',
      'What they have achieved',
      'Explain why they inspire you'
    ]::text[]),
    ('part-3', 'Technology & Society', null, array[
      'How has technology changed the way people communicate?',
      'Do you think people depend too much on technology?',
      'What are the advantages and disadvantages of social media?',
      'Should children have access to smartphones at an early age?'
    ]::text[], null::text[]),
    ('part-3', 'Education & Work', null, array[
      'What skills are most important for young people to learn today?',
      'How can schools prepare students for the workplace?',
      'Is it better to learn practical skills or academic knowledge?',
      'What role should employers play in staff training?'
    ]::text[], null::text[]),
    ('part-3', 'Environment', null, array[
      'What are the biggest environmental problems in your country?',
      'How can individuals help to protect the environment?',
      'Do you think governments are doing enough to tackle climate change?',
      'What could cities do to become more sustainable?'
    ]::text[], null::text[])
) as v(part, title, topic, questions, bullets)
where not exists (
  select 1 from public.speaking_questions s
  where s.part = v.part
    and coalesce(s.title, '') = coalesce(v.title, '')
    and coalesce(s.topic, '') = coalesce(v.topic, '')
);
