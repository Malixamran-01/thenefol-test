/**
 * Partial / incremental DB migration (blog, collab, CMS basics, staff RBAC, Ask Community, Creator Program).
 *
 * Steps:
 *   1  Base tables (products, users, blog, collab applications, …)
 *   2  Column patches & foreign keys
 *   3  Indexes
 *   4  Indexes for new columns
 *   5  Trigger functions
 *   6  Triggers
 *   7  Blog social (reposts, bookmarks), staff RBAC
 *   8  Author stats & blog reads
 *   9  Ask Community Q&A (threaded answers, upvotes/downvotes)
 *  10  Creator Program (assigned tasks, badge ack, blocks, user_notifications, weekly blog reward)
 *  11  Blog comment ancestors backfill
 *  12  Super admin staff account (from .env)
 *  13  Admin panel URL prefix (/admin → /loginasadmin in staff_page_permissions & alert links)
 *  14  Google/Facebook OAuth columns on users
 *  15  Product media: product_images.display_order, poster_url (PDP videos), (product_id, type) index
 *  16  Product review moderation: status pending/approved/rejected, legacy rows marked approved, index
 *  17  CMS settings: table + branding defaults (insert-only) + site_theme storage for Theme Customizer
 *  18  Shop by Concern: concerns + product_concerns (many-to-many), indexes
 *  19  Concern collection pages: banner/headline/about/group columns, UV Protection concern
 *  20  Google reviews: google_reviews_config (encrypted OAuth token, location) + google_reviews
 *  21  Per-product GST: product_gst_schedules (scheduled rate changes from admin bulk edit)
 *  22  Pickup warehouses: pickup_warehouses (+ shiprocket_shipments.pickup_location)
 *  23  Homepage reviews carousel: product_reviews.show_on_homepage
 *  24  Order cancellations & Razorpay refunds: order_cancellations (+ refund_error, manual / not_required
 *      refund states), orders payment & cancellation columns
 *  25  CMS home page row (quote banners above the footer, concern panel photos, science video)
 *
 * Full app schema is applied on backend startup via ensureSchema() in src/utils/schema.ts.
 * This script is safe to re-run (IF NOT EXISTS / ADD COLUMN IF NOT EXISTS).
 *
 * Super admin:
 *   - Privileges: SUPER_ADMIN_EMAIL + SUPER_ADMIN_PASSWORD in .env (not is_super_admin in DB).
 *   - Step 12 syncs a staff_users row for login (same as ensure-super-admin.js / seedSuperAdmin).
 *   - Or run: npm run ensure-super-admin
 */
require('dotenv/config');
const crypto = require('crypto');
const { Pool } = require('pg');

const connectionString = process.env.DATABASE_URL || 'postgresql://postgres:password@localhost:5432/nefol';

// Check if this is a Supabase connection (requires SSL)
const isSupabase = connectionString.includes('supabase.co');
const poolConfig = isSupabase 
  ? { 
      connectionString,
      ssl: { rejectUnauthorized: false } // Supabase requires SSL
    }
  : { connectionString };

const pool = new Pool(poolConfig);

function hashStaffPassword(plain) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

/** Ensures staff_users row for .env super admin (privileges still come from .env at login). */
async function syncEnvSuperAdmin() {
  const email = process.env.SUPER_ADMIN_EMAIL;
  const password = process.env.SUPER_ADMIN_PASSWORD;
  const name = process.env.SUPER_ADMIN_NAME || 'Super Admin';
  if (!email || !password) {
    console.log('ℹ️  Step 12: Skipped super admin sync — set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD in .env');
    console.log('   (Or run: npm run ensure-super-admin)');
    return;
  }
  const hashed = hashStaffPassword(password);
  const { rows } = await pool.query(
    `INSERT INTO staff_users (email, name, password, is_active, created_at, updated_at)
     VALUES (lower($1), $2, $3, TRUE, NOW(), NOW())
     ON CONFLICT (email) DO UPDATE SET
       name = EXCLUDED.name,
       password = EXCLUDED.password,
       is_active = TRUE,
       updated_at = NOW()
     RETURNING id, email`,
    [email, name, hashed]
  );
  console.log(`✅ Step 12: Super admin staff row synced (${rows[0].email}, id=${rows[0].id})`);
  console.log('   Privileges apply when this email matches SUPER_ADMIN_EMAIL on login.');
}

async function runMigration() {
  console.log('🔄 Running database migration...');
  
  try {
    console.log('📝 Step 1: Creating base tables...');
    // Create base tables first (without foreign key dependencies)
    await pool.query(`
      -- Products table
      CREATE TABLE IF NOT EXISTS products (
        id serial primary key,
        title text not null,
        slug text unique,
        category text default '',
        price text default '',
        list_image text default '',
        description text default '',
        details jsonb default '{}'::jsonb,
        brand text default '',
        key_ingredients text default '',
        skin_type text default '',
        hair_type text default '',
        created_at timestamptz default now(),
        updated_at timestamptz default now()
      );
      
      -- Users table
      CREATE TABLE IF NOT EXISTS users (
        id serial primary key,
        name text not null,
        email text unique not null,
        password text not null,
        phone text,
        address jsonb,
        profile_photo text,
        roles text[] default ARRAY['USER']::text[], -- Role-based access: USER, AUTHOR, ADMIN
        loyalty_points integer default 0,
        total_orders integer default 0,
        member_since timestamptz default now(),
        is_verified boolean default false,
        created_at timestamptz default now(),
        updated_at timestamptz default now()
      );
      ALTER TABLE users ADD COLUMN IF NOT EXISTS unique_user_id text;
      CREATE UNIQUE INDEX IF NOT EXISTS idx_users_unique_user_id ON users(unique_user_id) WHERE unique_user_id IS NOT NULL;

      -- Author Profiles (Creator Identity - separate from users, opt-in)
      CREATE TABLE IF NOT EXISTS author_profiles (
        id serial primary key,
        user_id integer unique not null references users(id) on delete cascade,
        unique_user_id text,
        email text,
        username text unique not null,
        display_name text not null,
        pen_name text,
        real_name text,
        bio text,
        profile_image text,
        cover_image text,
        website text,
        location text,
        writing_categories text[], -- Tech, Mental health, Diaries, Business, Poetry
        writing_languages text[], -- English, Spanish, etc
        social_links jsonb default '{}'::jsonb, -- Twitter, Instagram, LinkedIn, etc
        preferences jsonb default '{}'::jsonb, -- allow_comments, allow_subscriptions, show_products, etc
        is_verified boolean default false,
        email_visible boolean default false,
        onboarding_completed boolean default false,
        status text not null default 'active' check (status in ('active', 'inactive', 'banned', 'deleted')),
        deleted_at timestamptz,
        recovery_until timestamptz,
        created_at timestamptz default now(),
        updated_at timestamptz default now()
      );

      -- Publications (Substack-like, optional but powerful)
      CREATE TABLE IF NOT EXISTS publications (
        id serial primary key,
        owner_author_id integer not null references author_profiles(id) on delete cascade,
        name text not null,
        slug text unique not null,
        description text,
        logo text,
        cover_image text,
        category text,
        subscription_model text default 'free' check (subscription_model in ('free', 'paid', 'mixed')),
        email_notifications boolean default true,
        allow_co_authors boolean default false,
        is_paid boolean default false,
        status text not null default 'active' check (status in ('active', 'inactive', 'deleted')),
        created_at timestamptz default now(),
        updated_at timestamptz default now()
      );

      -- Publication Co-Authors (for collaborative writing)
      CREATE TABLE IF NOT EXISTS publication_co_authors (
        id serial primary key,
        publication_id integer not null references publications(id) on delete cascade,
        author_id integer not null references author_profiles(id) on delete cascade,
        role text default 'contributor' check (role in ('owner', 'editor', 'contributor')),
        created_at timestamptz default now(),
        unique(publication_id, author_id)
      );
      
      -- Blog posts table (extended for author_profiles)
      CREATE TABLE IF NOT EXISTS blog_posts (
        id serial primary key,
        author_id integer,
        publication_id integer,
        user_id integer references users(id) on delete set null,
        title text not null,
        excerpt text not null,
        content text not null,
        author_name text not null,
        author_email text not null,
        cover_image text,
        detail_image text,
        images jsonb default '[]'::jsonb,
        status text not null default 'pending' check (status in ('draft', 'pending', 'approved', 'rejected', 'deleted')),
        featured boolean default false,
        rejection_reason text,
        meta_title text,
        meta_description text,
        meta_keywords jsonb,
        og_title text,
        og_description text,
        og_image text,
        canonical_url text,
        categories jsonb,
        allow_comments boolean default true,
        is_active boolean default true,
        is_archived boolean default false,
        is_deleted boolean default false,
        deleted_at timestamptz,
        views_count integer default 0,
        created_at timestamptz default now(),
        updated_at timestamptz default now()
      );

      -- Ensure blog_posts extended columns exist (migration for existing tables)
      DO $$ 
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_posts' AND column_name = 'user_id'
        ) THEN
          ALTER TABLE blog_posts ADD COLUMN user_id integer references users(id) on delete set null;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_posts' AND column_name = 'author_id'
        ) THEN
          ALTER TABLE blog_posts ADD COLUMN author_id integer references author_profiles(id) on delete set null;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_posts' AND column_name = 'publication_id'
        ) THEN
          ALTER TABLE blog_posts ADD COLUMN publication_id integer references publications(id) on delete set null;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_posts' AND column_name = 'views_count'
        ) THEN
          ALTER TABLE blog_posts ADD COLUMN views_count integer default 0;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_posts' AND column_name = 'meta_title'
        ) THEN
          ALTER TABLE blog_posts ADD COLUMN meta_title text;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_posts' AND column_name = 'meta_description'
        ) THEN
          ALTER TABLE blog_posts ADD COLUMN meta_description text;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_posts' AND column_name = 'meta_keywords'
        ) THEN
          ALTER TABLE blog_posts ADD COLUMN meta_keywords jsonb;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_posts' AND column_name = 'og_title'
        ) THEN
          ALTER TABLE blog_posts ADD COLUMN og_title text;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_posts' AND column_name = 'og_description'
        ) THEN
          ALTER TABLE blog_posts ADD COLUMN og_description text;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_posts' AND column_name = 'og_image'
        ) THEN
          ALTER TABLE blog_posts ADD COLUMN og_image text;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_posts' AND column_name = 'canonical_url'
        ) THEN
          ALTER TABLE blog_posts ADD COLUMN canonical_url text;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_posts' AND column_name = 'categories'
        ) THEN
          ALTER TABLE blog_posts ADD COLUMN categories jsonb;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_posts' AND column_name = 'allow_comments'
        ) THEN
          ALTER TABLE blog_posts ADD COLUMN allow_comments boolean default true;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_posts' AND column_name = 'is_active'
        ) THEN
          ALTER TABLE blog_posts ADD COLUMN is_active boolean default true;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_posts' AND column_name = 'is_archived'
        ) THEN
          ALTER TABLE blog_posts ADD COLUMN is_archived boolean default false;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_posts' AND column_name = 'is_deleted'
        ) THEN
          ALTER TABLE blog_posts ADD COLUMN is_deleted boolean default false;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_posts' AND column_name = 'deleted_at'
        ) THEN
          ALTER TABLE blog_posts ADD COLUMN deleted_at timestamptz;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_posts' AND column_name = 'cover_image'
        ) THEN
          ALTER TABLE blog_posts ADD COLUMN cover_image text;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_posts' AND column_name = 'detail_image'
        ) THEN
          ALTER TABLE blog_posts ADD COLUMN detail_image text;
        END IF;
      END $$;

      -- Blog comments (threaded with Path Enumeration)
      CREATE TABLE IF NOT EXISTS blog_comments (
        id serial primary key,
        post_id integer not null references blog_posts(id) on delete cascade,
        parent_id integer references blog_comments(id) on delete cascade,
        ancestors integer[], -- Path Enumeration: array of ancestor comment IDs from root to parent
        user_id integer references users(id) on delete set null,
        author_name text,
        author_email text,
        content text not null,
        is_active boolean default true,
        is_archived boolean default false,
        is_deleted boolean default false,
        deleted_at timestamptz,
        created_at timestamptz default now(),
        updated_at timestamptz default now()
      );

      -- Blog drafts (auto-save + manual drafts)
      CREATE TABLE IF NOT EXISTS blog_drafts (
        id serial primary key,
        user_id integer references users(id) on delete cascade,
        title text default '',
        content text default '',
        excerpt text default '',
        author_name text default '',
        author_email text default '',
        meta_title text,
        meta_description text,
        meta_keywords jsonb,
        og_title text,
        og_description text,
        og_image text,
        canonical_url text,
        categories jsonb default '[]'::jsonb,
        allow_comments boolean default true,
        cover_image text,
        detail_image text,
        images jsonb default '[]'::jsonb,
        status text not null default 'auto' check (status in ('auto', 'manual')),
        name text,
        created_at timestamptz default now(),
        updated_at timestamptz default now()
      );
      CREATE INDEX IF NOT EXISTS idx_blog_drafts_user_id ON blog_drafts(user_id);
      CREATE INDEX IF NOT EXISTS idx_blog_drafts_status ON blog_drafts(status);
      CREATE INDEX IF NOT EXISTS idx_blog_drafts_updated_at ON blog_drafts(updated_at);

      -- Blog drafts v2: production columns (content_hash, version, post_id, last_opened_at)
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'blog_drafts' AND column_name = 'post_id') THEN
          ALTER TABLE blog_drafts ADD COLUMN post_id integer references blog_posts(id) on delete set null;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'blog_drafts' AND column_name = 'content_hash') THEN
          ALTER TABLE blog_drafts ADD COLUMN content_hash text;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'blog_drafts' AND column_name = 'version') THEN
          ALTER TABLE blog_drafts ADD COLUMN version integer default 0;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'blog_drafts' AND column_name = 'last_opened_at') THEN
          ALTER TABLE blog_drafts ADD COLUMN last_opened_at timestamptz;
        END IF;
      END $$;
      CREATE INDEX IF NOT EXISTS idx_blog_drafts_post_id ON blog_drafts(post_id);

      -- Blog drafts v3: session_id for session-bound auto drafts (fixes "old draft restored on new blog")
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'blog_drafts' AND column_name = 'session_id') THEN
          ALTER TABLE blog_drafts ADD COLUMN session_id text;
        END IF;
      END $$;
      CREATE INDEX IF NOT EXISTS idx_blog_drafts_session_id ON blog_drafts(session_id) WHERE session_id IS NOT NULL;
      CREATE INDEX IF NOT EXISTS idx_blog_drafts_user_session ON blog_drafts(user_id, session_id) WHERE status = 'auto' AND session_id IS NOT NULL;
      -- Enforce stable draft identity: one active auto draft per logical draft (user + post_id/null)
      WITH ranked_auto AS (
        SELECT id, row_number() OVER (
          PARTITION BY user_id, post_id
          ORDER BY updated_at DESC, id DESC
        ) AS rn
        FROM blog_drafts
        WHERE status = 'auto'
      )
      DELETE FROM blog_drafts d
      USING ranked_auto r
      WHERE d.id = r.id AND r.rn > 1;
      CREATE UNIQUE INDEX IF NOT EXISTS uq_blog_drafts_auto_user_post
        ON blog_drafts(user_id, COALESCE(post_id, -1))
        WHERE status = 'auto';

      -- Blog draft versions (immutable snapshots; draft = mutable, version = snapshot)
      CREATE TABLE IF NOT EXISTS blog_draft_versions (
        id serial primary key,
        user_id integer references users(id) on delete cascade,
        post_id integer references blog_posts(id) on delete set null,
        version integer not null default 1,
        title text default '',
        content text default '',
        excerpt text default '',
        author_name text default '',
        author_email text default '',
        meta_title text,
        meta_description text,
        meta_keywords jsonb,
        og_title text,
        og_description text,
        og_image text,
        canonical_url text,
        categories jsonb default '[]'::jsonb,
        allow_comments boolean default true,
        created_at timestamptz default now()
      );
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'blog_draft_versions' AND column_name = 'draft_id') THEN
          ALTER TABLE blog_draft_versions ADD COLUMN draft_id integer references blog_drafts(id) on delete set null;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'blog_draft_versions' AND column_name = 'snapshot_reason') THEN
          ALTER TABLE blog_draft_versions ADD COLUMN snapshot_reason text not null default 'AUTO_INTERVAL';
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'blog_draft_versions' AND column_name = 'version_number') THEN
          ALTER TABLE blog_draft_versions ADD COLUMN version_number integer;
          UPDATE blog_draft_versions SET version_number = version WHERE version_number IS NULL;
          UPDATE blog_draft_versions SET version_number = 1 WHERE version_number IS NULL;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'blog_draft_versions' AND column_name = 'og_image') THEN
          ALTER TABLE blog_draft_versions ADD COLUMN og_image text;
        END IF;
      END $$;
      CREATE INDEX IF NOT EXISTS idx_draft_versions_draft_id ON blog_draft_versions(draft_id) WHERE draft_id IS NOT NULL;
      CREATE INDEX IF NOT EXISTS idx_draft_versions_user ON blog_draft_versions(user_id);
      CREATE INDEX IF NOT EXISTS idx_draft_versions_created ON blog_draft_versions(created_at DESC);

      -- Blog comment likes
      CREATE TABLE IF NOT EXISTS blog_comment_likes (
        id serial primary key,
        comment_id integer not null references blog_comments(id) on delete cascade,
        user_id integer references users(id) on delete set null,
        created_at timestamptz default now(),
        unique(comment_id, user_id)
      );

      -- Blog likes
      CREATE TABLE IF NOT EXISTS blog_post_likes (
        id serial primary key,
        post_id integer not null references blog_posts(id) on delete cascade,
        user_id integer references users(id) on delete set null,
        created_at timestamptz default now(),
        unique(post_id, user_id)
      );

      -- Blog Notifications (likes, comments, follows, etc.)
      CREATE TABLE IF NOT EXISTS blog_notifications (
        id serial primary key,
        recipient_user_id integer not null,
        actor_user_id integer,
        actor_name text,
        actor_avatar text,
        type text not null,
        post_id text,
        post_title text,
        comment_id integer,
        comment_excerpt text,
        is_read boolean default false,
        created_at timestamptz default now()
      );
      CREATE INDEX IF NOT EXISTS idx_blog_notifs_recipient ON blog_notifications(recipient_user_id, created_at DESC);

      -- Blog notification mute preferences
      CREATE TABLE IF NOT EXISTS blog_notification_preferences (
        user_id integer primary key,
        muted_until timestamptz
      );

      -- Author Followers (Social graph - lightweight)
      CREATE TABLE IF NOT EXISTS author_followers (
        id serial primary key,
        author_id integer not null references author_profiles(id) on delete cascade,
        follower_user_id integer not null references users(id) on delete cascade,
        created_at timestamptz default now(),
        unique(author_id, follower_user_id)
      );

      -- Author Subscriptions (Email + money + trust - heavyweight)
      CREATE TABLE IF NOT EXISTS author_subscriptions (
        id serial primary key,
        author_id integer not null references author_profiles(id) on delete cascade,
        user_id integer references users(id) on delete set null,
        email text not null,
        type text not null default 'free' check (type in ('free', 'paid')),
        status text not null default 'active' check (status in ('active', 'paused', 'cancelled')),
        subscribed_at timestamptz default now(),
        cancelled_at timestamptz,
        created_at timestamptz default now(),
        updated_at timestamptz default now(),
        constraint author_subscriptions_author_id_user_id_key unique(author_id, user_id)
      );

      -- Author Stats (Cached counters for performance)
      CREATE TABLE IF NOT EXISTS author_stats (
        author_id integer primary key references author_profiles(id) on delete cascade,
        followers_count integer default 0,
        subscribers_count integer default 0,
        posts_count integer default 0,
        total_views integer default 0,
        total_likes integer default 0,
        profile_views integer not null default 0,
        updated_at timestamptz default now()
      );

      -- Blog Activities (Feed algorithm tracking)
      CREATE TABLE IF NOT EXISTS blog_activities (
        id serial primary key,
        user_id integer references users(id) on delete set null,
        author_id integer references author_profiles(id) on delete set null,
        activity_type text not null,
        post_id integer,
        comment_id integer,
        metadata jsonb,
        created_at timestamptz default now()
      );
      
      -- CMS pages table
      CREATE TABLE IF NOT EXISTS cms_pages (
        id serial primary key,
        slug text unique not null,
        title text not null,
        content jsonb default '{}'::jsonb,
        meta_description text,
        is_active boolean default true,
        created_at timestamptz default now(),
        updated_at timestamptz default now()
      );
      
      -- CMS sections table
      CREATE TABLE IF NOT EXISTS cms_sections (
        id serial primary key,
        page_id integer not null references cms_pages(id) on delete cascade,
        section_type text not null,
        title text,
        content jsonb default '{}'::jsonb,
        order_index integer default 0,
        is_active boolean default true,
        created_at timestamptz default now(),
        updated_at timestamptz default now()
      );
      
      -- Orders table
      CREATE TABLE IF NOT EXISTS orders (
        id serial primary key,
        order_number text unique not null,
        customer_name text not null,
        customer_email text not null,
        shipping_address jsonb not null,
        items jsonb not null,
        subtotal numeric(12,2) not null,
        shipping numeric(12,2) not null default 0,
        tax numeric(12,2) not null default 0,
        total numeric(12,2) not null,
        status text not null default 'created',
        payment_method text,
        payment_type text,
        created_at timestamptz default now(),
        updated_at timestamptz default now()
      );
      
      -- Cart table
      CREATE TABLE IF NOT EXISTS cart (
        id serial primary key,
        user_id integer not null references users(id) on delete cascade,
        product_id integer not null references products(id) on delete cascade,
        quantity integer not null default 1,
        created_at timestamptz default now(),
        updated_at timestamptz default now(),
        unique(user_id, product_id)
      );
      
      -- Wishlist table
      CREATE TABLE IF NOT EXISTS wishlist (
        id serial primary key,
        user_id integer not null references users(id) on delete cascade,
        product_id integer not null references products(id) on delete cascade,
        created_at timestamptz default now(),
        unique(user_id, product_id)
      );

      -- Collab applications (Instagram collab flow → progress toward Affiliate)
      CREATE TABLE IF NOT EXISTS collab_applications (
        id serial primary key,
        user_id integer references users(id) on delete set null,
        email varchar(255) not null,
        name varchar(255) not null,
        phone varchar(50),
        instagram varchar(255),
        youtube varchar(255),
        facebook varchar(255),
        followers varchar(100),
        message text,
        agree_terms boolean default false,
        status varchar(50) default 'pending',
        admin_notes text,
        rejection_reason text,
        approved_at timestamptz,
        rejected_at timestamptz,
        created_at timestamptz default now(),
        updated_at timestamptz default now()
      );

      -- Collab reels (submitted reel links with views/likes for progress)
      CREATE TABLE IF NOT EXISTS collab_reels (
        id serial primary key,
        collab_application_id integer not null references collab_applications(id) on delete cascade,
        reel_url text not null,
        instagram_username varchar(255),
        views_count integer default 0,
        likes_count integer default 0,
        verified boolean default false,
        created_at timestamptz default now(),
        updated_at timestamptz default now(),
        unique(collab_application_id, reel_url)
      );
    `);

    console.log('📝 Step 2: Adding missing columns and foreign keys...');
    // Add columns to existing tables and foreign key constraints
    await pool.query(`
      DO $$ 
      BEGIN
        -- Add roles to users if it doesn't exist (role-based access control)
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'users' AND column_name = 'roles'
        ) THEN
          ALTER TABLE users ADD COLUMN roles text[] default ARRAY['USER']::text[];
        END IF;

        -- Add author_id to blog_posts if it doesn't exist
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_posts' AND column_name = 'author_id'
        ) THEN
          ALTER TABLE blog_posts ADD COLUMN author_id integer;
        END IF;

        -- Add publication_id to blog_posts if it doesn't exist
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_posts' AND column_name = 'publication_id'
        ) THEN
          ALTER TABLE blog_posts ADD COLUMN publication_id integer;
        END IF;

        -- Add views_count to blog_posts if it doesn't exist
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_posts' AND column_name = 'views_count'
        ) THEN
          ALTER TABLE blog_posts ADD COLUMN views_count integer default 0;
        END IF;

        -- Add foreign key constraints if they don't exist
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.table_constraints 
          WHERE constraint_name = 'blog_posts_author_id_fkey'
        ) THEN
          ALTER TABLE blog_posts ADD CONSTRAINT blog_posts_author_id_fkey 
            FOREIGN KEY (author_id) REFERENCES author_profiles(id) ON DELETE SET NULL;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.table_constraints 
          WHERE constraint_name = 'blog_posts_publication_id_fkey'
        ) THEN
          ALTER TABLE blog_posts ADD CONSTRAINT blog_posts_publication_id_fkey 
            FOREIGN KEY (publication_id) REFERENCES publications(id) ON DELETE SET NULL;
        END IF;

        -- Add email and unique_user_id to author_profiles for profile identification
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'author_profiles' AND column_name = 'email'
        ) THEN
          ALTER TABLE author_profiles ADD COLUMN email text;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'author_profiles' AND column_name = 'unique_user_id'
        ) THEN
          ALTER TABLE author_profiles ADD COLUMN unique_user_id text;
        END IF;

        -- Profile & cover images for users and author_profiles (may be missing on older schemas)
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'users' AND column_name = 'profile_photo'
        ) THEN
          ALTER TABLE users ADD COLUMN profile_photo text;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'author_profiles' AND column_name = 'profile_image'
        ) THEN
          ALTER TABLE author_profiles ADD COLUMN profile_image text;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'author_profiles' AND column_name = 'cover_image'
        ) THEN
          ALTER TABLE author_profiles ADD COLUMN cover_image text;
        END IF;

        -- Backfill email and unique_user_id for existing author profiles from users table
        UPDATE author_profiles ap SET
          email = u.email,
          unique_user_id = u.unique_user_id
        FROM users u
        WHERE ap.user_id = u.id AND (ap.email IS NULL OR ap.unique_user_id IS NULL);

        -- Add author_id to blog_activities if it doesn't exist (older schemas may lack it)
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'blog_activities' AND column_name = 'author_id'
        ) THEN
          ALTER TABLE blog_activities ADD COLUMN author_id integer references author_profiles(id) on delete set null;
        END IF;

        -- Collab: ensure latest columns exist for older production schemas
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'instagram'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN instagram varchar(255);
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'youtube'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN youtube varchar(255);
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'facebook'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN facebook varchar(255);
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'followers'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN followers varchar(100);
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'message'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN message text;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'agree_terms'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN agree_terms boolean default false;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'status'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN status varchar(50) default 'pending';
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'admin_notes'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN admin_notes text;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'rejection_reason'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN rejection_reason text;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'approved_at'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN approved_at timestamptz;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'rejected_at'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN rejected_at timestamptz;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_reels' AND column_name = 'instagram_username'
        ) THEN
          ALTER TABLE collab_reels ADD COLUMN instagram_username varchar(255);
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_reels' AND column_name = 'views_count'
        ) THEN
          ALTER TABLE collab_reels ADD COLUMN views_count integer default 0;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_reels' AND column_name = 'likes_count'
        ) THEN
          ALTER TABLE collab_reels ADD COLUMN likes_count integer default 0;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_reels' AND column_name = 'verified'
        ) THEN
          ALTER TABLE collab_reels ADD COLUMN verified boolean default false;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'unique_user_id'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN unique_user_id text;
        END IF;

        -- Instagram OAuth integration columns
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'instagram_connected'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN instagram_connected boolean DEFAULT false;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'fb_user_access_token'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN fb_user_access_token text;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'fb_page_id'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN fb_page_id text;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'fb_page_access_token'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN fb_page_access_token text;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'ig_user_id'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN ig_user_id text;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'ig_username'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN ig_username text;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'token_expires_at'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN token_expires_at timestamptz;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'token_updated_at'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN token_updated_at timestamptz;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'collab_joined_at'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN collab_joined_at timestamptz DEFAULT NOW();
        END IF;

        -- Reel validation columns
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_reels' AND column_name = 'reel_posted_at'
        ) THEN
          ALTER TABLE collab_reels ADD COLUMN reel_posted_at timestamptz;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_reels' AND column_name = 'caption'
        ) THEN
          ALTER TABLE collab_reels ADD COLUMN caption text;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_reels' AND column_name = 'caption_ok'
        ) THEN
          ALTER TABLE collab_reels ADD COLUMN caption_ok boolean DEFAULT false;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_reels' AND column_name = 'date_ok'
        ) THEN
          ALTER TABLE collab_reels ADD COLUMN date_ok boolean DEFAULT false;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_reels' AND column_name = 'rejection_reason'
        ) THEN
          ALTER TABLE collab_reels ADD COLUMN rejection_reason text;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_reels' AND column_name = 'insights_pending'
        ) THEN
          ALTER TABLE collab_reels ADD COLUMN insights_pending boolean DEFAULT false;
        END IF;

        -- platforms: JSONB array of { name, link } objects
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'platforms'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN platforms JSONB DEFAULT '[]'::jsonb;
        END IF;

        -- address: JSONB object { country, state, city, pincode }
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'address'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN address JSONB DEFAULT '{}'::jsonb;
        END IF;

        -- profile: extended creator profile JSONB
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'profile'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN profile JSONB DEFAULT '{}'::jsonb;
        END IF;

        -- phone_code: country dial code
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_applications' AND column_name = 'phone_code'
        ) THEN
          ALTER TABLE collab_applications ADD COLUMN phone_code TEXT;
        END IF;

        -- platform column on collab_reels (multi-platform content support)
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_reels' AND column_name = 'platform'
        ) THEN
          ALTER TABLE collab_reels ADD COLUMN platform TEXT DEFAULT 'instagram';
        END IF;

        -- platform_username on collab_reels (generic username field)
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_reels' AND column_name = 'platform_username'
        ) THEN
          ALTER TABLE collab_reels ADD COLUMN platform_username TEXT;
          -- Backfill from instagram_username for existing rows
          UPDATE collab_reels SET platform_username = instagram_username WHERE platform_username IS NULL AND instagram_username IS NOT NULL;
        END IF;

        -- snapshot_views: view count captured at submission time (immutable, anti-cheat reference)
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_reels' AND column_name = 'snapshot_views'
        ) THEN
          ALTER TABLE collab_reels ADD COLUMN snapshot_views INTEGER DEFAULT 0;
          UPDATE collab_reels SET snapshot_views = views_count WHERE snapshot_views = 0;
        END IF;

        -- snapshot_likes: like count captured at submission time (immutable, anti-cheat reference)
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_reels' AND column_name = 'snapshot_likes'
        ) THEN
          ALTER TABLE collab_reels ADD COLUMN snapshot_likes INTEGER DEFAULT 0;
          UPDATE collab_reels SET snapshot_likes = likes_count WHERE snapshot_likes = 0;
        END IF;

        -- content_status: 'auto' = eligible by rules, 'approved' = manual approval,
        --                  'rejected' = admin rejected, 'flagged' = content deleted/missing
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'collab_reels' AND column_name = 'content_status'
        ) THEN
          ALTER TABLE collab_reels ADD COLUMN content_status TEXT DEFAULT 'auto';
        END IF;

      END $$;

      -- collab_platform_connections: stores OAuth tokens for YouTube, Reddit, VK etc.
      CREATE TABLE IF NOT EXISTS collab_platform_connections (
        id SERIAL PRIMARY KEY,
        collab_application_id INTEGER NOT NULL REFERENCES collab_applications(id) ON DELETE CASCADE,
        platform VARCHAR(50) NOT NULL,
        access_token TEXT,
        refresh_token TEXT,
        platform_user_id TEXT,
        platform_username TEXT,
        token_expires_at TIMESTAMPTZ,
        connected_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(collab_application_id, platform)
      );
      CREATE INDEX IF NOT EXISTS idx_platform_connections_app ON collab_platform_connections(collab_application_id);
      CREATE INDEX IF NOT EXISTS idx_platform_connections_platform ON collab_platform_connections(platform);
    `);
    
    console.log('📝 Step 3: Creating indexes...');
    // Create indexes
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_products_slug ON products(slug);
      CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
      CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
      CREATE INDEX IF NOT EXISTS idx_author_profiles_user_id ON author_profiles(user_id);
      CREATE INDEX IF NOT EXISTS idx_author_profiles_username ON author_profiles(username);
      CREATE INDEX IF NOT EXISTS idx_author_profiles_status ON author_profiles(status);
      CREATE INDEX IF NOT EXISTS idx_author_profiles_unique_user_id ON author_profiles(unique_user_id) WHERE unique_user_id IS NOT NULL;
      CREATE INDEX IF NOT EXISTS idx_publications_slug ON publications(slug);
      CREATE INDEX IF NOT EXISTS idx_publications_owner ON publications(owner_author_id);
      CREATE INDEX IF NOT EXISTS idx_author_followers_author ON author_followers(author_id);
      CREATE INDEX IF NOT EXISTS idx_author_followers_follower ON author_followers(follower_user_id);
      CREATE INDEX IF NOT EXISTS idx_author_subscriptions_author ON author_subscriptions(author_id);
      CREATE INDEX IF NOT EXISTS idx_author_subscriptions_user ON author_subscriptions(user_id);
      CREATE INDEX IF NOT EXISTS idx_author_subscriptions_email ON author_subscriptions(email);
      CREATE INDEX IF NOT EXISTS idx_author_subscriptions_status ON author_subscriptions(status);
      -- Indexes for new columns will be created in Step 4
      CREATE INDEX IF NOT EXISTS idx_blog_posts_status ON blog_posts(status);
      CREATE INDEX IF NOT EXISTS idx_blog_posts_featured ON blog_posts(featured);
      CREATE INDEX IF NOT EXISTS idx_blog_posts_active ON blog_posts(is_active);
      CREATE INDEX IF NOT EXISTS idx_blog_posts_archived ON blog_posts(is_archived);
      CREATE INDEX IF NOT EXISTS idx_blog_posts_deleted ON blog_posts(is_deleted);
      CREATE INDEX IF NOT EXISTS idx_blog_posts_user_id ON blog_posts(user_id);
      CREATE INDEX IF NOT EXISTS idx_blog_posts_categories ON blog_posts USING gin ((categories));
      CREATE INDEX IF NOT EXISTS idx_blog_comments_post_id ON blog_comments(post_id);
      CREATE INDEX IF NOT EXISTS idx_blog_comments_parent_id ON blog_comments(parent_id);
      CREATE INDEX IF NOT EXISTS idx_blog_comments_deleted ON blog_comments(is_deleted);
      CREATE INDEX IF NOT EXISTS idx_blog_comments_ancestors ON blog_comments USING gin(ancestors); -- GIN index for efficient array queries
      CREATE INDEX IF NOT EXISTS idx_blog_comment_likes_comment_id ON blog_comment_likes(comment_id);
      CREATE INDEX IF NOT EXISTS idx_blog_comment_likes_user_id ON blog_comment_likes(user_id);
      CREATE INDEX IF NOT EXISTS idx_blog_likes_post_id ON blog_post_likes(post_id);
      CREATE INDEX IF NOT EXISTS idx_blog_likes_user_id ON blog_post_likes(user_id);
      CREATE INDEX IF NOT EXISTS idx_blog_post_likes_created ON blog_post_likes(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_blog_activities_user ON blog_activities(user_id);
      CREATE INDEX IF NOT EXISTS idx_blog_activities_type ON blog_activities(activity_type);
      CREATE INDEX IF NOT EXISTS idx_blog_activities_date ON blog_activities(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_blog_comments_user ON blog_comments(user_id);
      CREATE INDEX IF NOT EXISTS idx_blog_comments_created ON blog_comments(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_cms_pages_slug ON cms_pages(slug);
      CREATE INDEX IF NOT EXISTS idx_cms_sections_page_id ON cms_sections(page_id);
      CREATE INDEX IF NOT EXISTS idx_orders_customer_email ON orders(customer_email);
      CREATE INDEX IF NOT EXISTS idx_collab_applications_email ON collab_applications(email);
      CREATE INDEX IF NOT EXISTS idx_collab_applications_email_lower ON collab_applications((LOWER(email)));
      CREATE INDEX IF NOT EXISTS idx_collab_applications_unique_user_id ON collab_applications(unique_user_id);
      CREATE INDEX IF NOT EXISTS idx_collab_reels_application ON collab_reels(collab_application_id);
      CREATE UNIQUE INDEX IF NOT EXISTS uq_collab_reels_app_url ON collab_reels(collab_application_id, reel_url);
      CREATE INDEX IF NOT EXISTS idx_collab_applications_platforms ON collab_applications USING gin(platforms) WHERE platforms IS NOT NULL;
      CREATE INDEX IF NOT EXISTS idx_collab_applications_address ON collab_applications USING gin(address) WHERE address IS NOT NULL;
      CREATE INDEX IF NOT EXISTS idx_collab_reels_platform ON collab_reels(platform);
      CREATE INDEX IF NOT EXISTS idx_collab_reels_content_status ON collab_reels(content_status);
    `);

    console.log('📝 Step 4: Creating indexes for new columns...');
    // Create indexes for newly added columns (conditional)
    await pool.query(`
      DO $$
      BEGIN
        -- Create index on author_id if column exists
        IF EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_posts' AND column_name = 'author_id'
        ) THEN
          EXECUTE 'CREATE INDEX IF NOT EXISTS idx_blog_posts_author_id ON blog_posts(author_id)';
        END IF;

        -- Create index on publication_id if column exists
        IF EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_posts' AND column_name = 'publication_id'
        ) THEN
          EXECUTE 'CREATE INDEX IF NOT EXISTS idx_blog_posts_publication_id ON blog_posts(publication_id)';
        END IF;

        -- Create index on author_id in blog_activities if column exists
        IF EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'blog_activities' AND column_name = 'author_id'
        ) THEN
          EXECUTE 'CREATE INDEX IF NOT EXISTS idx_blog_activities_author ON blog_activities(author_id)';
        END IF;
      END $$;
    `);
    
    console.log('📝 Step 5: Creating trigger functions...');
    // Create trigger functions
    await pool.query(`
      -- Updated_at trigger
      CREATE OR REPLACE FUNCTION set_updated_at()
      RETURNS trigger AS $$ 
      BEGIN 
        new.updated_at = now(); 
        return new; 
      END; 
      $$ language plpgsql SET search_path = public;

      -- Update author stats on follower change
      CREATE OR REPLACE FUNCTION update_author_followers_count()
      RETURNS trigger AS $$
      BEGIN
        IF TG_OP = 'INSERT' THEN
          INSERT INTO author_stats (author_id, followers_count)
          VALUES (NEW.author_id, 1)
          ON CONFLICT (author_id)
          DO UPDATE SET followers_count = author_stats.followers_count + 1, updated_at = now();
        ELSIF TG_OP = 'DELETE' THEN
          UPDATE author_stats 
          SET followers_count = GREATEST(0, followers_count - 1), updated_at = now()
          WHERE author_id = OLD.author_id;
        END IF;
        RETURN NULL;
      END;
      $$ language plpgsql SET search_path = public;

      -- Update author stats on subscriber change
      CREATE OR REPLACE FUNCTION update_author_subscribers_count()
      RETURNS trigger AS $$
      BEGIN
        IF TG_OP = 'INSERT' THEN
          INSERT INTO author_stats (author_id, subscribers_count)
          VALUES (NEW.author_id, 1)
          ON CONFLICT (author_id)
          DO UPDATE SET subscribers_count = author_stats.subscribers_count + 1, updated_at = now();
        ELSIF TG_OP = 'DELETE' THEN
          UPDATE author_stats 
          SET subscribers_count = GREATEST(0, subscribers_count - 1), updated_at = now()
          WHERE author_id = OLD.author_id;
        END IF;
        RETURN NULL;
      END;
      $$ language plpgsql SET search_path = public;

      -- Update author stats on post change
      CREATE OR REPLACE FUNCTION update_author_posts_count()
      RETURNS trigger AS $$
      BEGIN
        IF TG_OP = 'INSERT' AND NEW.author_id IS NOT NULL THEN
          INSERT INTO author_stats (author_id, posts_count)
          VALUES (NEW.author_id, 1)
          ON CONFLICT (author_id)
          DO UPDATE SET posts_count = author_stats.posts_count + 1, updated_at = now();
        ELSIF TG_OP = 'DELETE' AND OLD.author_id IS NOT NULL THEN
          UPDATE author_stats 
          SET posts_count = GREATEST(0, posts_count - 1), updated_at = now()
          WHERE author_id = OLD.author_id;
        END IF;
        RETURN NULL;
      END;
      $$ language plpgsql SET search_path = public;
    `);

    console.log('📝 Step 6: Creating triggers...');
    // Add triggers
    await pool.query(`
      -- Updated_at triggers
      DROP TRIGGER IF EXISTS trg_products_updated_at ON products;
      CREATE TRIGGER trg_products_updated_at 
        BEFORE UPDATE ON products
        FOR EACH ROW EXECUTE PROCEDURE set_updated_at();
        
      DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
      CREATE TRIGGER trg_users_updated_at 
        BEFORE UPDATE ON users
        FOR EACH ROW EXECUTE PROCEDURE set_updated_at();
        
      DROP TRIGGER IF EXISTS trg_blog_posts_updated_at ON blog_posts;
      CREATE TRIGGER trg_blog_posts_updated_at 
        BEFORE UPDATE ON blog_posts
        FOR EACH ROW EXECUTE PROCEDURE set_updated_at();

      DROP TRIGGER IF EXISTS trg_author_profiles_updated_at ON author_profiles;
      CREATE TRIGGER trg_author_profiles_updated_at 
        BEFORE UPDATE ON author_profiles
        FOR EACH ROW EXECUTE PROCEDURE set_updated_at();

      DROP TRIGGER IF EXISTS trg_publications_updated_at ON publications;
      CREATE TRIGGER trg_publications_updated_at 
        BEFORE UPDATE ON publications
        FOR EACH ROW EXECUTE PROCEDURE set_updated_at();

      DROP TRIGGER IF EXISTS trg_author_subscriptions_updated_at ON author_subscriptions;
      CREATE TRIGGER trg_author_subscriptions_updated_at 
        BEFORE UPDATE ON author_subscriptions
        FOR EACH ROW EXECUTE PROCEDURE set_updated_at();
        
      DROP TRIGGER IF EXISTS trg_cms_pages_updated_at ON cms_pages;
      CREATE TRIGGER trg_cms_pages_updated_at 
        BEFORE UPDATE ON cms_pages
        FOR EACH ROW EXECUTE PROCEDURE set_updated_at();
        
      DROP TRIGGER IF EXISTS trg_cms_sections_updated_at ON cms_sections;
      CREATE TRIGGER trg_cms_sections_updated_at 
        BEFORE UPDATE ON cms_sections
        FOR EACH ROW EXECUTE PROCEDURE set_updated_at();
        
      DROP TRIGGER IF EXISTS trg_orders_updated_at ON orders;
      CREATE TRIGGER trg_orders_updated_at 
        BEFORE UPDATE ON orders
        FOR EACH ROW EXECUTE PROCEDURE set_updated_at();
        
      DROP TRIGGER IF EXISTS trg_cart_updated_at ON cart;
      CREATE TRIGGER trg_cart_updated_at 
        BEFORE UPDATE ON cart
        FOR EACH ROW EXECUTE PROCEDURE set_updated_at();

      -- Author stats triggers
      DROP TRIGGER IF EXISTS trg_author_followers_stats ON author_followers;
      CREATE TRIGGER trg_author_followers_stats
        AFTER INSERT OR DELETE ON author_followers
        FOR EACH ROW EXECUTE PROCEDURE update_author_followers_count();

      DROP TRIGGER IF EXISTS trg_author_subscriptions_stats ON author_subscriptions;
      CREATE TRIGGER trg_author_subscriptions_stats
        AFTER INSERT OR DELETE ON author_subscriptions
        FOR EACH ROW EXECUTE PROCEDURE update_author_subscribers_count();

      DROP TRIGGER IF EXISTS trg_blog_posts_stats ON blog_posts;
      CREATE TRIGGER trg_blog_posts_stats
        AFTER INSERT OR DELETE ON blog_posts
        FOR EACH ROW EXECUTE PROCEDURE update_author_posts_count();
    `);

    console.log('📝 Step 7: Blog social (reposts, bookmarks), staff RBAC…');
    await pool.query(`
      -- Legacy repost row-per-user counts (post_id stored as text, matches blog_posts.id::text)
      CREATE TABLE IF NOT EXISTS blog_post_reposts (
        id SERIAL PRIMARY KEY,
        post_id TEXT NOT NULL,
        user_id INTEGER NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (post_id, user_id)
      );
      CREATE INDEX IF NOT EXISTS idx_blog_post_reposts_post_id ON blog_post_reposts(post_id);
      CREATE INDEX IF NOT EXISTS idx_blog_post_reposts_user_id ON blog_post_reposts(user_id);

      CREATE TABLE IF NOT EXISTS blog_post_bookmarks (
        id SERIAL PRIMARY KEY,
        post_id INTEGER NOT NULL REFERENCES blog_posts(id) ON DELETE CASCADE,
        user_id INTEGER NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (post_id, user_id)
      );
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'blog_post_bookmarks'
            AND column_name = 'post_id' AND data_type IN ('text', 'character varying')
        ) THEN
          ALTER TABLE blog_post_bookmarks
            ALTER COLUMN post_id TYPE INTEGER USING post_id::integer;
        END IF;
      END $$;
      CREATE INDEX IF NOT EXISTS idx_blog_post_bookmarks_user_id ON blog_post_bookmarks(user_id);

      ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS revision_pending JSONB;
      ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS revision_submitted_at TIMESTAMPTZ;
      ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS revision_rejection_reason TEXT;

      -- Rich reposts (post and comment reposts, optional note)
      CREATE TABLE IF NOT EXISTS blog_reposts (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        post_id INTEGER NOT NULL,
        comment_id INTEGER DEFAULT NULL,
        note TEXT DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      CREATE UNIQUE INDEX IF NOT EXISTS blog_reposts_unique_idx
        ON blog_reposts (user_id, post_id, COALESCE(comment_id, -1));

      -- Staff RBAC (mirrors backend/src/utils/schema.ts)
      CREATE TABLE IF NOT EXISTS staff_users (
        id serial primary key,
        name text not null,
        email text unique not null,
        password text not null,
        is_active boolean default true,
        last_login_at timestamptz,
        last_logout_at timestamptz,
        password_changed_at timestamptz,
        failed_login_attempts integer default 0,
        last_failed_login_at timestamptz,
        created_at timestamptz default now(),
        updated_at timestamptz default now()
      );

      CREATE TABLE IF NOT EXISTS staff_sessions (
        id serial primary key,
        staff_id integer not null references staff_users(id) on delete cascade,
        token text not null unique,
        user_agent text,
        ip_address text,
        metadata jsonb,
        created_at timestamptz default now(),
        expires_at timestamptz not null,
        revoked_at timestamptz
      );
      CREATE INDEX IF NOT EXISTS idx_staff_sessions_token ON staff_sessions(token);

      CREATE TABLE IF NOT EXISTS roles (
        id serial primary key,
        name text unique not null,
        description text,
        created_at timestamptz default now(),
        updated_at timestamptz default now()
      );

      CREATE TABLE IF NOT EXISTS permissions (
        id serial primary key,
        code text unique not null,
        description text
      );

      CREATE TABLE IF NOT EXISTS role_permissions (
        role_id integer references roles(id) on delete cascade,
        permission_id integer references permissions(id) on delete cascade,
        primary key (role_id, permission_id)
      );

      CREATE TABLE IF NOT EXISTS staff_roles (
        staff_id integer references staff_users(id) on delete cascade,
        role_id integer references roles(id) on delete cascade,
        primary key (staff_id, role_id)
      );

      CREATE TABLE IF NOT EXISTS staff_activity_logs (
        id serial primary key,
        staff_id integer references staff_users(id) on delete set null,
        action text not null,
        resource text,
        metadata jsonb,
        created_at timestamptz default now()
      );

      CREATE TABLE IF NOT EXISTS staff_layout_permissions (
        id serial primary key,
        staff_id integer not null references staff_users(id) on delete cascade,
        layout_page_slug text not null,
        can_edit boolean default true,
        created_at timestamptz default now(),
        updated_at timestamptz default now(),
        unique(staff_id, layout_page_slug)
      );
      CREATE INDEX IF NOT EXISTS idx_staff_layout_permissions_staff ON staff_layout_permissions(staff_id);
      CREATE INDEX IF NOT EXISTS idx_staff_layout_permissions_layout ON staff_layout_permissions(layout_page_slug);

      CREATE TABLE IF NOT EXISTS staff_page_permissions (
        id serial primary key,
        staff_id integer not null references staff_users(id) on delete cascade,
        page_path text not null,
        can_access boolean default true,
        created_at timestamptz default now(),
        updated_at timestamptz default now(),
        unique(staff_id, page_path)
      );
      CREATE INDEX IF NOT EXISTS idx_staff_page_permissions_staff ON staff_page_permissions(staff_id);
      CREATE INDEX IF NOT EXISTS idx_staff_page_permissions_page ON staff_page_permissions(page_path);

      -- Legacy column; super admin access is determined by SUPER_ADMIN_EMAIL in .env at runtime
      ALTER TABLE staff_users ADD COLUMN IF NOT EXISTS is_super_admin BOOLEAN NOT NULL DEFAULT FALSE;
      ALTER TABLE staff_users ADD COLUMN IF NOT EXISTS invited_by INTEGER REFERENCES staff_users(id);
      ALTER TABLE staff_users ADD COLUMN IF NOT EXISTS invitation_accepted_at TIMESTAMPTZ;
      DO $$
      BEGIN
        ALTER TABLE staff_users ALTER COLUMN password DROP NOT NULL;
      EXCEPTION
        WHEN others THEN NULL;
      END $$;

      CREATE TABLE IF NOT EXISTS staff_invitations (
        id SERIAL PRIMARY KEY,
        email TEXT NOT NULL,
        token TEXT NOT NULL UNIQUE,
        invited_by INTEGER NOT NULL REFERENCES staff_users(id) ON DELETE CASCADE,
        role_id INTEGER REFERENCES roles(id) ON DELETE SET NULL,
        expires_at TIMESTAMPTZ NOT NULL,
        accepted_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE(email)
      );
      CREATE INDEX IF NOT EXISTS idx_staff_invitations_token ON staff_invitations(token);
      CREATE INDEX IF NOT EXISTS idx_staff_invitations_email ON staff_invitations(email);

      ALTER TABLE staff_users ADD COLUMN IF NOT EXISTS phone TEXT;
      ALTER TABLE staff_users ADD COLUMN IF NOT EXISTS date_of_birth DATE;
      ALTER TABLE staff_users ADD COLUMN IF NOT EXISTS job_title TEXT;
      ALTER TABLE staff_users ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ;
      ALTER TABLE staff_users ADD COLUMN IF NOT EXISTS terms_accepted_version TEXT;
    `);

    console.log('📝 Step 8: Author stats & blog reads columns…');
    await pool.query(`
      ALTER TABLE author_stats ADD COLUMN IF NOT EXISTS profile_views INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS reads_count INTEGER NOT NULL DEFAULT 0;
    `);

    console.log('📝 Step 9: Ask Community Q&A (Reddit-style threads)…');
    await pool.query(`
      -- Nefol Social: Ask Community (open Q&A, no moderation queue)
      CREATE TABLE IF NOT EXISTS community_questions (
        id serial primary key,
        user_id integer not null references users(id) on delete cascade,
        topic_type text not null check (topic_type in ('product', 'brand')),
        product_id integer references products(id) on delete set null,
        title text not null,
        body text not null,
        answer_count integer not null default 0,
        created_at timestamptz default now(),
        updated_at timestamptz default now(),
        last_activity_at timestamptz default now()
      );

      CREATE TABLE IF NOT EXISTS community_answers (
        id serial primary key,
        question_id integer not null references community_questions(id) on delete cascade,
        user_id integer not null references users(id) on delete cascade,
        parent_id integer references community_answers(id) on delete cascade,
        parent_answer_id integer references community_answers(id) on delete cascade,
        root_answer_id integer references community_answers(id) on delete set null,
        depth integer not null default 0,
        path text,
        body text not null,
        is_verified boolean not null default false,
        verified_by integer references users(id) on delete set null,
        verified_at timestamptz,
        likes_count integer not null default 0,
        score integer not null default 0,
        is_deleted boolean not null default false,
        created_at timestamptz default now(),
        updated_at timestamptz default now()
      );

      CREATE TABLE IF NOT EXISTS community_answer_likes (
        id serial primary key,
        answer_id integer not null references community_answers(id) on delete cascade,
        user_id integer not null references users(id) on delete cascade,
        vote smallint not null default 1,
        created_at timestamptz default now(),
        unique (answer_id, user_id)
      );

      CREATE INDEX IF NOT EXISTS idx_community_questions_product ON community_questions(product_id);
      CREATE INDEX IF NOT EXISTS idx_community_questions_topic ON community_questions(topic_type);
      CREATE INDEX IF NOT EXISTS idx_community_questions_activity ON community_questions(last_activity_at DESC);
      CREATE INDEX IF NOT EXISTS idx_community_answers_question ON community_answers(question_id);

      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'community_answers' AND column_name = 'parent_id') THEN
          ALTER TABLE community_answers ADD COLUMN parent_id integer references community_answers(id) on delete cascade;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'community_answers' AND column_name = 'parent_answer_id') THEN
          ALTER TABLE community_answers ADD COLUMN parent_answer_id integer references community_answers(id) on delete cascade;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'community_answers' AND column_name = 'root_answer_id') THEN
          ALTER TABLE community_answers ADD COLUMN root_answer_id integer references community_answers(id) on delete set null;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'community_answers' AND column_name = 'depth') THEN
          ALTER TABLE community_answers ADD COLUMN depth integer not null default 0;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'community_answers' AND column_name = 'path') THEN
          ALTER TABLE community_answers ADD COLUMN path text;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'community_answers' AND column_name = 'likes_count') THEN
          ALTER TABLE community_answers ADD COLUMN likes_count integer not null default 0;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'community_answers' AND column_name = 'is_deleted') THEN
          ALTER TABLE community_answers ADD COLUMN is_deleted boolean not null default false;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'community_answers' AND column_name = 'is_verified') THEN
          ALTER TABLE community_answers ADD COLUMN is_verified boolean not null default false;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'community_answers' AND column_name = 'verified_by') THEN
          ALTER TABLE community_answers ADD COLUMN verified_by integer references users(id) on delete set null;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'community_answers' AND column_name = 'verified_at') THEN
          ALTER TABLE community_answers ADD COLUMN verified_at timestamptz;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'community_answers' AND column_name = 'updated_at') THEN
          ALTER TABLE community_answers ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
        END IF;
        UPDATE community_answers
        SET parent_id = parent_answer_id
        WHERE parent_id IS NULL AND parent_answer_id IS NOT NULL;
      END $$;

      WITH RECURSIVE community_answer_tree AS (
        SELECT id, parent_id, id::text AS path, 0 AS depth, id AS root_id
        FROM community_answers
        WHERE parent_id IS NULL
        UNION ALL
        SELECT c.id, c.parent_id,
          t.path || '.' || c.id::text,
          t.depth + 1,
          t.root_id
        FROM community_answers c
        INNER JOIN community_answer_tree t ON c.parent_id = t.id
      )
      UPDATE community_answers c
      SET path = t.path,
          depth = t.depth,
          root_answer_id = t.root_id
      FROM community_answer_tree t
      WHERE c.id = t.id AND (c.path IS NULL OR c.path = '' OR c.depth IS NULL OR c.root_answer_id IS NULL);

      CREATE INDEX IF NOT EXISTS idx_community_answers_parent ON community_answers(parent_id);
      CREATE INDEX IF NOT EXISTS idx_community_answers_root ON community_answers(root_answer_id);
      CREATE INDEX IF NOT EXISTS idx_community_answers_path ON community_answers(path);
      CREATE INDEX IF NOT EXISTS idx_community_answers_path_pattern ON community_answers(path text_pattern_ops);
      CREATE INDEX IF NOT EXISTS idx_community_answer_likes_answer ON community_answer_likes(answer_id);
      CREATE INDEX IF NOT EXISTS idx_community_answer_likes_user ON community_answer_likes(user_id);

      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'community_answers' AND column_name = 'score') THEN
          ALTER TABLE community_answers ADD COLUMN score integer NOT NULL DEFAULT 0;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'community_answer_likes' AND column_name = 'vote') THEN
          ALTER TABLE community_answer_likes ADD COLUMN vote smallint NOT NULL DEFAULT 1;
        END IF;
        UPDATE community_answers SET score = COALESCE(likes_count, 0) WHERE score = 0 AND likes_count > 0;
        UPDATE community_answer_likes SET vote = 1 WHERE vote IS NULL OR vote = 0;
      END $$;
    `);

    console.log('📝 Step 9b: Backfill nested community answer paths…');
    await pool.query(`
      UPDATE community_answers
      SET path = id::text, root_answer_id = id, depth = 0
      WHERE parent_id IS NULL AND (path IS NULL OR path = '')
    `);
    let caIterations = 0;
    let caUpdated = true;
    while (caUpdated && caIterations < 20) {
      const caResult = await pool.query(`
        UPDATE community_answers child
        SET path = parent.path || '.' || child.id::text,
            root_answer_id = parent.root_answer_id,
            depth = parent.depth + 1
        FROM community_answers parent
        WHERE child.parent_id = parent.id
          AND parent.path IS NOT NULL AND parent.path <> ''
          AND (child.path IS NULL OR child.path = '')
        RETURNING child.id
      `);
      caUpdated = (caResult.rowCount ?? 0) > 0;
      caIterations++;
      if (caUpdated) {
        console.log(`  Backfilled ${caResult.rowCount} nested community answers (pass ${caIterations})`);
      }
    }

    console.log('📝 Step 10: Creator Program (tasks, blocks, notifications, blog rewards)…');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS collab_assigned_tasks (
        id SERIAL PRIMARY KEY,
        collab_application_id INTEGER NOT NULL REFERENCES collab_applications(id) ON DELETE CASCADE,
        assignee_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        instructions TEXT,
        platforms JSONB NOT NULL DEFAULT '[]'::jsonb,
        task_template_key TEXT NOT NULL DEFAULT 'other',
        task_options JSONB NOT NULL DEFAULT '{}'::jsonb,
        product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
        product_snapshot JSONB,
        reimbursement_budget NUMERIC(14,2),
        creator_fee_amount NUMERIC(14,2),
        currency VARCHAR(8) NOT NULL DEFAULT 'INR',
        due_at TIMESTAMPTZ,
        status VARCHAR(32) NOT NULL DEFAULT 'assigned'
          CHECK (status IN (
            'assigned', 'in_progress', 'submitted', 'needs_revision',
            'verified_ready', 'paid', 'cancelled', 'rejected'
          )),
        assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        assigned_by_label TEXT,
        submitted_at TIMESTAMPTZ,
        completion_order_id TEXT,
        completion_post_url TEXT,
        completion_platform_handle TEXT,
        completion_notes TEXT,
        completion_extra JSONB NOT NULL DEFAULT '{}'::jsonb,
        admin_verified_order BOOLEAN,
        admin_verified_post BOOLEAN,
        admin_internal_notes TEXT,
        revision_requested_at TIMESTAMPTZ,
        revision_message TEXT,
        paid_at TIMESTAMPTZ,
        paid_amount NUMERIC(14,2),
        paid_currency VARCHAR(8),
        paid_method VARCHAR(32),
        paid_notes TEXT,
        coins_credited INTEGER,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_collab_tasks_app ON collab_assigned_tasks(collab_application_id);
      CREATE INDEX IF NOT EXISTS idx_collab_tasks_assignee ON collab_assigned_tasks(assignee_user_id);
      CREATE INDEX IF NOT EXISTS idx_collab_tasks_status ON collab_assigned_tasks(status);

      ALTER TABLE collab_assigned_tasks ADD COLUMN IF NOT EXISTS purchase_token TEXT;
      ALTER TABLE collab_assigned_tasks ADD COLUMN IF NOT EXISTS linked_order_id INTEGER;
      ALTER TABLE collab_assigned_tasks ADD COLUMN IF NOT EXISTS collab_order_returned_at TIMESTAMPTZ;
      ALTER TABLE collab_assigned_tasks ADD COLUMN IF NOT EXISTS external_retailer TEXT;
      ALTER TABLE collab_assigned_tasks ADD COLUMN IF NOT EXISTS external_order_ref TEXT;
      ALTER TABLE collab_assigned_tasks ADD COLUMN IF NOT EXISTS product_received_at TIMESTAMPTZ;
      ALTER TABLE collab_assigned_tasks ADD COLUMN IF NOT EXISTS product_not_received_at TIMESTAMPTZ;
      ALTER TABLE collab_assigned_tasks ADD COLUMN IF NOT EXISTS product_not_received_note TEXT;
      ALTER TABLE collab_assigned_tasks ADD COLUMN IF NOT EXISTS completion_post_urls JSONB NOT NULL DEFAULT '{}'::jsonb;
      ALTER TABLE collab_assigned_tasks ADD COLUMN IF NOT EXISTS assignee_notification_seen_at TIMESTAMPTZ;
      CREATE UNIQUE INDEX IF NOT EXISTS collab_assigned_tasks_purchase_token_uidx
        ON collab_assigned_tasks(purchase_token) WHERE purchase_token IS NOT NULL;

      CREATE TABLE IF NOT EXISTS creator_program_badge_ack (
        user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        collab_approval_seen_at TIMESTAMPTZ,
        affiliate_approval_seen_at TIMESTAMPTZ
      );

      CREATE TABLE IF NOT EXISTS collab_program_blocks (
        id SERIAL PRIMARY KEY,
        unique_user_id TEXT NOT NULL UNIQUE,
        user_email TEXT,
        internal_reason TEXT,
        public_message TEXT NOT NULL DEFAULT 'Your access to the Creator Program has been restricted. If you believe this is a mistake, you can submit an appeal below.',
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        blocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        appeal_status VARCHAR(32) NOT NULL DEFAULT 'none',
        appeal_text TEXT,
        appeal_submitted_at TIMESTAMPTZ,
        appeal_resolved_at TIMESTAMPTZ,
        appeal_resolution_note TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_collab_program_blocks_active ON collab_program_blocks (is_active) WHERE is_active = TRUE;
      CREATE INDEX IF NOT EXISTS idx_collab_program_blocks_email ON collab_program_blocks (LOWER(TRIM(user_email)));

      CREATE TABLE IF NOT EXISTS user_notifications (
        id serial primary key,
        user_id integer references users(id) on delete cascade,
        notification_type text not null,
        title text not null,
        message text not null,
        link text,
        icon text,
        priority text default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
        status text default 'unread' check (status in ('unread', 'read', 'archived')),
        metadata jsonb default '{}'::jsonb,
        read_at timestamptz,
        created_at timestamptz default now()
      );
      CREATE INDEX IF NOT EXISTS idx_user_notifications_user_id ON user_notifications(user_id);
      CREATE INDEX IF NOT EXISTS idx_user_notifications_status ON user_notifications(status);
      CREATE INDEX IF NOT EXISTS idx_user_notifications_type ON user_notifications(notification_type);
      CREATE INDEX IF NOT EXISTS idx_user_notifications_created_at ON user_notifications(created_at);

      CREATE TABLE IF NOT EXISTS blog_weekly_creator_reward (
        id serial primary key,
        user_id integer not null references users(id) on delete cascade,
        week_start date not null,
        blog_post_id integer references blog_posts(id) on delete set null,
        coins_awarded integer not null default 100,
        created_at timestamptz default now(),
        unique (user_id, week_start)
      );
      CREATE INDEX IF NOT EXISTS idx_blog_weekly_creator_user ON blog_weekly_creator_reward(user_id);
      CREATE INDEX IF NOT EXISTS idx_blog_weekly_creator_week ON blog_weekly_creator_reward(week_start DESC);
    `);

    console.log('📝 Step 11: Blog comment ancestors backfill…');
    await pool.query(`
      ALTER TABLE blog_comments ADD COLUMN IF NOT EXISTS ancestors integer[];
      CREATE INDEX IF NOT EXISTS idx_blog_comments_ancestors ON blog_comments USING gin(ancestors);
    `);
    await pool.query(`
      UPDATE blog_comments SET ancestors = NULL WHERE parent_id IS NULL AND ancestors IS NULL
    `);
    let bcIterations = 0;
    let bcUpdated = true;
    while (bcUpdated && bcIterations < 100) {
      const bcResult = await pool.query(`
        WITH RECURSIVE comment_tree AS (
          SELECT id, parent_id, ARRAY[]::integer[] AS ancestors
          FROM blog_comments
          WHERE parent_id IS NULL
          UNION ALL
          SELECT c.id, c.parent_id,
            CASE
              WHEN c.parent_id IS NULL THEN ARRAY[]::integer[]
              ELSE array_append(ct.ancestors, c.parent_id)
            END AS ancestors
          FROM blog_comments c
          INNER JOIN comment_tree ct ON c.parent_id = ct.id
          WHERE c.ancestors IS NULL
        )
        UPDATE blog_comments bc
        SET ancestors = ct.ancestors
        FROM comment_tree ct
        WHERE bc.id = ct.id AND bc.ancestors IS NULL
        RETURNING bc.id
      `);
      bcUpdated = (bcResult.rowCount ?? 0) > 0;
      bcIterations++;
      if (bcUpdated) {
        console.log(`  Backfilled ${bcResult.rowCount} blog comments (pass ${bcIterations})`);
      }
    }

    console.log('📝 Step 12: Super admin staff account (from .env)…');
    await syncEnvSuperAdmin();

    console.log('📝 Step 13: Admin panel route prefix (/admin → /loginasadmin)…');
    const spp = await pool.query(`
      UPDATE staff_page_permissions
      SET page_path = '/loginasadmin' || SUBSTRING(page_path FROM 7)
      WHERE page_path LIKE '/admin/%'
      RETURNING id
    `);
    if (spp.rowCount > 0) {
      console.log(`  Updated ${spp.rowCount} staff_page_permissions row(s)`);
    }
    const sppExact = await pool.query(`
      UPDATE staff_page_permissions SET page_path = '/loginasadmin' WHERE page_path = '/admin' RETURNING id
    `);
    if (sppExact.rowCount > 0) {
      console.log(`  Updated ${sppExact.rowCount} staff_page_permissions row(s) (exact /admin)`);
    }
    try {
      const alerts = await pool.query(`
        UPDATE admin_alerts
        SET link = '/loginasadmin' || SUBSTRING(link FROM 7)
        WHERE link LIKE '/admin/%'
        RETURNING id
      `);
      if (alerts.rowCount > 0) {
        console.log(`  Updated ${alerts.rowCount} admin_alerts link(s)`);
      }
    } catch (e) {
      if (!/admin_alerts|does not exist/i.test(String(e.message))) throw e;
    }
    
    // ── Step 14: Ensure Google/Facebook OAuth columns exist on users table ──────
    console.log('Step 14: Google/Facebook OAuth columns on users table...');
    await pool.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'google_id') THEN
          ALTER TABLE users ADD COLUMN google_id text;
          CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id) WHERE google_id IS NOT NULL;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'facebook_id') THEN
          ALTER TABLE users ADD COLUMN facebook_id text;
          CREATE UNIQUE INDEX IF NOT EXISTS idx_users_facebook_id ON users(facebook_id) WHERE facebook_id IS NOT NULL;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'profile_photo') THEN
          ALTER TABLE users ADD COLUMN profile_photo text;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'is_verified') THEN
          ALTER TABLE users ADD COLUMN is_verified boolean default false;
        END IF;

        -- Allow password to be empty string or NULL for OAuth-only accounts
        ALTER TABLE users ALTER COLUMN password DROP NOT NULL;
      END $$;
    `);
    console.log('  ✅ OAuth columns ensured');

    // ── Step 15: Product media (PDP images + videos) ───────────────────────────
    console.log('📝 Step 15: Product media — gallery order, video posters, lookup index…');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS product_images (
        id SERIAL PRIMARY KEY,
        product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        url TEXT NOT NULL,
        type TEXT DEFAULT 'pdp',
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      ALTER TABLE product_images ADD COLUMN IF NOT EXISTS type TEXT DEFAULT 'pdp';
      UPDATE product_images SET type = 'pdp' WHERE type IS NULL;
      -- Admin drag-to-reorder (storefront gallery follows this order)
      ALTER TABLE product_images ADD COLUMN IF NOT EXISTS display_order INTEGER;
      -- Poster frame for PDP videos (generated by ffmpeg on upload)
      ALTER TABLE product_images ADD COLUMN IF NOT EXISTS poster_url TEXT;
      CREATE INDEX IF NOT EXISTS idx_product_images_product_type ON product_images(product_id, type);
    `);
    console.log('  ✅ product_images ready (display_order, poster_url, index)');

    // ── Step 16: Product review moderation ─────────────────────────────────────
    console.log('📝 Step 16: Product reviews — approval workflow (pending / approved / rejected)…');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS product_reviews (
        id SERIAL PRIMARY KEY,
        order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
        product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
        customer_email TEXT NOT NULL,
        customer_name TEXT NOT NULL,
        rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
        title TEXT,
        review_text TEXT,
        comment TEXT,
        images JSONB,
        is_approved BOOLEAN DEFAULT true,
        is_verified BOOLEAN DEFAULT false,
        is_featured BOOLEAN DEFAULT false,
        points_awarded INTEGER DEFAULT 0,
        status TEXT DEFAULT 'pending',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
      ALTER TABLE product_reviews ADD COLUMN IF NOT EXISTS title TEXT;
      ALTER TABLE product_reviews ADD COLUMN IF NOT EXISTS review_text TEXT;
      ALTER TABLE product_reviews ADD COLUMN IF NOT EXISTS comment TEXT;
      ALTER TABLE product_reviews ADD COLUMN IF NOT EXISTS images JSONB;
      ALTER TABLE product_reviews ADD COLUMN IF NOT EXISTS is_approved BOOLEAN DEFAULT true;
      ALTER TABLE product_reviews ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT false;
      ALTER TABLE product_reviews ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT false;
      ALTER TABLE product_reviews ADD COLUMN IF NOT EXISTS points_awarded INTEGER DEFAULT 0;
      ALTER TABLE product_reviews ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending';
      ALTER TABLE product_reviews ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();
      -- Reviews from before moderation existed were already live: mark them approved explicitly
      UPDATE product_reviews SET status = 'approved' WHERE status IS NULL AND is_approved IS NOT FALSE;
      UPDATE product_reviews SET status = 'pending' WHERE status IS NULL;
      -- Keep is_approved in step with status (storefront filters on both)
      UPDATE product_reviews SET is_approved = (status = 'approved') WHERE is_approved IS DISTINCT FROM (status = 'approved');
      CREATE INDEX IF NOT EXISTS idx_product_reviews_product ON product_reviews(product_id);
      CREATE INDEX IF NOT EXISTS idx_product_reviews_approved ON product_reviews(is_approved) WHERE is_approved = true;
      -- Admin → Reviews tabs (pending first, newest first)
      CREATE INDEX IF NOT EXISTS idx_product_reviews_status_created ON product_reviews(status, created_at DESC);
    `);
    const reviewCounts = await pool.query(`SELECT status, COUNT(*)::int AS n FROM product_reviews GROUP BY status ORDER BY status`);
    console.log(`  ✅ product_reviews ready (${reviewCounts.rows.map((r) => `${r.status}: ${r.n}`).join(', ') || 'no reviews yet'})`);

    // ── Step 17: CMS settings (browser title, branding, Theme Customizer) ──────
    console.log('📝 Step 17: CMS settings — branding defaults & theme storage…');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS cms_settings (
        id SERIAL PRIMARY KEY,
        setting_key VARCHAR(255) UNIQUE NOT NULL,
        setting_value TEXT,
        setting_type VARCHAR(50),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    // Defaults are inserted only when missing — never overwrite values saved from the admin panel.
    // site_theme / site_theme_history are written by Admin → Store & homepage → Theme customizer.
    const cmsDefaults = [
      ['site_brand_name', 'NEFOL', 'text'],
      ['site_browser_title', 'Best skincare and haircare products | NEFOL', 'text'],
      ['site_meta_description', 'Natural and safe skincare for every skin type. Shop premium haircare and face care made with love.', 'text'],
      ['site_theme', '{}', 'json'],
    ];
    for (const [key, value, type] of cmsDefaults) {
      await pool.query(
        `INSERT INTO cms_settings (setting_key, setting_value, setting_type) VALUES ($1, $2, $3)
         ON CONFLICT (setting_key) DO NOTHING`,
        [key, value, type]
      );
    }
    const theme = await pool.query(`SELECT setting_value FROM cms_settings WHERE setting_key = 'site_theme'`);
    let themeOverrides = 0;
    try { themeOverrides = Object.keys(JSON.parse(theme.rows[0]?.setting_value || '{}')).length; } catch { /* leave 0 */ }
    console.log(`  ✅ cms_settings ready (theme: ${themeOverrides} custom value(s) preserved)`);

    // ── Step 18: Shop by Concern ───────────────────────────────────────────────
    console.log('📝 Step 18: Shop by Concern — concerns & product_concerns…');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS concerns (
        id SERIAL PRIMARY KEY,
        slug TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        image_url TEXT,
        aliases TEXT[] DEFAULT '{}',
        sort_order INTEGER DEFAULT 0,
        is_active BOOLEAN DEFAULT true,
        show_in_nav BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
      ALTER TABLE concerns ADD COLUMN IF NOT EXISTS description TEXT;
      ALTER TABLE concerns ADD COLUMN IF NOT EXISTS image_url TEXT;
      ALTER TABLE concerns ADD COLUMN IF NOT EXISTS aliases TEXT[] DEFAULT '{}';
      ALTER TABLE concerns ADD COLUMN IF NOT EXISTS sort_order INTEGER DEFAULT 0;
      ALTER TABLE concerns ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;
      ALTER TABLE concerns ADD COLUMN IF NOT EXISTS show_in_nav BOOLEAN DEFAULT true;
      CREATE TABLE IF NOT EXISTS product_concerns (
        product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        concern_id INTEGER NOT NULL REFERENCES concerns(id) ON DELETE CASCADE,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        PRIMARY KEY (product_id, concern_id)
      );
      CREATE INDEX IF NOT EXISTS idx_product_concerns_concern ON product_concerns(concern_id);
      CREATE INDEX IF NOT EXISTS idx_concerns_active_order ON concerns(is_active, sort_order);
    `);
    const concernStats = await pool.query(`
      SELECT (SELECT COUNT(*)::int FROM concerns) AS concerns,
             (SELECT COUNT(DISTINCT product_id)::int FROM product_concerns) AS mapped_products
    `);
    const cs = concernStats.rows[0];
    // Starter concerns (Acne, Dullness, Hair fall, …) are inserted by the backend on startup when the table is empty
    console.log(`  ✅ concerns ready (${cs.concerns} concern(s), ${cs.mapped_products} product(s) mapped)`);

    // ── Step 19: Concern collection pages ─────────────────────────────────────
    console.log('📝 Step 19: Concern collection pages — banner, headline, about, group…');
    await pool.query(`
      ALTER TABLE concerns ADD COLUMN IF NOT EXISTS concern_group TEXT;
      ALTER TABLE concerns ADD COLUMN IF NOT EXISTS headline TEXT;
      ALTER TABLE concerns ADD COLUMN IF NOT EXISTS subheadline TEXT;
      ALTER TABLE concerns ADD COLUMN IF NOT EXISTS banner_url TEXT;
      ALTER TABLE concerns ADD COLUMN IF NOT EXISTS banner_mobile_url TEXT;
      ALTER TABLE concerns ADD COLUMN IF NOT EXISTS about_title TEXT;
      ALTER TABLE concerns ADD COLUMN IF NOT EXISTS about_body TEXT;
    `);
    // Group the starter concerns (Skin / Hair) where no group was chosen yet
    await pool.query(`
      UPDATE concerns SET concern_group = 'hair'
      WHERE concern_group IS NULL AND slug IN ('hair-fall', 'dandruff-scalp', 'dry-frizzy-hair');
      UPDATE concerns SET concern_group = 'skin'
      WHERE concern_group IS NULL AND slug IN ('acne-breakouts', 'dullness-pigmentation', 'dryness-hydration', 'anti-ageing',
                                               'tan-removal', 'oily-skin-pores', 'sensitive-skin', 'uv-protection');
    `);
    // "UV Protection" (sunscreen) — added after the first starter set; only when no such concern exists yet
    await pool.query(`
      INSERT INTO concerns (slug, name, concern_group, description, aliases, sort_order)
      SELECT 'uv-protection', 'UV Protection', 'skin', 'Everyday defence against UV rays, sunburn and tanning.',
             ARRAY['sun protection', 'sunscreen', 'spf', 'suncare', 'sun care', 'uv'],
             (SELECT COALESCE(MAX(sort_order), 0) + 10 FROM concerns)
      WHERE NOT EXISTS (SELECT 1 FROM concerns WHERE slug = 'uv-protection' OR lower(name) = 'uv protection');
      UPDATE concerns SET aliases = array_append(COALESCE(aliases, '{}'), 'skin brightening')
      WHERE slug = 'dullness-pigmentation' AND NOT ('skin brightening' = ANY(COALESCE(aliases, '{}')));
    `);
    console.log('  ✅ concern page fields ready');

    // ── Step 20: Google reviews (Business Profile sync) ──────────────────────
    console.log('📝 Step 20: Google reviews — config + synced reviews…');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS google_reviews_config (
        id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
        refresh_token_enc TEXT,
        connected_email TEXT,
        account_name TEXT,
        location_name TEXT,
        location_title TEXT,
        place_id TEXT,
        maps_uri TEXT,
        new_review_uri TEXT,
        average_rating NUMERIC(2,1),
        total_reviews INTEGER,
        last_sync_at TIMESTAMPTZ,
        last_error TEXT,
        oauth_state TEXT,
        oauth_state_expires TIMESTAMPTZ,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
      INSERT INTO google_reviews_config (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
      CREATE TABLE IF NOT EXISTS google_reviews (
        id SERIAL PRIMARY KEY,
        review_id TEXT UNIQUE NOT NULL,
        location_name TEXT NOT NULL,
        reviewer_name TEXT,
        reviewer_photo_url TEXT,
        is_anonymous BOOLEAN DEFAULT false,
        rating SMALLINT NOT NULL,
        comment TEXT,
        reply TEXT,
        review_created_at TIMESTAMPTZ,
        review_updated_at TIMESTAMPTZ,
        is_visible BOOLEAN NOT NULL DEFAULT false,
        is_featured BOOLEAN NOT NULL DEFAULT false,
        admin_override BOOLEAN NOT NULL DEFAULT false,
        synced_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_google_reviews_public ON google_reviews(location_name, is_visible, is_featured DESC, review_created_at DESC);
    `);
    // Connect Google in Admin → Google reviews; reviews sync daily at 03:30 server time
    console.log('  ✅ google reviews tables ready');

    // ── Step 21: Per-product GST & scheduled GST changes ──────────────────────
    // Each product's rate lives in products.details.gst (admin product form). Admin bulk edit can
    // schedule a new rate for a future moment; checkout honours it from that moment and a
    // once-a-minute job copies it into the product. Same DDL as GST_SCHEDULE_DDL in
    // src/services/productGst.ts.
    console.log('📝 Step 21: Per-product GST — product_gst_schedules…');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS product_gst_schedules (
        id SERIAL PRIMARY KEY,
        product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        gst_rate NUMERIC(5,2) NOT NULL CHECK (gst_rate >= 0 AND gst_rate <= 100),
        effective_at TIMESTAMPTZ NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'applied', 'cancelled')),
        previous_rate NUMERIC(5,2),
        batch_id TEXT,
        created_by INTEGER,
        created_by_name TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        applied_at TIMESTAMPTZ,
        cancelled_at TIMESTAMPTZ,
        cancelled_by_name TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_product_gst_schedules_pending
        ON product_gst_schedules (product_id, effective_at) WHERE status = 'pending';
      CREATE INDEX IF NOT EXISTS idx_product_gst_schedules_due
        ON product_gst_schedules (effective_at) WHERE status = 'pending';
    `);
    const gstStats = await pool.query(`
      SELECT (SELECT COUNT(*)::int FROM products
               WHERE NULLIF(COALESCE(details->>'gst', details->>'gstPercent', details->>'GST %'), '') IS NULL) AS without_rate,
             (SELECT COUNT(*)::int FROM product_gst_schedules WHERE status = 'pending') AS pending
    `);
    const gs = gstStats.rows[0];
    // Products without a rate are charged the default 18% (DEFAULT_GST_RATE) — set them in Admin → Products
    console.log(`  ✅ GST schedules ready (${gs.pending} pending change(s); ${gs.without_rate} product(s) without a GST rate)`);

    // ── Step 22: Pickup warehouses ────────────────────────────────────────────
    // Named pickup addresses chosen when confirming a Shiprocket shipment. Each is also
    // registered in Shiprocket (pickup_location = name). Same DDL as WAREHOUSE_DDL in
    // src/routes/warehouses.ts.
    console.log('📝 Step 22: Pickup warehouses…');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS pickup_warehouses (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        contact_name TEXT NOT NULL DEFAULT '',
        phone TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL DEFAULT '',
        address TEXT NOT NULL DEFAULT '',
        address_2 TEXT NOT NULL DEFAULT '',
        city TEXT NOT NULL DEFAULT '',
        state TEXT NOT NULL DEFAULT '',
        country TEXT NOT NULL DEFAULT 'India',
        pin_code TEXT NOT NULL DEFAULT '',
        is_default BOOLEAN NOT NULL DEFAULT false,
        shiprocket_status TEXT NOT NULL DEFAULT 'pending' CHECK (shiprocket_status IN ('pending', 'synced', 'failed')),
        shiprocket_error TEXT,
        shiprocket_pickup_id TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS idx_pickup_warehouses_name ON pickup_warehouses (LOWER(name));
      CREATE UNIQUE INDEX IF NOT EXISTS idx_pickup_warehouses_one_default ON pickup_warehouses (is_default) WHERE is_default;
      ALTER TABLE IF EXISTS shiprocket_shipments ADD COLUMN IF NOT EXISTS pickup_location TEXT;
    `);
    // Add warehouses in Admin → Shipments → Warehouses; locations already in Shiprocket show up there too
    console.log('  ✅ pickup_warehouses ready');

    // ── Step 23: Homepage reviews carousel ────────────────────────────────────
    // Admin → Product Reviews: approved 5★ reviews ticked "Show on homepage" fill the homepage carousel.
    // Same column as ensureSchema() in src/utils/schema.ts.
    console.log('📝 Step 23: Homepage reviews — product_reviews.show_on_homepage…');
    await pool.query(`
      ALTER TABLE product_reviews ADD COLUMN IF NOT EXISTS show_on_homepage BOOLEAN NOT NULL DEFAULT false;
    `);
    const homepageReviews = await pool.query(`SELECT COUNT(*)::int AS n FROM product_reviews WHERE show_on_homepage`);
    console.log(`  ✅ product_reviews.show_on_homepage ready (${homepageReviews.rows[0].n} picked for the homepage)`);

    // ── Step 24: Order cancellations & Razorpay refunds ───────────────────────
    // Customer cancellation requests and admin cancellations, each with its refund: started on Razorpay for
    // online payments (settled by the refund.processed / refund.failed webhooks), 'manual' when cash on
    // delivery was collected (staff pay it back, then mark it refunded), 'not_required' when nothing was paid.
    // Same DDL as ensureSchema() in src/utils/schema.ts; payment columns match routes/payment.ts.
    console.log('📝 Step 24: Order cancellations & refunds…');
    await pool.query(`
      ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status TEXT;
      ALTER TABLE orders ADD COLUMN IF NOT EXISTS razorpay_order_id TEXT;
      ALTER TABLE orders ADD COLUMN IF NOT EXISTS razorpay_payment_id TEXT;
      ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ;
      ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancellation_requested_at TIMESTAMPTZ;
      ALTER TABLE orders ADD COLUMN IF NOT EXISTS can_cancel BOOLEAN DEFAULT true;
      ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancellation_deadline TIMESTAMPTZ;

      CREATE TABLE IF NOT EXISTS order_cancellations (
        id SERIAL PRIMARY KEY,
        order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
        order_number TEXT NOT NULL,
        user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        cancellation_reason TEXT NOT NULL,
        cancellation_type TEXT NOT NULL DEFAULT 'full' CHECK (cancellation_type IN ('full', 'partial')),
        items_to_cancel JSONB,
        refund_amount NUMERIC(12,2) NOT NULL,
        refund_status TEXT NOT NULL DEFAULT 'pending',
        refund_method TEXT,
        refund_id TEXT,
        razorpay_refund_id TEXT,
        refund_error TEXT,
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
        admin_notes TEXT,
        processed_by INTEGER REFERENCES staff_users(id) ON DELETE SET NULL,
        processed_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
      -- Razorpay's reason when a refund fails (shown in Admin → Cancellations & refunds)
      ALTER TABLE order_cancellations ADD COLUMN IF NOT EXISTS refund_error TEXT;

      CREATE INDEX IF NOT EXISTS idx_order_cancellations_order ON order_cancellations(order_id);
      CREATE INDEX IF NOT EXISTS idx_order_cancellations_order_number ON order_cancellations(order_number);
      CREATE INDEX IF NOT EXISTS idx_order_cancellations_user ON order_cancellations(user_id);
      CREATE INDEX IF NOT EXISTS idx_order_cancellations_status ON order_cancellations(status);
      CREATE INDEX IF NOT EXISTS idx_order_cancellations_refund_status ON order_cancellations(refund_status);
      CREATE INDEX IF NOT EXISTS idx_order_cancellations_created_at ON order_cancellations(created_at DESC);

      -- Allowed refund states, including 'manual' and 'not_required' (replaces the older, shorter check)
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
           WHERE conname = 'order_cancellations_refund_status_check'
             AND pg_get_constraintdef(oid) LIKE '%not_required%'
        ) THEN
          ALTER TABLE order_cancellations DROP CONSTRAINT IF EXISTS order_cancellations_refund_status_check;
          ALTER TABLE order_cancellations ADD CONSTRAINT order_cancellations_refund_status_check
            CHECK (refund_status IN ('pending', 'processing', 'processed', 'failed', 'rejected', 'manual', 'not_required'));
        END IF;
      END $$;
    `);
    const refundStats = await pool.query(`
      SELECT COUNT(*) FILTER (WHERE status = 'pending')::int AS requests,
             COUNT(*) FILTER (WHERE status = 'approved' AND refund_status IN ('pending', 'failed', 'manual'))::int AS to_sort_out
        FROM order_cancellations
    `);
    const rs = refundStats.rows[0];
    // Razorpay dashboard → Webhooks: enable refund.processed and refund.failed for /api/payment/razorpay/webhook
    console.log(`  ✅ order_cancellations ready (${rs.requests} request(s) waiting; ${rs.to_sort_out} refund(s) to sort out in Admin → Cancellations & refunds)`);

    // ── Step 25: CMS home page (quote banners, concern panel photos, science video) ──
    // Homepage-managed content, including the quote banners shown above the footer on every page, is
    // stored as cms_sections of the 'home' page (section_type 'quote_banners' etc.). The backend creates
    // the page on startup; this makes sure it exists before the admin saves anything. Insert-only.
    console.log('📝 Step 25: CMS home page…');
    await pool.query(`
      INSERT INTO cms_pages (slug, title, meta_description)
      VALUES ('home', 'Home', 'Discover premium natural skincare products')
      ON CONFLICT (slug) DO NOTHING;
    `);
    const quoteSection = await pool.query(`
      SELECT jsonb_array_length(COALESCE(s.content->'items', '[]'::jsonb))::int AS n
        FROM cms_sections s JOIN cms_pages p ON p.id = s.page_id
       WHERE p.slug = 'home' AND s.section_type = 'quote_banners'
    `);
    // Without saved banners the storefront shows four built-in quotes (common/src/quoteBanners.ts)
    console.log(`  ✅ home page ready (${quoteSection.rows[0]?.n ?? 0} quote banner(s) saved; defaults show until one is ready)`);

    console.log('✅ Migration completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    process.exit(1);
  }
}

runMigration();
