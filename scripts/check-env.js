#!/usr/bin/env node

/**
 * Environment validation script
 * Checks that all required environment variables are set
 * Usage: node scripts/check-env.js
 */

require('dotenv').config({ path: '.env.local' });

const REQUIRED = {
  // AI APIs (for features to work)
  NIBBLE_ANTHROPIC_API_KEY: 'Anthropic Claude API',
  NIBBLE_GOOGLE_API_KEY: 'Google Gemini API',
  NIBBLE_DEEPSEEK_API_KEY: 'DeepSeek Chat & Daily Summary',
  USDA_API_KEY: 'USDA Food Search',

  // Supabase
  NEXT_PUBLIC_SUPABASE_URL: 'Supabase URL',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'Supabase Anon Key',
  SUPABASE_SERVICE_ROLE_KEY: 'Supabase Service Role',

  // Stripe
  STRIPE_PUBLIC_KEY: 'Stripe Public Key (test or live)',
  STRIPE_SECRET_KEY: 'Stripe Secret Key (test or live)',
  STRIPE_WEBHOOK_SECRET: 'Stripe Webhook Secret',
  STRIPE_PRICE_PLUS_MONTHLY: 'Stripe Plus Monthly Price ID ($20/mo)',
  STRIPE_PRICE_PLUS_ANNUAL: 'Stripe Plus Annual Price ID ($120/yr)',
  STRIPE_PRICE_PRO_MONTHLY: 'Stripe Pro Monthly Price ID ($100/mo)',
  STRIPE_PRICE_PRO_ANNUAL: 'Stripe Pro Annual Price ID ($600/yr)',

  // App config
  NEXT_PUBLIC_APP_URL: 'Public App URL',
};

const OPTIONAL = {
  NEXT_PUBLIC_GOOGLE_CLIENT_ID: 'Google OAuth Client ID',
  // Email (Loops) — wiring is in place but campaigns are deferred until
  // launch. When you're ready, set up campaigns in the Loops dashboard and
  // events will fire automatically. See lib/email.ts.
  LOOPS_API_KEY: 'Loops Email API (optional until campaigns are set up)',
  // PostHog analytics (project API key + host)
  NEXT_PUBLIC_POSTHOG_KEY: 'PostHog Project API Key (phc_…)',
  NEXT_PUBLIC_POSTHOG_HOST: 'PostHog Host (us.i.posthog.com or eu.i.posthog.com)',
};

function checkEnv() {
  console.log('\n📋 Nibble Environment Check\n');
  console.log('=' .repeat(60));

  let missingRequired = 0;
  let missingOptional = 0;

  // Check required
  console.log('\n✅ Required Environment Variables:\n');
  for (const [key, desc] of Object.entries(REQUIRED)) {
    const value = process.env[key];
    if (value) {
      // Show first 20 chars + ... + last 10 chars
      const masked = value.length > 30
        ? `${value.slice(0, 20)}...${value.slice(-10)}`
        : value;
      console.log(`  ✓ ${key.padEnd(40)} ${masked.slice(0, 40)}`);
    } else {
      console.log(`  ✗ ${key.padEnd(40)} [MISSING] — ${desc}`);
      missingRequired++;
    }
  }

  // Check optional
  console.log('\n⚠️  Optional Environment Variables:\n');
  for (const [key, desc] of Object.entries(OPTIONAL)) {
    const value = process.env[key];
    if (value) {
      const masked = value.length > 30
        ? `${value.slice(0, 20)}...${value.slice(-10)}`
        : value;
      console.log(`  ✓ ${key.padEnd(40)} ${masked.slice(0, 40)}`);
    } else {
      console.log(`  - ${key.padEnd(40)} [not set] — ${desc}`);
      missingOptional++;
    }
  }

  // Summary
  console.log('\n' + '=' .repeat(60));
  console.log('\n📊 Summary:\n');
  console.log(`  Required: ${Object.keys(REQUIRED).length - missingRequired}/${Object.keys(REQUIRED).length} ✓`);
  console.log(`  Optional: ${Object.keys(OPTIONAL).length - missingOptional}/${Object.keys(OPTIONAL).length} ✓`);

  if (missingRequired > 0) {
    console.log(`\n❌ Missing ${missingRequired} required variable(s)!`);
    console.log('\nTo fix, add these to .env.local or Vercel environment:');
    for (const [key, desc] of Object.entries(REQUIRED)) {
      if (!process.env[key]) {
        console.log(`   - ${key}`);
      }
    }
    console.log('\nSee COMPLETION_GUIDE.md for instructions on how to get each key.\n');
    process.exit(1);
  } else {
    console.log('\n✅ All required variables are set!');
    console.log('\nYou\'re ready to:');
    console.log('   1. Run "npm run build" to verify build');
    console.log('   2. Run "npm run dev" to test locally');
    console.log('   3. Deploy to Vercel with these environment variables\n');
    process.exit(0);
  }
}

checkEnv();
