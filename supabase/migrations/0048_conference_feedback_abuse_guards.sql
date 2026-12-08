-- The feedback form is anonymous by design (no email/reference number),
-- which also means there was nothing stopping repeat or scripted
-- submissions from the same visitor skewing the NPS and averages. Adds the
-- same ip_address tracking conference_registrations already uses, so the
-- submit action can rate-limit per connection.
alter table conference_feedback add column ip_address text;

create index conference_feedback_ip_created_idx on conference_feedback (ip_address, created_at);
