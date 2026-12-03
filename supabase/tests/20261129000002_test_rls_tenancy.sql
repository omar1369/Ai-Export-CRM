-- ============================================================================
-- SQL Test Suite: 20261129000002_test_rls_tenancy.sql
-- Description: Automated SQL Verification for Multi-Tenant Isolation & RLS Policies
-- Usage: Execute in PostgreSQL / Supabase SQL Editor inside a test transaction.
-- ============================================================================

DO $$
DECLARE
    org1_id UUID;
    org2_id UUID;
    user_admin1 UUID := gen_random_uuid();
    user_emp1 UUID := gen_random_uuid();
    user_admin2 UUID := gen_random_uuid();
    test_result RECORD;
    visible_count INT;
BEGIN
    RAISE NOTICE '>>> Starting Multi-Tenant RLS Test Suite <<<';

    -- ------------------------------------------------------------------------
    -- SETUP: Seed test users (auth.users), organizations, and memberships
    -- ------------------------------------------------------------------------

    INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    VALUES
        (user_admin1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-admin1-' || substr(user_admin1::text, 1, 8) || '@example.com', 'test', NOW(), '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Admin Alpha"}'::jsonb, NOW(), NOW()),
        (user_emp1,   '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-emp1-'   || substr(user_emp1::text, 1, 8)   || '@example.com', 'test', NOW(), '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Employee Alpha"}'::jsonb, NOW(), NOW()),
        (user_admin2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-admin2-' || substr(user_admin2::text, 1, 8) || '@example.com', 'test', NOW(), '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Admin Beta"}'::jsonb, NOW(), NOW());

    -- Org 1
    INSERT INTO public.organizations (name, slug)
    VALUES ('Alpha Exporters', 'alpha-exporters-' || substr(gen_random_uuid()::text, 1, 8))
    RETURNING id INTO org1_id;

    INSERT INTO public.organization_settings (organization_id, default_currency)
    VALUES (org1_id, 'USD');

    -- Org 2
    INSERT INTO public.organizations (name, slug)
    VALUES ('Beta Agri Co', 'beta-agri-' || substr(gen_random_uuid()::text, 1, 8))
    RETURNING id INTO org2_id;

    INSERT INTO public.organization_settings (organization_id, default_currency)
    VALUES (org2_id, 'EUR');

    -- Ensure Profiles exist
    INSERT INTO public.profiles (id, full_name) VALUES
        (user_admin1, 'Admin Alpha'),
        (user_emp1, 'Employee Alpha'),
        (user_admin2, 'Admin Beta')
    ON CONFLICT (id) DO UPDATE SET full_name = EXCLUDED.full_name;

    -- Memberships
    INSERT INTO public.memberships (organization_id, user_id, role, status) VALUES
        (org1_id, user_admin1, 'admin', 'active'),
        (org1_id, user_emp1, 'employee', 'active'),
        (org2_id, user_admin2, 'admin', 'active');

    RAISE NOTICE 'Seed completed: Org1=%, Org2=%', org1_id, org2_id;

    -- Drop privilege to authenticated role so PostgreSQL enforces RLS policies
    SET LOCAL ROLE authenticated;

    -- ------------------------------------------------------------------------
    -- TEST 1: Cross-Tenant Isolation for Organizations
    -- Context: Authenticated as user_admin1 (Org 1)
    -- ------------------------------------------------------------------------
    PERFORM set_config('request.jwt.claim.sub', user_admin1::text, true);
    PERFORM set_config('request.jwt.claim.role', 'authenticated', true);

    SELECT count(*) INTO visible_count FROM public.organizations;
    IF visible_count <> 1 THEN
        RAISE EXCEPTION 'TEST 1 FAILED: user_admin1 should see exactly 1 organization (saw %)', visible_count;
    END IF;

    SELECT count(*) INTO visible_count FROM public.organizations WHERE id = org2_id;
    IF visible_count <> 0 THEN
        RAISE EXCEPTION 'TEST 1 FAILED: user_admin1 was able to view Org 2 (cross-tenant leakage!)';
    END IF;
    RAISE NOTICE '✓ TEST 1 PASSED: Organizations cross-tenant isolation verified.';

    -- ------------------------------------------------------------------------
    -- TEST 2: Cross-Tenant Isolation for Settings
    -- ------------------------------------------------------------------------
    SELECT count(*) INTO visible_count FROM public.organization_settings WHERE organization_id = org2_id;
    IF visible_count <> 0 THEN
        RAISE EXCEPTION 'TEST 2 FAILED: user_admin1 was able to read Org 2 settings!';
    END IF;
    RAISE NOTICE '✓ TEST 2 PASSED: Settings cross-tenant isolation verified.';

    -- ------------------------------------------------------------------------
    -- TEST 3: Cross-Tenant Membership Visibility Denial
    -- ------------------------------------------------------------------------
    SELECT count(*) INTO visible_count FROM public.memberships WHERE organization_id = org2_id;
    IF visible_count <> 0 THEN
        RAISE EXCEPTION 'TEST 3 FAILED: user_admin1 was able to view memberships of Org 2!';
    END IF;
    RAISE NOTICE '✓ TEST 3 PASSED: Cross-tenant membership denial verified.';

    -- ------------------------------------------------------------------------
    -- TEST 4: Role-Based Access Control: Employee Cannot Update Org Settings
    -- ------------------------------------------------------------------------
    PERFORM set_config('request.jwt.claim.sub', user_emp1::text, true);

    UPDATE public.organization_settings
    SET default_currency = 'GBP'
    WHERE organization_id = org1_id;

    SELECT default_currency INTO test_result FROM public.organization_settings WHERE organization_id = org1_id;
    IF test_result.default_currency <> 'USD' THEN
        RAISE EXCEPTION 'TEST 4 FAILED: Employee was able to modify organization settings!';
    END IF;
    RAISE NOTICE '✓ TEST 4 PASSED: Employee denied permission to update org settings.';

    -- ------------------------------------------------------------------------
    -- TEST 5: Role-Based Access Control: Admin Can Update Org Settings
    -- ------------------------------------------------------------------------
    PERFORM set_config('request.jwt.claim.sub', user_admin1::text, true);

    UPDATE public.organization_settings
    SET default_currency = 'GBP'
    WHERE organization_id = org1_id;

    SELECT default_currency INTO test_result FROM public.organization_settings WHERE organization_id = org1_id;
    IF test_result.default_currency <> 'GBP' THEN
        RAISE EXCEPTION 'TEST 5 FAILED: Admin was unable to update own org settings!';
    END IF;
    RAISE NOTICE '✓ TEST 5 PASSED: Admin permitted to update org settings.';

    -- ------------------------------------------------------------------------
    -- TEST 6: Profile Security: User Cannot Update Another User's Profile
    -- ------------------------------------------------------------------------
    PERFORM set_config('request.jwt.claim.sub', user_emp1::text, true);

    UPDATE public.profiles
    SET full_name = 'Hacked Admin'
    WHERE id = user_admin1;

    RESET ROLE;
    SELECT full_name INTO test_result FROM public.profiles WHERE id = user_admin1;
    IF test_result.full_name = 'Hacked Admin' THEN
        RAISE EXCEPTION 'TEST 6 FAILED: Employee was able to alter Admin profile!';
    END IF;
    RAISE NOTICE '✓ TEST 6 PASSED: User profile isolation verified.';

    RAISE NOTICE '=========================================================';
    RAISE NOTICE '>>> ALL 6 DATABASE RLS TENANCY TESTS PASSED SUCCESSFULLY <<<';
    RAISE NOTICE '=========================================================';

    -- Roll back all test data so the database remains clean
    RAISE EXCEPTION 'ROLLBACK_TEST_TRANSACTION (Expected: cleaning test artifacts)';
EXCEPTION
    WHEN OTHERS THEN
        RESET ROLE;
        IF SQLERRM LIKE '%ROLLBACK_TEST_TRANSACTION%' THEN
            RAISE NOTICE 'Test transaction safely rolled back. Database is clean.';
        ELSE
            RAISE;
        END IF;
END $$;
