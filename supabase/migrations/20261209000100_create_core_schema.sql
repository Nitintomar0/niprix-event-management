-- =============================================================================
-- NIPRIX Event Management — Core PostgreSQL Schema
-- Migration: 20261209000100_create_core_schema.sql
--
-- Scope:
--   Creates the nine foundational domain tables, constraints, indexes, and
--   updated_at triggers for NIPRIX Event Management.
--
-- Intentionally deferred to subsequent migrations:
--   - Row-Level Security (RLS) policies
--   - Auth signup triggers & user-to-organization provisioning
--   - Storage buckets & media access policies
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Shared Trigger Function: automatically maintains updated_at timestamps
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 1. ORGANIZATIONS
-- Each organizer user (auth.users) owns exactly one organization profile.
-- ON DELETE RESTRICT protects historical events and attendee records from
-- accidental cascade removal if an auth user deletion is attempted.
-- -----------------------------------------------------------------------------
CREATE TABLE public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE RESTRICT,
  organization_name text NOT NULL CHECK (char_length(btrim(organization_name)) > 0),
  email text NOT NULL CHECK (char_length(btrim(email)) > 0),
  phone text,
  description text,
  logo_path text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_organizations_set_updated_at
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. EVENTS
-- Core event records owned by an organization.
-- Venue fields remain nullable so online events and early drafts can save
-- cleanly before physical venue metadata is finalized.
-- -----------------------------------------------------------------------------
CREATE TABLE public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (char_length(btrim(name)) > 0),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  description text,
  category text NOT NULL CHECK (char_length(btrim(category)) > 0),
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  timezone text NOT NULL DEFAULT 'UTC' CHECK (char_length(btrim(timezone)) > 0),
  event_mode text NOT NULL CHECK (event_mode IN ('online', 'offline')),
  venue_name text,
  venue_address text,
  organizer_name text NOT NULL CHECK (char_length(btrim(organizer_name)) > 0),
  organizer_email text NOT NULL CHECK (char_length(btrim(organizer_email)) > 0),
  organizer_phone text,
  banner_path text,
  logo_path text,
  max_capacity integer NOT NULL CHECK (max_capacity > 0),
  registration_start_at timestamptz,
  registration_end_at timestamptz,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'cancelled')),
  registration_open boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT events_date_range_check CHECK (end_at > start_at),
  CONSTRAINT events_registration_window_check CHECK (
    registration_start_at IS NULL
    OR registration_end_at IS NULL
    OR registration_end_at >= registration_start_at
  )
);

CREATE INDEX idx_events_org_status ON public.events (organization_id, status);
CREATE INDEX idx_events_org_start_at ON public.events (organization_id, start_at DESC);
CREATE INDEX idx_events_status_start_at ON public.events (status, start_at);

CREATE TRIGGER trg_events_set_updated_at
  BEFORE UPDATE ON public.events
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. EVENT_PAGES
-- Strictly one public landing page configuration per event (UNIQUE event_id).
-- Highlights and theme customization are stored as validated JSONB structures.
-- -----------------------------------------------------------------------------
CREATE TABLE public.event_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL UNIQUE REFERENCES public.events(id) ON DELETE CASCADE,
  template_key text NOT NULL DEFAULT 'editorial' CHECK (char_length(btrim(template_key)) > 0),
  heading text NOT NULL CHECK (char_length(btrim(heading)) > 0),
  description text,
  highlights jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(highlights) = 'array'),
  theme jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(theme) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_event_pages_set_updated_at
  BEFORE UPDATE ON public.event_pages
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. EVENT_SECTIONS
-- Ordered, toggleable content sections belonging to an event landing page.
-- -----------------------------------------------------------------------------
CREATE TABLE public.event_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_page_id uuid NOT NULL REFERENCES public.event_pages(id) ON DELETE CASCADE,
  section_type text NOT NULL CHECK (
    section_type IN (
      'about',
      'schedule',
      'speakers',
      'sponsors',
      'venue',
      'faqs',
      'contact',
      'highlights',
      'custom'
    )
  ),
  title text NOT NULL CHECK (char_length(btrim(title)) > 0),
  content jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(content) = 'object'),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  is_visible boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_event_sections_page_order ON public.event_sections (event_page_id, sort_order);

CREATE TRIGGER trg_event_sections_set_updated_at
  BEFORE UPDATE ON public.event_sections
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. REGISTRATION_FORMS
-- Strictly one custom registration form definition per event (UNIQUE event_id).
-- -----------------------------------------------------------------------------
CREATE TABLE public.registration_forms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL UNIQUE REFERENCES public.events(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(btrim(title)) > 0),
  description text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_registration_forms_set_updated_at
  BEFORE UPDATE ON public.registration_forms
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 6. REGISTRATION_FIELDS
-- Configurable fields for an event's registration form.
-- field_key is unique per form to allow predictable form mapping and snapshots.
-- -----------------------------------------------------------------------------
CREATE TABLE public.registration_fields (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_form_id uuid NOT NULL REFERENCES public.registration_forms(id) ON DELETE CASCADE,
  field_key text NOT NULL CHECK (field_key ~ '^[a-z][a-z0-9_]*$'),
  label text NOT NULL CHECK (char_length(btrim(label)) > 0),
  field_type text NOT NULL CHECK (
    field_type IN (
      'short_text',
      'long_text',
      'email',
      'phone',
      'number',
      'dropdown',
      'radio',
      'checkbox',
      'date'
    )
  ),
  is_required boolean NOT NULL DEFAULT false,
  options jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(options) = 'array'),
  validation_rules jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(validation_rules) = 'object'),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  is_enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT registration_fields_form_key_unique UNIQUE (registration_form_id, field_key)
);

CREATE INDEX idx_registration_fields_form_order ON public.registration_fields (registration_form_id, sort_order);

CREATE TRIGGER trg_registration_fields_set_updated_at
  BEFORE UPDATE ON public.registration_fields
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 7. TICKET_CATEGORIES
-- Non-payment capacity tiers per event (e.g. Executive Pass, Workshop Only).
-- Optional registration_start_at / registration_end_at override event windows.
-- -----------------------------------------------------------------------------
CREATE TABLE public.ticket_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) > 0),
  description text,
  quantity integer NOT NULL CHECK (quantity > 0),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  is_active boolean NOT NULL DEFAULT true,
  registration_start_at timestamptz,
  registration_end_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ticket_categories_event_name_unique UNIQUE (event_id, name),
  CONSTRAINT ticket_categories_event_id_id_unique UNIQUE (event_id, id),
  CONSTRAINT ticket_categories_window_check CHECK (
    registration_start_at IS NULL
    OR registration_end_at IS NULL
    OR registration_end_at >= registration_start_at
  )
);

CREATE INDEX idx_ticket_categories_event_order ON public.ticket_categories (event_id, sort_order);

CREATE TRIGGER trg_ticket_categories_set_updated_at
  BEFORE UPDATE ON public.ticket_categories
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 8. REGISTRATIONS
-- Attendee registration records linked to an event and a ticket category.
-- The composite foreign key (event_id, ticket_category_id) guarantees at the
-- database level that a registration cannot reference a ticket category
-- belonging to another event.
-- ON DELETE RESTRICT on both event_id and the ticket category reference preserves
-- historical participant data; events or tickets with registrations should be
-- cancelled or deactivated rather than hard-deleted.
-- -----------------------------------------------------------------------------
CREATE TABLE public.registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE RESTRICT,
  ticket_category_id uuid NOT NULL,
  registration_code text NOT NULL UNIQUE CHECK (char_length(btrim(registration_code)) > 0),
  participant_name text NOT NULL CHECK (char_length(btrim(participant_name)) > 0),
  email text NOT NULL CHECK (char_length(btrim(email)) > 0),
  phone text,
  status text NOT NULL DEFAULT 'confirmed' CHECK (
    status IN ('pending', 'confirmed', 'checked_in', 'waitlisted', 'cancelled')
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT registrations_event_ticket_category_fkey
    FOREIGN KEY (event_id, ticket_category_id)
    REFERENCES public.ticket_categories(event_id, id)
    ON DELETE RESTRICT
);

CREATE INDEX idx_registrations_event_created ON public.registrations (event_id, created_at DESC);
CREATE INDEX idx_registrations_event_status ON public.registrations (event_id, status);
CREATE INDEX idx_registrations_ticket_status ON public.registrations (ticket_category_id, status);
CREATE INDEX idx_registrations_email_lower ON public.registrations (lower(email));
CREATE INDEX idx_registrations_event_participant_lower ON public.registrations (event_id, lower(participant_name));

CREATE TRIGGER trg_registrations_set_updated_at
  BEFORE UPDATE ON public.registrations
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 9. REGISTRATION_ANSWERS
-- Immutable snapshot of an attendee's custom field responses at submission.
-- registration_field_id uses ON DELETE SET NULL so editing or deleting form
-- fields later never destroys historical registration answer snapshots.
--
-- SECURITY / INTEGRITY NOTE:
--   Future server-side registration handlers (Route Handlers, Server Actions,
--   or RPCs) MUST verify that every submitted registration_field_id belongs to
--   the registration's own event form (registration_forms.event_id =
--   registrations.event_id) and derive or validate snapshot metadata server-side.
--   Never trust a client-supplied registration_field_id without verification.
-- -----------------------------------------------------------------------------
CREATE TABLE public.registration_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id uuid NOT NULL REFERENCES public.registrations(id) ON DELETE CASCADE,
  registration_field_id uuid REFERENCES public.registration_fields(id) ON DELETE SET NULL,
  field_key text NOT NULL CHECK (char_length(btrim(field_key)) > 0),
  field_label text NOT NULL CHECK (char_length(btrim(field_label)) > 0),
  field_type text NOT NULL CHECK (
    field_type IN (
      'short_text',
      'long_text',
      'email',
      'phone',
      'number',
      'dropdown',
      'radio',
      'checkbox',
      'date'
    )
  ),
  answer jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT registration_answers_reg_key_unique UNIQUE (registration_id, field_key)
);

CREATE INDEX idx_registration_answers_registration_id ON public.registration_answers (registration_id);
CREATE INDEX idx_registration_answers_field_id ON public.registration_answers (registration_field_id)
  WHERE registration_field_id IS NOT NULL;
