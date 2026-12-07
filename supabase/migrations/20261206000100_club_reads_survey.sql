-- The club function matches the favorite movies people typed in the survey (question 3) to the movie list,
-- once when the club starts and on request. Read only; survey answers still never leave the server except as
-- the matched movies themselves, and unmatched titles are shown only to admins.
grant select on public.survey_responses to service_role;
