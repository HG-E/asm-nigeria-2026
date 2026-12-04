-- Post-conference participant feedback, built in-house instead of a Google
-- Form so responses land in the same database as everything else (a live
-- NPS figure and category breakdowns on the admin side, rather than a
-- disconnected spreadsheet). Deliberately no-login, same shape as
-- conference_registrations: the public submit action uses the service-role
-- admin client, so there's no public RLS write policy to reason about.
create table conference_feedback (
  id uuid primary key default gen_random_uuid(),
  conference_id uuid not null references conferences(id),
  heard_about text not null,
  participation_mode text not null check (participation_mode in ('Physical (in-person)', 'Virtual (online)')),
  category text not null,
  overall_rating smallint not null check (overall_rating between 1 and 5),
  scientific_quality_rating smallint not null check (scientific_quality_rating between 1 and 5),
  theme_relevance text not null,
  organisation_rating smallint not null check (organisation_rating between 1 and 5),
  valuable_aspects text[] not null default '{}',
  networking_opportunity text not null,
  recommend_score smallint not null check (recommend_score between 0 and 10),
  membership_intent text not null,
  did_well text,
  improvement_suggestion text,
  created_at timestamptz not null default now()
);

create index conference_feedback_conference_idx on conference_feedback (conference_id);

alter table conference_feedback enable row level security;

create policy admin_read_conference_feedback on conference_feedback for select
using (auth_has_role('admin'::user_role));
